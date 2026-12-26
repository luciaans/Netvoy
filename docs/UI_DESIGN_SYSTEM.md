# Sistem Desain UI (UI Design System) — Netvoy

Dokumen ini memastikan tampilan **Netvoy** terlihat seperti alat operasional jaringan dan kasir sungguhan (setara UniFi, Tailscale, atau POS modern), bersih, cepat dibaca di lapangan, dan nyaman digunakan di PC, laptop, maupun HP.

---

## 1. Filosofi Visual & Larangan Keras

### Prinsip Utama:
- **Utilitarian & Tenang:** Fokus pada keterbacaan angka, status perangkat, dan kecepatan transaksi voucher.
- **Bahasa Sehari-hari:** Gunakan Bahasa Indonesia yang ringkas dan langsung dimengerti operator (misal *"Buat Voucher"*, *"Putus Koneksi"*, *"Tegangan Aki"*, bukan *"Provisioning Node"*).
- **100% Aset Lokal:** Semua ikon (misal `lucide-react` yang di-bundle lokal) dan font harus jalan tanpa internet.

### Larangan Keras (Anti-AI Slop):
1. **DILARANG** memakai gradasi ungu/indigo/biru-neon atau efek cahaya (*glow*) dekoratif.
2. **DILARANG** memakai *glassmorphism* (`backdrop-blur`), kartu melayang berlebihan, atau bayangan tebal.
3. **DILARANG** memuat font dari Google Fonts CDN atau eksternal URL mana pun.
4. **DILARANG** menampilkan halaman landing/marketing di dalam aplikasi operasional.
5. **DILARANG** menjejalkan lebih dari 5 menu utama di navigasi.

---

## 2. Design Tokens

### 2.1 Palet Warna
| Token | Nilai Hex | Penggunaan |
| :--- | :--- | :--- |
| `bg-canvas` | `#F8FAFC` (Slate 50) | Latar belakang utama halaman |
| `bg-surface` | `#FFFFFF` | Permukaan kartu, tabel, modal |
| `bg-subtle` | `#F1F5F9` (Slate 100) | Hover baris tabel, header tabel, chip non-aktif |
| `border-default` | `#E2E8F0` (Slate 200) | Garis tepi kartu, input, pemisah (`1px solid`) |
| `text-primary` | `#0F172A` (Slate 900) | Judul, angka utama, label penting |
| `text-secondary` | `#475569` (Slate 600) | Deskripsi, sublabel, metadata |
| `accent-primary` | `#005BD6` | Tombol utama (*Buat Voucher*, *Simpan*) dan navigasi aktif |
| `status-online` | `#059669` | Status Online/Aktif |
| `accent-hover` | `#0045AA` | Hover tombol utama |
| `status-warning` | `#D97706` (Amber 600) | Tegangan aki/listrik lemah, kuota hampir habis |
| `status-danger` | `#DC2626` (Red 600) | Router mati/offline, tombol *Putus* / *Cabut*, error |
| `status-neutral` | `#64748B` (Slate 500) | Voucher habis (`expired`), status belum diketahui |

### 2.2 Tipografi
- **Font Teks (Sans-serif lokal):** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Font Teknis & Angka (Monospace lokal):** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
  - **Wajib** dipakai untuk: kode voucher, alamat IP, alamat MAC, kecepatan (`2M/5M`), tegangan (`12.6V`), dan nominal uang (`Rp 5.000`) dengan kelas `tabular-nums`.

### 2.3 Bentuk & Spasi
- Radius kartu & modal: `8px` (`rounded-lg`).
- Radius tombol & input: `6px` (`rounded-md`).
- Tinggi minimum target sentuh di HP (*tap target*): `44px` (`min-h-[44px]`).

---

## 3. Tata Letak & Navigasi Responsif

### Menu Utama (Maksimal 5 Tab)
1. **Ringkasan** (`/`) — Kondisi jaringan & pendapatan hari ini.
2. **Voucher** (`/vouchers`) — Buat, salin, cetak, dan kelola kode voucher.
3. **Paket** (`/packages`) — Daftar harga, durasi, dan batas kecepatan.
4. **Perangkat** (`/routers`) — Status router/node, tegangan listrik, dan monitor user aktif.
5. **Laporan** (`/reports`) — Rekap penjualan dan export CSV.

*(Menu **Pengaturan** dan **Keluar** ditempatkan rapi di pojok atas header / bagian bawah sidebar agar 5 tab utama tetap bersih).*

### Perilaku Responsif:
- **Desktop / Laptop (`>= 768px`):**
  - Sidebar tetap di kiri (`width: 220px`) dengan latar `#FFFFFF` dan border kanan `#E2E8F0`.
  - Konten utama berada di area kanan dengan padding lega (`24px`–`32px`).
- **HP / Mobile (`< 768px`):**
  - Sidebar disembunyikan.
  - Header tipis di atas menampilkan nama halaman aktif + tombol ikon Pengaturan.
  - **Bottom Navigation Bar** tetap di bawah layar menampilkan 5 menu utama dengan ikon + label singkat, nyaman dijangkau jempol.
  - Tabel data pada layar sempit otomatis berubah menjadi tampilan **kartu ringkas** atau scrollable rapi tanpa merusak lebar layar.

---

## 4. Spesifikasi Layar Utama & Alur Kerja

### 4.1 Setup Awal & Login
- Kartu tunggal terpusat di tengah layar (`max-width: 400px`) di atas latar `#F8FAFC`.
- Penjelasan singkat 1 kalimat, input jelas dengan label di atas, dan 1 tombol utama biru `#005BD6`.

### 4.2 Halaman Ringkasan (`/`)
- **Baris Atas (Header Aksi):** Sapaan singkat + nama hotspot + tombol utama besar **"+ Buat Voucher"**.
- **4 Kartu KPI:**
  1. Pemasukan Hari Ini (`Rp ...`)
  2. Voucher Terjual Hari Ini (`... pcs`)
  3. User Sedang Aktif (`... perangkat`)
  4. Perangkat Online (`X / Y online`)
- **Panel Status Perangkat:** Daftar router dengan titik status (hijau/kuning/merah), jumlah user aktif, beban CPU, dan indikator tegangan (`12.6V` atau `-` jika tidak tersedia).

### 4.3 Halaman Voucher (`/vouchers`) — Alur 2 Klik
- **Bagian Atas:** Form ringkas pembuatan voucher (atau tombol **"+ Buat Voucher"** yang membuka panel/modal cepat):
  - Pilih Router -> Pilih Paket -> Jumlah (`1`, `5`, `10`, `20`, atau custom) -> Prefix opsional -> Klik **"Buat Sekarang"**.
- **Hasil Pembuatan Voucher (Modal/Panel Langsung):**
  - Menampilkan kode voucher yang baru dibuat dalam huruf monospace besar.
  - Tombol **"Salin Teks WA"** (menyalin kode, durasi, dan harga dalam format pesan siap kirim).
  - Pilihan cetak langsung: **"Cetak Thermal 58mm"**, **"Cetak Thermal 80mm"**, atau **"Cetak Kertas A4"**.
- **Daftar Voucher:** Filter tab status (`Semua`, `Belum Dipakai`, `Aktif`, `Habis`, `Dicabut`), kotak cari kode, dan aksi cepat (`Salin`, `Cetak`, `Cabut`, serta `Simulasi Login` jika router bertipe `mock`).

### 4.4 Template Cetak Offline (`@media print`)
- Saat mencetak, seluruh elemen navigasi, tombol, dan header aplikasi **disembunyikan** menggunakan CSS `@media print`.
- **Mode Thermal 58mm / 80mm:** Lebar kertas disesuaikan (`58mm` atau `80mm`), font kontras hitam-putih tajam, berisi nama hotspot, kode voucher besar monospace, nama paket, durasi, harga, dan catatan singkat cara login.
- **Mode A4:** Grid kartu voucher rapi (misal 3–4 kolom per baris) dengan garis putus-putus (*dashed border*) sebagai panduan gunting.

### 4.5 Halaman Perangkat (`/routers`)
- Menampilkan kartu/daftar router. Setiap perangkat punya tombol: **Tes Koneksi**, **Cek Kondisi**, **Lihat User Aktif**, **Edit**, **Hapus**.
- Panel **User Aktif** menampilkan kode voucher, IP, MAC, sisa waktu, pemakaian data, dan tombol merah **"Putus"** (`Kick`).

### 4.6 Halaman Laporan (`/reports`)
- Tombol filter cepat: `Hari Ini`, `7 Hari`, `30 Hari`, plus pemilih tanggal.
- Ringkasan total transaksi & pendapatan, tabel rekap per paket, dan tombol **"Unduh CSV"** yang bekerja langsung di browser.
