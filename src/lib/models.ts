import type {
  RouterConfig,
  RouterHealth,
  PackageProfileInput,
} from "./adapters/types";
export type Device = Omit<RouterConfig, "password"> & {
  location: string;
  isPrimary: boolean;
  status: string;
  lastSeenAt: string | null;
};
export type NodeHealth = Device & RouterHealth;
export type Plan = PackageProfileInput & {
  priceIdr: number;
  isActive: boolean;
};
export type Voucher = {
  id: string;
  code: string;
  packageId: string;
  packageName: string;
  routerId: string;
  routerName: string;
  adapterType: string;
  durationMinutes: number;
  priceIdr: number;
  status: string;
  batchId: string;
  remainingSeconds: number | null;
};
export type Settings = {
  businessName: string;
  note?: string;
  portalSubtitle?: string;
  portalContact?: string;
  portalTheme?: "dark" | "light";
  voltageThreshold?: string;
  alertsEnabled?: string;
  telegramChatId?: string;
  telegramConfigured?: boolean;
};
export type BackupInfo = {
  sizeBytes: number;
  counts: {
    routers: number;
    packages: number;
    vouchers: number;
    transactions: number;
  };
  lastBackupAt: string | null;
};
export type Operator = {
  id: string;
  username: string;
  role: "admin" | "cashier";
  createdAt: string;
};
export type Sales = {
  count: number;
  total: number;
  packages: { name: string; count: number; total: number }[];
};
export type Summary = {
  today: Sales;
  month: number;
  devices: NodeHealth[];
  businessName: string;
  active: number;
};
