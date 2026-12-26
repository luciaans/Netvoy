import { rows, run, check } from "../db";
import type { RouterAdapter, RouterConfig, ActiveHotspotUser } from "./types";
export class MockRouterAdapter implements RouterAdapter {
  constructor(private config: RouterConfig) {}
  async testConnection() {
    return {
      ok: true,
      message: "Simulasi terhubung",
      identity: this.config.name,
    };
  }
  async getHealth() {
    const users = await this.listActiveUsers();
    return {
      online: true,
      cpuLoadPercent: Math.min(99, 8 + users.length * 2),
      memoryUsedPercent: Math.min(98, 31 + users.length),
      voltage: Math.round(122 + Math.random() * 7) / 10,
      activeUsersCount: users.length,
      uptimeText: Math.floor(process.uptime()) + "s",
    };
  }
  async syncPackageProfile() {}
  async createVouchers() {}
  async revokeVoucher(code: string) {
    run(
      "UPDATE vouchers SET status='revoked' WHERE router_id=? AND code=?",
      this.config.id,
      code,
    );
  }
  simulate(code: string) {
    check(
      run(
        "UPDATE vouchers SET status='active',activated_at=datetime('now'),expires_at=datetime('now','+'||duration_minutes||' minutes') WHERE router_id=? AND code=? AND status='unused'",
        this.config.id,
        code,
      ).changes,
      "Voucher tidak tersedia",
    );
  }
  async listActiveUsers(): Promise<ActiveHotspotUser[]> {
    return rows<{
      sessionId: string;
      username: string;
      uptimeSeconds: number;
      sessionTimeLeftSeconds: number;
      n: number;
    }>(
      "SELECT id sessionId,code username,unixepoch()-unixepoch(activated_at) uptimeSeconds,unixepoch(expires_at)-unixepoch() sessionTimeLeftSeconds,rowid n FROM vouchers WHERE router_id=? AND status='active' AND expires_at>datetime('now')",
      this.config.id,
    ).map(({ n, ...r }) => ({
      ...r,
      ipAddress: "10.0." + (Math.floor(n / 250) % 256) + "." + ((n % 250) + 2),
      macAddress:
        "02:00:" +
        n
          .toString(16)
          .padStart(8, "0")
          .slice(-8)
          .match(/../g)!
          .join(":")
          .toUpperCase(),
      bytesIn: r.uptimeSeconds * 1280,
      bytesOut: r.uptimeSeconds * 9400,
    }));
  }
  async kickActiveUser(id: string) {
    check(
      run(
        "UPDATE vouchers SET status='expired',expires_at=datetime('now') WHERE id=? AND router_id=? AND status='active'",
        id,
        this.config.id,
      ).changes,
      "Sesi tidak ditemukan",
    );
  }
}
