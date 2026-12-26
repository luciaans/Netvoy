# Build Prompt & Milestone Implementasi — Netvoy

Gunakan prompt di bawah ini untuk meminta coding agent membangun aplikasi **Netvoy** secara lengkap dari awal hingga siap diuji.

---

## Prompt Siap Pakai (Copy-Paste ke Agent Pembangun)

```text
Bangun aplikasi web & PWA offline-first bernama "Netvoy" di workspace saat ini berdasarkan seluruh spesifikasi di:
- README.md
- docs/PRD.md
- docs/ARCHITECTURE.md
- docs/UI_DESIGN_SYSTEM.md

Baca keempat dokumen tersebut terlebih dahulu sebelum menulis kode, lalu kerjakan secara bertahap sesuai 6 fase milestone di docs/BUILD_PROMPT.md.

Aturan wajib:
1. Gunakan Next.js (App Router, TypeScript), Tailwind CSS, dan SQLite (`better-sqlite3` dengan WAL mode & foreign_keys ON).
2. 100% Offline-First: jangan gunakan CDN eksternal, Google Fonts eksternal, atau library UI yang butuh akses internet. Gunakan ikon lokal (`lucide-react`) dan system/monospace font lokal.
3. Ikuti desain utilitarian di `docs/UI_DESIGN_SYSTEM.md` (bersih, kontras tinggi, menu Bahasa Indonesia, responsive sidebar desktop + bottom bar mobile, template cetak `@media print` untuk Thermal 58mm/80mm & A4).
4. Terapkan seluruh standar keamanan di `docs/ARCHITECTURE.md` (first-run setup wizard tanpa password default, scrypt password hashing, AES-256-GCM enkripsi password router, session cookie HttpOnly HMAC).
5. Implementasikan `MockRouterAdapter` (stateful di SQLite sehingga bisa langsung dites di WiFi rumah tanpa alat tambahan) dan `MikroTikRouterAdapter`.
6. Pastikan `.gitignore` mengecualikan `node_modules/`, `.next/`, `data/`, dan `.env*`.
7. Di akhir pekerjaan, verifikasi dengan `npm run build`, jalankan server lokal, dan uji seluruh alur API & UI (setup, login, tambah router mock, buat paket, generate voucher, simulasi login & kick user, laporan & export CSV).
```

---

## Urutan Milestone Implementasi (6 Fase)

### Fase 1: Fondasi Proyek, Database, & Kriptografi
- Inisialisasi proyek Next.js (App Router, TypeScript, Tailwind CSS) dan pasang dependensi (`better-sqlite3`, `@types/better-sqlite3`, `lucide-react`, serta library RouterOS API seperti `node-routeros`).
- Buat `.gitignore` yang aman (mengabaikan `data/`, `.next/`, `node_modules/`, `.env*`).
- Buat modul `src/lib/db/` untuk koneksi SQLite (WAL mode, `foreign_keys = ON`) dan inisialisasi tabel otomatis sesuai DDL di `docs/ARCHITECTURE.md`.
- Buat modul `src/lib/crypto/` untuk:
  - Manajemen master key lokal (`./data/.master.key` atau `NETVOY_MASTER_KEY`).
  - Enkripsi & dekripsi AES-256-GCM untuk kredensial router.
  - Hashing & verifikasi password admin (`scrypt` + `timingSafeEqual`).
  - Pembuatan & verifikasi session token HMAC-SHA256.
- Siapkan `public/manifest.json` dan ikon PWA lokal di `public/icons/`.

### Fase 2: First-Run Setup, Autentikasi, & Shell Navigasi
- Bangun endpoint `/api/auth/status`, `/api/auth/setup`, `/api/auth/login`, `/api/auth/logout`.
- Buat helper proteksi route server-side agar API terproteksi mengembalikan `401` jika belum login.
- Bangun halaman `/setup` (First-Run Wizard) dan `/login`.
- Bangun shell dashboard responsif di `src/app/(dashboard)/layout.tsx`:
  - Sidebar kiri di desktop (`>= 768px`).
  - Header & Bottom Navigation Bar di HP (`< 768px`).
  - 5 menu utama Bahasa Indonesia: **Ringkasan**, **Voucher**, **Paket**, **Perangkat**, **Laporan**, plus akses ke **Pengaturan** dan **Keluar**.

### Fase 3: `RouterAdapter`, Manajemen Perangkat, & Monitor User Aktif
- Implementasikan `RouterAdapter` interface, `MockRouterAdapter`, dan `MikroTikRouterAdapter` di `src/lib/adapters/`.
- Bangun API `/api/routers`, `/api/routers/[id]`, `/api/routers/[id]/test`, `/api/routers/[id]/health`, `/api/routers/[id]/active-users`, `/api/routers/[id]/kick`.
- Bangun halaman **Perangkat** (`/routers`):
  - Form tambah/edit router (pilih Simulasi Mock atau MikroTik).
  - Tombol Tes Koneksi, Cek Kondisi (menampilkan CPU, RAM, tegangan aki/listrik, user aktif).
  - Panel/drawer **User Aktif** dengan tombol **Putus** (`Kick`).

### Fase 4: Manajemen Paket, Generator Voucher, & Cetak Offline
- Bangun API `/api/packages` dan `/api/packages/[id]`, serta halaman **Paket** (`/packages`).
- Bangun API `/api/vouchers`, `/api/vouchers/generate`, `/api/vouchers/[id]/revoke`, dan `/api/vouchers/simulate-login` (untuk mode `mock`).
- Bangun halaman **Voucher** (`/vouchers`):
  - Form cepat buat voucher (satuan atau massal 1–100).
  - Modal hasil voucher dengan tombol **Salin Teks WA**.
  - Komponen cetak khusus (`@media print`) untuk **Thermal 58mm**, **Thermal 80mm**, dan **A4**.
  - Daftar voucher dengan filter status, pencarian kode, aksi Cabut, dan tombol Simulasi Login (khusus router `mock`).

### Fase 5: Ringkasan Dashboard, Laporan Penjualan, & Pengaturan
- Bangun API `/api/dashboard/summary`, `/api/reports/sales`, `/api/reports/export` (CSV), dan `/api/settings`.
- Bangun halaman **Ringkasan** (`/`) dengan 4 KPI utama, status node/tegangan, dan tombol cepat **"+ Buat Voucher"**.
- Bangun halaman **Laporan** (`/reports`) dengan filter waktu, tabel rekap per paket, dan tombol **Unduh CSV**.
- Bangun halaman **Pengaturan** (`/settings`) untuk ubah nama hotspot dan catatan kaki struk cetak.

### Fase 6: Verifikasi & Uji Coba Menyeluruh
- Jalankan `npm run build` dan pastikan zero TypeScript/build error.
- Jalankan aplikasi secara lokal dan verifikasi seluruh alur end-to-end:
  1. Setup awal admin pertama.
  2. Login & proteksi halaman tanpa sesi.
  3. Tambah router `MockRouter` -> Tes koneksi & cek kesehatan.
  4. Buat paket (misal 1 jam, Rp 3.000) -> Generate 5 voucher.
  5. Uji salin teks WA dan preview cetak Thermal 58mm/80mm & A4.
  6. Uji simulasi login voucher -> cek muncul di daftar User Aktif -> klik Putus (`Kick`).
  7. Cek halaman Ringkasan & Laporan -> unduh CSV.
- Pastikan tidak ada request eksternal (CDN/font) pada jaringan sehingga aplikasi terbukti 100% offline-first.
