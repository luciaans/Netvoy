import { randomUUID, randomBytes } from "node:crypto";
import { db, check, rows, run, exists, Failure } from "./db";
import { adapter, devices } from "./routers";
import { MockRouterAdapter } from "./adapters/mock";
import { field, numberField } from "./input";
import type { Plan, Voucher } from "./models";
function plans() {
  return rows<Plan>(
    "SELECT id,name,duration_minutes durationMinutes,rate_limit_up rateLimitUp,rate_limit_down rateLimitDown,quota_mb quotaMb,price_idr priceIdr,is_active isActive FROM packages ORDER BY price_idr,name",
  ).map((p) => ({ ...p, isActive: !!p.isActive }));
}
export function packages(
  method: string,
  id: string,
  b: Record<string, unknown>,
) {
  const list = plans();
  if (!id && method === "GET") return list;
  const old = list.find((p) => p.id === id);
  if (id) check(old, "Paket tidak ditemukan", 404);
  if (id && method === "DELETE") {
    check(
      !exists("SELECT 1 FROM vouchers WHERE package_id=?", id),
      "Paket memiliki riwayat voucher. Nonaktifkan lewat Edit.",
      409,
    );
    run("DELETE FROM packages WHERE id=?", id);
    return true;
  }
  check(id ? method === "PATCH" : method === "POST");
  const p = {
    rateLimitUp: "2M",
    rateLimitDown: "5M",
    isActive: true,
    ...old,
    ...b,
  };
  const key = id || randomUUID();
  for (const rate of [p.rateLimitUp, p.rateLimitDown])
    check(/^[1-9]\d{0,8}[kKMGT]?$/.test(field(rate)), "Kecepatan tidak valid");
  const values = [
    field(p.name),
    numberField(p.durationMinutes, 1, 5256000),
    p.rateLimitUp,
    p.rateLimitDown,
    p.quotaMb == null ? null : numberField(p.quotaMb),
    numberField(p.priceIdr, 0),
    +(p.isActive === true),
    key,
  ];
  if (id)
    run(
      "UPDATE packages SET name=?,duration_minutes=?,rate_limit_up=?,rate_limit_down=?,quota_mb=?,price_idr=?,is_active=? WHERE id=?",
      ...values,
    );
  else
    run(
      "INSERT INTO packages(name,duration_minutes,rate_limit_up,rate_limit_down,quota_mb,price_idr,is_active,id) VALUES(?,?,?,?,?,?,?,?)",
      ...values,
    );
  return plans().find((p) => p.id === key);
}
function list(q: URLSearchParams) {
  const fields = {
    status: "v.status",
    routerId: "v.router_id",
    packageId: "v.package_id",
    batchId: "v.batch_id",
  };
  const filters = ["instr(upper(v.code),upper(?))>0"],
    args = [q.get("q") || ""];
  for (const [key, col] of Object.entries(fields)) {
    const value = q.get(key);
    if (value) {
      filters.push(col + "=?");
      args.push(value);
    }
  }
  return rows<Voucher>(
    `SELECT v.id,v.code,v.router_id routerId,v.package_id packageId,v.batch_id batchId,v.status,v.price_idr priceIdr,
 unixepoch(v.expires_at)-unixepoch() remainingSeconds,v.package_name packageName,v.duration_minutes durationMinutes,r.name routerName,r.adapter_type adapterType
 FROM vouchers v JOIN routers r ON r.id=v.router_id WHERE ` +
      filters.join(" AND ") +
      " ORDER BY v.rowid DESC",
    ...args,
  );
}
async function generate(b: Record<string, unknown>) {
  const routerId = field(b.routerId),
    a = adapter(routerId);
  const plan = plans().find((p) => p.id === b.packageId && p.isActive);
  check(plan, "Paket tidak aktif atau tidak ditemukan");
  const count = numberField(b.count, 1, 100),
    prefix = b.prefix ?? "";
  check(
    typeof prefix === "string" && /^[A-Za-z0-9_-]{0,10}$/.test(prefix),
    "Awalan maksimal 10 huruf, angka, - atau _",
  );
  const batchId = randomUUID();
  const items = Array.from({ length: count }, () => ({
    code: prefix + randomBytes(5).toString("hex").toUpperCase(),
    packageProfile: plan,
  }));
  await a.syncPackageProfile(plan);
  await a.createVouchers(items);
  try {
    db().transaction(() => {
      for (const { code } of items) {
        const id = randomUUID();
        run(
          "INSERT INTO vouchers(id,code,router_id,package_id,batch_id,price_idr,package_name,duration_minutes) VALUES(?,?,?,?,?,?,?,?)",
          id,
          code,
          routerId,
          plan.id,
          batchId,
          plan.priceIdr,
          plan.name,
          plan.durationMinutes,
        );
        run(
          "INSERT INTO transactions(id,voucher_id,batch_id,amount_idr) VALUES(?,?,?,?)",
          randomUUID(),
          id,
          batchId,
          plan.priceIdr,
        );
      }
    })();
  } catch {
    if (!(a instanceof MockRouterAdapter))
      for (const item of items)
        await a.revokeVoucher(item.code).catch(() => {});
    throw new Failure(
      "Penyimpanan gagal. Periksa akun di router sebelum mencoba lagi.",
      500,
    );
  }
  return list(new URLSearchParams({ batchId }));
}
export async function vouchers(
  method: string,
  id: string,
  action: string,
  b: Record<string, unknown>,
  q: URLSearchParams,
) {
  if (!id && method === "GET") {
    const targets = devices().filter(
      (r) =>
        r.adapterType === "mikrotik" &&
        (!q.get("routerId") || q.get("routerId") === r.id),
    );
    await Promise.all(
      targets.map((r) =>
        adapter(r.id)
          .listActiveUsers()
          .catch(() => null),
      ),
    );
    return list(q);
  }
  check(method === "POST");
  if (id === "generate" && !action) return generate(b);
  const [v] = rows<Voucher>(
    "SELECT id,router_id routerId,code,status FROM vouchers WHERE " +
      (id === "simulate-login" ? "code=?" : "id=?"),
    id === "simulate-login" ? field(b.code) : id,
  );
  check(v, "Voucher tidak ditemukan", 404);
  const a = adapter(v.routerId);
  if (id === "simulate-login" && !action) {
    check(a instanceof MockRouterAdapter, "Hanya untuk simulasi");
    a.simulate(v.code);
  } else if (action === "revoke") {
    await a.revokeVoucher(v.code);
    run("UPDATE vouchers SET status='revoked' WHERE id=?", v.id);
  } else throw new Failure("Aksi tidak dikenal", 404);
  return true;
}
