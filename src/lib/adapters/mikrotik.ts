import { RouterOSAPI } from "node-routeros";
import type {
  RouterAdapter,
  RouterConfig,
  PackageProfileInput,
  VoucherCreationInput,
  ActiveHotspotUser,
} from "./types";
import { Failure, db, run } from "../db";
const users = "/ip/hotspot/user",
  profiles = users + "/profile",
  active = "/ip/hotspot/active";
function seconds(value: string) {
  const units: Record<string, number> = {
    w: 604800,
    d: 86400,
    h: 3600,
    m: 60,
    s: 1,
  };
  return Array.from(value.matchAll(/(\d+)([wdhms])/g)).reduce(
    (sum, m) => sum + Number(m[1]) * units[m[2]],
    0,
  );
}
export class MikroTikRouterAdapter implements RouterAdapter {
  constructor(private config: RouterConfig) {}
  private async connect<T>(action: (api: RouterOSAPI) => Promise<T>) {
    const { host, port, username, password, useTls } = this.config;
    const api = new RouterOSAPI({
      host,
      port,
      user: username,
      password,
      timeout: 5,
      tls: useTls ? { rejectUnauthorized: true } : undefined,
    });
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        api.connect(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error()), 5000);
        }),
      ]);
      clearTimeout(timer);
      return await action(api);
    } catch {
      throw new Failure(
        "MikroTik gagal merespons. Periksa koneksi, akun, dan izin API.",
        502,
      );
    } finally {
      clearTimeout(timer);
      void api.close().catch(() => {});
    }
  }
  async testConnection() {
    return this.connect(async (api) => ({
      ok: true,
      message: "MikroTik terhubung",
      identity: String((await api.write("/system/identity/print"))[0].name),
    }));
  }
  private async sessions(api: RouterOSAPI): Promise<ActiveHotspotUser[]> {
    const accounts = await api.write(
      users + "/print",
      "=.proplist=name,uptime,limit-uptime,bytes-in,bytes-out,limit-bytes-total,disabled",
    );
    const records = await api.write(active + "/print");
    const result = records.map((r) => ({
      sessionId: String(r[".id"]),
      username: String(r.user),
      ipAddress: String(r.address),
      macAddress: String(r["mac-address"]),
      uptimeSeconds: seconds(r.uptime || ""),
      sessionTimeLeftSeconds: r["session-time-left"]
        ? seconds(r["session-time-left"])
        : null,
      bytesIn: Number(r["bytes-in"] || 0),
      bytesOut: Number(r["bytes-out"] || 0),
    }));
    db().transaction(() => {
      run(
        "UPDATE vouchers SET status='unused',expires_at=NULL WHERE router_id=? AND status='active'",
        this.config.id,
      );
      for (const account of accounts) {
        const limit = seconds(account["limit-uptime"] || ""),
          quota = Number(account["limit-bytes-total"]);
        const expired =
          (limit > 0 && seconds(account.uptime || "") >= limit) ||
          (quota > 0 &&
            Number(account["bytes-in"] || 0) +
              Number(account["bytes-out"] || 0) >=
              quota);
        if (expired || account.disabled === "true")
          run(
            "UPDATE vouchers SET status=? WHERE router_id=? AND code=? AND status!='revoked'",
            expired ? "expired" : "revoked",
            this.config.id,
            account.name,
          );
      }
      for (const r of result)
        run(
          "UPDATE vouchers SET status='active',activated_at=coalesce(activated_at,datetime('now',?)),expires_at=datetime('now',?) WHERE router_id=? AND code=? AND status!='revoked'",
          "-" + r.uptimeSeconds + " seconds",
          r.sessionTimeLeftSeconds === null
            ? null
            : "+" + r.sessionTimeLeftSeconds + " seconds",
          this.config.id,
          r.username,
        );
    })();
    return result;
  }
  async listActiveUsers() {
    return this.connect((api) => this.sessions(api));
  }
  async getHealth() {
    return this.connect(async (api) => {
      const [r] = await api.write("/system/resource/print");
      const sensors = await api.write("/system/health/print").catch(() => []);
      const voltage = parseFloat(
        sensors.find((s) => s.name === "voltage")?.value ?? sensors[0]?.voltage,
      );
      const sessions = await this.sessions(api);
      return {
        online: true,
        cpuLoadPercent: Number(r["cpu-load"]),
        memoryUsedPercent: r["total-memory"]
          ? Math.round(100 * (1 - r["free-memory"] / r["total-memory"]))
          : null,
        voltage: Number.isFinite(voltage) ? voltage : null,
        activeUsersCount: sessions.length,
        uptimeText: String(r.uptime),
      };
    });
  }
  async syncPackageProfile(pkg: PackageProfileInput) {
    await this.connect(async (api) => {
      const name = "nv-" + pkg.id;
      const [old] = await api.write(profiles + "/print", "?name=" + name);
      await api.write(
        profiles + (old ? "/set" : "/add"),
        old ? "=.id=" + old[".id"] : "=name=" + name,
        "=rate-limit=" + pkg.rateLimitUp + "/" + pkg.rateLimitDown,
        "=shared-users=1",
      );
    });
  }
  async createVouchers(list: VoucherCreationInput[]) {
    await this.connect(async (api) => {
      const created: string[] = [];
      try {
        for (const { code, packageProfile: p } of list) {
          const args = [
            "=name=" + code,
            "=password=" + code,
            "=profile=nv-" + p.id,
            "=limit-uptime=" + p.durationMinutes + "m",
          ];
          if (p.quotaMb) args.push("=limit-bytes-total=" + p.quotaMb * 1048576);
          await api.write(users + "/add", args);
          created.push(code);
        }
      } catch (e) {
        for (const code of created)
          await api
            .write(users + "/remove", "=numbers=" + code)
            .catch(() => {});
        throw e;
      }
    });
  }
  async revokeVoucher(code: string) {
    await this.connect(async (api) => {
      const [r] = await api.write(
        users + "/print",
        "?name=" + code,
        "=.proplist=.id",
      );
      if (r) await api.write(users + "/disable", "=.id=" + r[".id"]);
      for (const s of await api.write(active + "/print", "?user=" + code))
        await api.write(active + "/remove", "=.id=" + s[".id"]);
    });
  }
  async kickActiveUser(id: string) {
    await this.connect(async (api) => {
      await api.write(active + "/remove", "=.id=" + id);
      await this.sessions(api);
    });
  }
}
