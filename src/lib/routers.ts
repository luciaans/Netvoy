import { randomUUID } from "node:crypto";
import { check, rows, run, exists, Failure } from "./db";
import { decrypt, encrypt } from "./crypto";
import { field, numberField } from "./input";
import { MockRouterAdapter } from "./adapters/mock";
import { MikroTikRouterAdapter } from "./adapters/mikrotik";
import type { Device, NodeHealth } from "./models";
import { getVoltageThreshold, notifyStatusChange } from "./alerts";
export function devices() {
  return rows<Device>(
    "SELECT id,name,location,adapter_type adapterType,host,port,username,use_tls useTls,is_primary isPrimary,status,last_seen_at lastSeenAt FROM routers ORDER BY is_primary DESC,name",
  ).map((r) => ({ ...r, useTls: !!r.useTls, isPrimary: !!r.isPrimary }));
}
export function adapter(id: string) {
  const r = devices().find((r) => r.id === id);
  check(r, "Router tidak ditemukan", 404);
  const config = {
    ...r,
    password: decrypt(
      rows<{ secret: string }>(
        "SELECT password_encrypted secret FROM routers WHERE id=?",
        id,
      )[0].secret,
    ),
  };
  return r.adapterType === "mock"
    ? new MockRouterAdapter(config)
    : new MikroTikRouterAdapter(config);
}
export async function health(r: Device): Promise<NodeHealth> {
  const a = adapter(r.id);
  const h = await a.getHealth().catch(() => ({
    online: false,
    cpuLoadPercent: null,
    memoryUsedPercent: null,
    voltage: null,
    activeUsersCount: 0,
    uptimeText: null,
  }));
  const threshold = getVoltageThreshold();
  const status = !h.online
    ? "offline"
    : h.voltage !== null && h.voltage < threshold
      ? "warning"
      : "online";
  run(
    "UPDATE routers SET status=?,last_voltage=?, last_cpu_load=?,last_seen_at=CASE WHEN ? THEN datetime('now') ELSE last_seen_at END WHERE id=?",
    status,
    h.voltage,
    h.cpuLoadPercent,
    +h.online,
    r.id,
  );
  void notifyStatusChange(r.name, r.status, status, h.voltage, threshold);
  return { ...r, ...h, status };
}
export async function routers(
  method: string,
  id: string,
  action: string,
  b: Record<string, unknown>,
) {
  const list = devices();
  if (!id && method === "GET") return list;
  const old = list.find((r) => r.id === id);
  if (id) check(old, "Router tidak ditemukan", 404);
  if (action && old) {
    const a = adapter(id);
    if (method === "GET" && action === "health") return health(old);
    if (method === "GET" && action === "active-users")
      return a.listActiveUsers();
    if (method === "POST" && action === "test") return a.testConnection();
    if (method === "POST" && action === "kick") {
      await a.kickActiveUser(field(b.sessionId));
      return true;
    }
    throw new Failure("Aksi tidak dikenal", 404);
  }
  const used = !!id && exists("SELECT 1 FROM vouchers WHERE router_id=?", id);
  if (old && method === "DELETE") {
    check(!used, "Router memiliki riwayat voucher", 409);
    run("DELETE FROM routers WHERE id=?", id);
    return true;
  }
  check(old ? method === "PATCH" : method === "POST");
  const data = { ...old, ...b },
    type = data.adapterType;
  check(type === "mock" || type === "mikrotik");
  check(
    !used || type === old?.adapterType,
    "Tipe router dengan voucher tidak bisa diubah",
  );
  const mock = type === "mock",
    host = mock ? "localhost" : field(data.host),
    username = mock ? "" : field(data.username);
  check(/^[a-zA-Z0-9.:-]+$/.test(host), "Alamat router tidak valid");
  const port = numberField(data.port ?? (data.useTls ? 8729 : 8728), 1, 65535);
  const secret = mock
    ? encrypt("")
    : old?.adapterType === "mikrotik" && !b.password
      ? null
      : encrypt(field(b.password, true));
  const key = id || randomUUID();
  const values = [
    field(data.name),
    data.location ? field(data.location) : "",
    type,
    host,
    port,
    username,
    secret,
    +(data.useTls === true),
    +(data.isPrimary === true),
    key,
  ];
  if (old)
    run(
      "UPDATE routers SET name=?,location=?,adapter_type=?,host=?,port=?,username=?,password_encrypted=coalesce(?,password_encrypted),use_tls=?,is_primary=?,status='unknown' WHERE id=?",
      ...values,
    );
  else
    run(
      "INSERT INTO routers(name,location,adapter_type,host,port,username,password_encrypted,use_tls,is_primary,id) VALUES(?,?,?,?,?,?,?,?,?,?)",
      ...values,
    );
  return devices().find((r) => r.id === key);
}
