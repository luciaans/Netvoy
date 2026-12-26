# Arsitektur Teknis & Database — Netvoy

Dokumen ini menjadi acuan teknis tunggal untuk implementasi **Netvoy** MVP.

---

## 1. Tech Stack Terpilih

- **Framework Full-Stack:** **Next.js (App Router)** dengan **TypeScript** (strict mode).
- **Styling:** **Tailwind CSS** (100% lokal, tanpa CDN atau Google Fonts eksternal).
- **Database:** **SQLite** menggunakan `better-sqlite3` (sinkron, cepat, 1 file database lokal, tahan mati lampu dengan mode **WAL**).
- **Koneksi Router:** Abstraksi `RouterAdapter` dengan implementasi `MockRouterAdapter` dan `MikroTikRouterAdapter` (menggunakan library RouterOS API untuk Node.js, misal `node-routeros` atau klien API RouterOS ringan).
- **Keamanan & Kriptografi:** Modul `node:crypto` bawaan Node.js (`scrypt` untuk hashing password admin, `aes-256-gcm` untuk enkripsi password router, HMAC-SHA256 untuk session token).
- **PWA:** `public/manifest.json` + ikon lokal + konfigurasi offline-ready.

---

## 2. Diagram Arsitektur Sistem

```mermaid
flowchart LR
    Uplink["Internet Uplink (Starlink / ISP / Modem 4G)"] --> Router["Router Pengelola Pusat (MikroTik / OpenWrt)"]
    Router -->|"VLAN / Subnet Pelanggan (Terisolasi)"| Client["Perangkat Pelanggan WiFi (Voucher)"]
    Router -->|"LAN Manajemen / API (8728/8729)"| Server["Server Lokal Netvoy (PC / Mini PC / Raspberry Pi)"]
    Server <-->|"Baca/Tulis Lokal (WAL)"| DB[("SQLite Database")]
    AdminLokal["HP / Laptop Admin (WiFi Lokal)"] <-->|"HTTP Lokal :3000"| Server
    AdminRemote["HP / Laptop Admin (Jarak Jauh)"] <-->|"Tailscale / Cloudflare Tunnel (Saat Online)"| Server
```

---

## 3. Skema Database SQLite (DDL)

File database disimpan secara default di `./data/netvoy.db` (dapat dikonfigurasi lewat environment variable `NETVOY_DB_PATH`).

Saat inisialisasi koneksi SQLite, **wajib** menjalankan pragma berikut:
```sql
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
```

### Tabel & Skema Lengkap

```sql
-- 1. Akun Admin (Dibuat saat First-Run Setup)
CREATE TABLE IF NOT EXISTS admins (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Daftar Perangkat / Router / Node
CREATE TABLE IF NOT EXISTS routers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    adapter_type TEXT NOT NULL CHECK (adapter_type IN ('mock', 'mikrotik')),
    host TEXT NOT NULL,
    port INTEGER NOT NULL DEFAULT 8728,
    username TEXT NOT NULL,
    password_encrypted TEXT NOT NULL,
    use_tls INTEGER NOT NULL DEFAULT 0,
    is_primary INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'unknown' CHECK (status IN ('online', 'offline', 'warning', 'unknown')),
    last_voltage REAL,
    last_cpu_load INTEGER,
    last_seen_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Profil Paket Internet
CREATE TABLE IF NOT EXISTS packages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
    rate_limit_up TEXT NOT NULL DEFAULT '2M',
    rate_limit_down TEXT NOT NULL DEFAULT '5M',
    quota_mb INTEGER,
    price_idr INTEGER NOT NULL CHECK (price_idr >= 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Data Voucher
CREATE TABLE IF NOT EXISTS vouchers (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    router_id TEXT NOT NULL,
    package_id TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'active', 'expired', 'revoked')),
    price_idr INTEGER NOT NULL CHECK (price_idr >= 0),
    activated_at TEXT,
    expires_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (router_id) REFERENCES routers(id) ON DELETE CASCADE,
    FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE RESTRICT
);

-- 5. Transaksi Penjualan Voucher
CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    voucher_id TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    amount_idr INTEGER NOT NULL CHECK (amount_idr >= 0),
    payment_method TEXT NOT NULL DEFAULT 'cash',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE
);

-- 6. Pengaturan Aplikasi & Identitas Lokasi
CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indeks untuk query cepat
CREATE INDEX IF NOT EXISTS idx_vouchers_status ON vouchers(status);
CREATE INDEX IF NOT EXISTS idx_vouchers_router_id ON vouchers(router_id);
CREATE INDEX IF NOT EXISTS idx_vouchers_batch_id ON vouchers(batch_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
```

---

## 4. Pola `RouterAdapter` (Interface TypeScript)

Seluruh komunikasi ke perangkat router wajib melewati interface `RouterAdapter` di `src/lib/adapters/types.ts` agar aplikasi tidak terikat pada satu vendor/mode.

```typescript
export interface RouterConfig {
  id: string;
  name: string;
  adapterType: 'mock' | 'mikrotik';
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
  testConnection(): Promise<{ ok: boolean; message: string; identity?: string }>;
  getHealth(): Promise<RouterHealth>;
  syncPackageProfile(pkg: PackageProfileInput): Promise<void>;
  createVouchers(vouchers: VoucherCreationInput[]): Promise<void>;
  revokeVoucher(code: string): Promise<void>;
  listActiveUsers(): Promise<ActiveHotspotUser[]>;
  kickActiveUser(sessionId: string): Promise<void>;
}
```

### Aturan Implementasi Adapter:
1. **`MockRouterAdapter`:**
   - Mensimulasikan router nyata menggunakan state di SQLite (misal membaca voucher `active` pada `router_id` terkait sebagai user aktif, menghitung sisa waktu berdasarkan `expires_at`, serta menghasilkan nilai `voltage` simulasi yang realistis seperti `12.8V` dan `cpuLoadPercent`).
   - Mendukung aksi `kickActiveUser` (mengubah status voucher atau menghapus sesi simulasi) dan simulasi login voucher.
2. **`MikroTikRouterAdapter`:**
   - Berkomunikasi dengan RouterOS API (`/system/resource/print`, `/system/health/print`, `/ip/hotspot/user/profile/...`, `/ip/hotspot/user/...`, `/ip/hotspot/active/...`).
   - Memiliki timeout koneksi yang tegas (misal `5000ms`) agar UI tidak macet saat router di titik terpencil sedang mati lampu.

---

## 5. Arsitektur Keamanan

1. **Master Key Unik per Instalasi:**
   - Enkripsi password router menggunakan **AES-256-GCM** (`iv` acak 12 byte + `authTag` 16 byte).
   - Kunci diambil dari `process.env.NETVOY_MASTER_KEY`. Jika belum ada, generator server otomatis membuat file kunci lokal di `./data/.master.key` pada saat pertama kali dijalankan dan membacanya secara konsisten (file `./data/.master.key` dan `./data/*.db` **wajib** masuk `.gitignore`).
2. **Password Admin:**
   - Di-hash menggunakan `crypto.scryptSync` dengan salt acak 16 byte per user, diverifikasi dengan `crypto.timingSafeEqual`.
3. **Sesi Autentikasi:**
   - Cookie `netvoy_session` bertanda tangan HMAC-SHA256 berisi `adminId` dan `expiresAt`, diset `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`.
   - Seluruh API route (kecuali `/api/auth/setup`, `/api/auth/login`, `/api/auth/status`) wajib memverifikasi sesi yang valid dan mengembalikan `401 Unauthorized` jika belum login.
4. **Perlindungan Data Sensitif:**
   - `password_encrypted` dan `password_hash` **tidak pernah** dikirim dalam respons JSON ke browser.
5. **Isolasi Jaringan & Remote Aman (Operasional):**
   - Port API router (`8728`/`8729`) dan port Netvoy (`3000`) hanya boleh diakses dari segmen manajemen/LAN admin atau melalui Tailscale/Cloudflare Tunnel, bukan dari segmen WiFi pelanggan hotspot.

---

## 6. Kontrak REST API Routes

Semua endpoint mengembalikan JSON dengan format konsisten: `{ ok: true, data: ... }` atau `{ ok: false, error: "pesan singkat" }`.

| Endpoint | Method | Fungsi |
| :--- | :--- | :--- |
| `/api/auth/status` | `GET` | Cek apakah sistem sudah di-setup (`needsSetup: boolean`) & status login saat ini. |
| `/api/auth/setup` | `POST` | Membuat admin pertama & pengaturan awal hotspot (hanya berlaku jika `admins` masih kosong). |
| `/api/auth/login` | `POST` | Validasi username/password dan set cookie sesi. |
| `/api/auth/logout` | `POST` | Menghapus cookie sesi. |
| `/api/dashboard/summary` | `GET` | Ringkasan KPI hari ini/bulan ini, voucher aktif, dan status seluruh router. |
| `/api/routers` | `GET`, `POST` | Daftar seluruh router / tambah router baru. |
| `/api/routers/[id]` | `PATCH`, `DELETE` | Ubah konfigurasi router / hapus router. |
| `/api/routers/[id]/test` | `POST` | Tes koneksi ke router melalui `RouterAdapter`. |
| `/api/routers/[id]/health` | `GET` | Ambil status kesehatan terbaru (CPU, RAM, tegangan, user aktif) & simpan snapshot ke DB. |
| `/api/routers/[id]/active-users` | `GET` | Daftar user yang sedang terkoneksi di router tersebut. |
| `/api/routers/[id]/kick` | `POST` | Putus koneksi user aktif berdasarkan `sessionId`. |
| `/api/packages` | `GET`, `POST` | Daftar paket internet / tambah paket baru. |
| `/api/packages/[id]` | `PATCH`, `DELETE` | Edit paket / nonaktifkan atau hapus paket. |
| `/api/vouchers` | `GET` | Daftar voucher (dukung query `?status=`, `?routerId=`, `?q=`, `?batchId=`). |
| `/api/vouchers/generate` | `POST` | Generate 1–100 voucher, simpan ke DB (`vouchers` + `transactions`), dan dorong ke router. |
| `/api/vouchers/[id]/revoke` | `POST` | Cabut/blokir voucher di DB dan di router. |
| `/api/vouchers/simulate-login` | `POST` | Khusus router `mock`: mengaktifkan voucher untuk menguji alur user aktif. |
| `/api/reports/sales` | `GET` | Rekap penjualan & rincian per paket berdasarkan rentang tanggal (`?from=&to=`). |
| `/api/reports/export` | `GET` | Mengunduh file `text/csv` laporan transaksi offline. |
| `/api/settings` | `GET`, `PATCH` | Membaca/mengubah identitas hotspot/usaha (nama usaha, alamat/catatan struk). |

---

## 7. Struktur Folder Proyek

```text
Netvoy/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── UI_DESIGN_SYSTEM.md
│   └── BUILD_PROMPT.md
├── data/                     # Di-gitignore: netvoy.db, .master.key
├── public/
│   ├── manifest.json
│   └── icons/                # Ikon PWA lokal (SVG/PNG)
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css       # Termasuk aturan @media print untuk thermal 58mm/80mm & A4
│   │   ├── setup/page.tsx
│   │   ├── login/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx    # Shell navigasi (Sidebar Desktop + Bottom Bar Mobile)
│   │   │   ├── page.tsx      # Ringkasan
│   │   │   ├── vouchers/page.tsx
│   │   │   ├── packages/page.tsx
│   │   │   ├── routers/page.tsx
│   │   │   ├── reports/page.tsx
│   │   │   └── settings/page.tsx
│   │   └── api/              # Seluruh REST API routes
│   ├── components/           # Komponen UI modular (PrintSheet, VoucherModal, StatusBadge, dll)
│   └── lib/
│       ├── db/               # Koneksi SQLite, migrasi schema otomatis, query helpers
│       ├── crypto/           # Hashing password, AES-256-GCM, session HMAC
│       └── adapters/         # RouterAdapter, MockRouterAdapter, MikroTikRouterAdapter
├── package.json
├── tsconfig.json
└── README.md
```
