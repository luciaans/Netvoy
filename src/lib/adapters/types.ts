export interface RouterConfig {
  id: string;
  name: string;
  adapterType: "mock" | "mikrotik";
  host: string;
  port: number;
  username: string;
  password: string; // Sudah didekripsi di server sebelum diberikan ke adapter
  useTls: boolean;
}

export interface RouterHealth {
  online: boolean;
  cpuLoadPercent: number | null;
  memoryUsedPercent: number | null;
  voltage: number | null; // Dalam Volt (misal 12.6 atau 24.1)
  activeUsersCount: number;
  uptimeText: string | null;
  message?: string;
}

export interface ActiveHotspotUser {
  sessionId: string;
  username: string; // Kode voucher
  ipAddress: string;
  macAddress: string;
  uptimeSeconds: number;
  sessionTimeLeftSeconds: number | null;
  bytesIn: number;
  bytesOut: number;
}

export interface PackageProfileInput {
  id: string;
  name: string;
  durationMinutes: number;
  rateLimitUp: string;
  rateLimitDown: string;
  quotaMb: number | null;
}

export interface VoucherCreationInput {
  code: string;
  packageProfile: PackageProfileInput;
}

export interface RouterAdapter {
  testConnection(): Promise<{
    ok: boolean;
    message: string;
    identity?: string;
  }>;
  getHealth(): Promise<RouterHealth>;
  syncPackageProfile(pkg: PackageProfileInput): Promise<void>;
  createVouchers(vouchers: VoucherCreationInput[]): Promise<void>;
  revokeVoucher(code: string): Promise<void>;
  listActiveUsers(): Promise<ActiveHotspotUser[]>;
  kickActiveUser(sessionId: string): Promise<void>;
}
