# Product Requirements Document (PRD) — Netvoy

**Versi Dokumen:** 1.0 (MVP)  
**Target Platform:** Web App & PWA (PC, Laptop, HP)  
**Mode Operasi:** Offline-First & Online-Capable  

---

## 1. Ringkasan Produk & Latar Belakang Masalah

Di daerah terpencil yang minim sinyal seluler dan memiliki pasokan listrik terbatas (sering mati lampu atau mengandalkan tenaga surya/aki), penyediaan akses internet bersama (seperti dari Starlink, radio PTP, atau modem lokal) sering terkendala oleh sistem manajemen yang bergantung pada cloud:

1. Ketika internet uplink putus sementara, dashboard cloud tidak bisa dibuka sehingga admin/operator tidak dapat membuat atau mencetak voucher.
2. Sistem billing tradisional terlalu kompleks dan berat untuk dijalankan di perangkat hemat daya, atau tampilannya sulit dipahami operator non-teknis di lapangan.
3. Pengelola membutuhkan cara aman untuk men-deploy sistem yang sama ke lokasi atau mitra lain tanpa meninggalkan celah keamanan (seperti password default atau akses langsung ke router).

**Netvoy** hadir sebagai solusi manajemen hotspot dan voucher internet per jam yang berjalan 100% lokal di perangkat hemat daya, aman untuk di-install ulang di berbagai lokasi, mudah dipakai lewat HP maupun PC, serta siap dipantau dari jarak jauh saat internet menyala.

---

## 2. Target Pengguna

1. **Pemilik / Admin Jaringan Pusat:** Mengatur router pusat dan titik pelanggan, membuat paket internet, memantau kesehatan perangkat/tegangan aki, melihat laporan pendapatan, dan mengontrol keamanan.
2. **Operator / Kasir Lapangan *(fokus penuh pada Versi 2, di MVP memakai akun admin)*:** Menjual, membuat, menyalin, dan mencetak voucher dengan cepat menggunakan HP atau printer thermal.
3. **Teknisi / Pemasang:** Melakukan instalasi awal Netvoy di lokasi baru dengan proses setup yang unik dan aman.

---

## 3. Prinsip Desain & Arsitektur Utama

1. **100% Offline-First:** Seluruh UI, ikon, font, database (SQLite), dan logika aplikasi berjalan lokal. Tidak ada ketergantungan pada Google Fonts, CDN eksternal, atau API cloud untuk operasional inti.
2. **Online-Capable (Remote Aman):** Ketika uplink internet aktif, server lokal dapat diakses dari luar jaringan melalui VPN/tunnel terenkripsi (Tailscale atau Cloudflare Tunnel) tanpa port-forwarding berbahaya.
3. **ISP-Agnostic:** Bekerja di atas sumber internet apa pun (Starlink, IndiHome, Biznet, modem 4G/5G, atau link wireless PTP) selama masuk ke WAN router pengelola.
4. **Multi-Device (Web + PWA):** Satu aplikasi web responsif untuk desktop (layar lebar) dan smartphone (navigasi jempol di bawah), dapat ditambahkan ke layar utama HP.
5. **Aman untuk Distribusi:** Tidak ada kredensial bawaan yang sama antar instalasi. Master key enkripsi dan akun admin dibuat saat instalasi pertama (*first-run setup*).

---

## 4. Ruang Lingkup Fitur MVP (Versi 1)

### 4.1 Setup Awal (First-Run Wizard) & Autentikasi Admin
- Saat aplikasi pertama kali dibuka dan belum ada admin di database, pengguna otomatis diarahkan ke halaman **Setup Awal**.
- Admin membuat username dan password pertama, serta mengisi nama usaha/hotspot (untuk header struk cetak).
- Tidak ada username/password default yang di-hardcode.
- Login menggunakan sesi cookie aman (`HttpOnly`, `SameSite=Lax`) dan hashing password yang kuat.

### 4.2 Manajemen Perangkat / Router / Node
- Tambah, edit, hapus perangkat router (baik router pusat maupun router/AP di titik pelanggan).
- Mendukung 2 tipe adapter sejak hari pertama:
  - **Simulasi (`MockRouterAdapter`):** Untuk pengujian penuh di WiFi rumah tanpa perlu perangkat MikroTik.
  - **MikroTik (`MikroTikRouterAdapter`):** Koneksi langsung via RouterOS API.
- Tombol **Tes Koneksi** untuk memverifikasi kredensial dan status router.
- Pemantauan kesehatan node secara berkala/on-demand:
  - Status: **Hidup (Online)**, **Mati (Offline)**, atau **Tegangan Lemah (Warning)**.
  - Metrik: Jumlah user aktif, beban CPU (%), penggunaan RAM, dan **tegangan listrik/aki (`voltage` dalam Volt)** khususnya untuk perangkat MikroTik atau simulasi PLTS.

### 4.3 Manajemen Paket Internet
- CRUD profil paket internet dengan atribut:
  - Nama paket (misal: *1 Jam Ngebut*, *3 Jam Hemat*, *Harian 24 Jam*, *Mingguan*).
  - Durasi aktif dalam menit (misal: `60`, `180`, `720`, `1440`, `10080`).
  - Batas kecepatan (*rate limit*) Upload & Download (misal: `2M` / `5M`).
  - Batas kuota data dalam MB (opsional / unlimited jika kosong).
  - Harga dalam Rupiah (`IDR`).
  - Status aktif/nonaktif paket.

### 4.4 Generator & Manajemen Voucher
- **Pembuatan Voucher Cepat:** Pilih router target, pilih paket, tentukan jumlah (1 sampai 100 voucher sekaligus), dan prefix kode opsional (misal `NV-`).
- **Sinkronisasi ke Router:** Kode voucher langsung didorong ke router melalui `RouterAdapter` agar langsung bisa dipakai login hotspot.
- **Status Voucher Real-Time:**
  - `unused` (Belum Dipakai)
  - `active` (Sedang Aktif + estimasi sisa waktu)
  - `expired` (Habis)
  - `revoked` (Dicabut/Diblokir)
- **Pencarian & Filter:** Filter berdasarkan status, paket, router, atau cari kode voucher.
- **Aksi Voucher:**
  - **Salin Kode / Kirim Teks WA:** Format teks rapi siap tempel ke WhatsApp.
  - **Cetak Offline:** Tampilan cetak khusus (`@media print`) untuk **Thermal 58mm**, **Thermal 80mm**, dan **Kertas A4** (grid multi-voucher untuk dipotong).
  - **Cabut/Blokir Voucher:** Menonaktifkan voucher yang belum dipakai atau memutus voucher yang bermasalah.
  - **Simulasi Login (khusus Mode Mock):** Tombol uji untuk mensimulasikan pelanggan login memakai kode voucher saat tes tanpa MikroTik.

### 4.5 Monitor User Aktif
- Menampilkan daftar perangkat pelanggan yang sedang terhubung pada router tertentu atau seluruh router:
  - Kode voucher, alamat IP, alamat MAC, router tempat terhubung, sisa waktu, serta pemakaian data (upload/download).
- Tombol **Putus Koneksi (Kick)** untuk mengeluarkan user secara paksa dari hotspot.

### 4.6 Laporan Penjualan & Ringkasan
- **Dashboard Ringkasan:**
  - Total pemasukan hari ini dan bulan ini.
  - Jumlah voucher aktif saat ini.
  - Jumlah perangkat online vs offline/bermasalah.
  - Daftar cepat status node beserta tegangan aki/listrik.
  - Tombol aksi cepat **"Buat Voucher"**.
- **Halaman Laporan:**
  - Filter rentang waktu (Hari Ini, 7 Hari Terakhir, 30 Hari Terakhir, atau rentang tanggal custom).
  - Rekap pendapatan dan jumlah voucher terjual per paket.
  - **Export CSV Offline:** Unduh laporan transaksi dalam format `.csv` langsung dari browser tanpa internet.

### 4.7 Offline-First & PWA
- `manifest.json` lokal lengkap dengan ikon aplikasi lokal.
- Dukungan install PWA (*Add to Home Screen*) di Android, iOS, dan desktop browser.
- Seluruh aset statis disajikan lokal dari server Netvoy.

---

## 5. Ruang Lingkup Versi 2 (Roadmap Non-MVP)

Fitur berikut **tidak termasuk** dalam MVP Versi 1 agar implementasi awal tetap fokus dan cepat teruji, namun arsitektur harus siap mendukungnya nanti:

1. **Custom Captive Portal:** Editor halaman login WiFi pelanggan langsung dari dashboard.
2. **Auto-Backup Database:** Pencadangan otomatis file SQLite ke flashdisk USB lokal atau cloud storage saat uplink Starlink/internet aktif.
3. **Notifikasi & Peringatan Dini:** Alert otomatis (web push/Telegram/WA gateway saat online) jika router mati atau tegangan aki turun di bawah ambang batas (misal `< 11.5V`).
4. **Multi-Operator / Reseller:** Akun kasir terbatas yang hanya bisa mencetak voucher dan melihat penjualannya sendiri tanpa akses ke pengaturan router.
5. **Integrasi FreeRADIUS:** Autentikasi terpusat untuk skala >5–10 router hotspot.

---

## 6. Skenario Pengujian Bertahap

1. **Tahap 1 — Tes Simulasi di WiFi Rumah (Tanpa Alat Tambahan):**
   - Jalankan Netvoy di PC/Laptop yang terhubung ke WiFi rumah.
   - Buka dashboard dari HP dan laptop lain melalui IP lokal PC.
   - Tambahkan router dengan tipe `MockRouter`.
   - Buat paket 1 jam, generate voucher massal, uji cetak/salin, lalu gunakan fitur simulasi login untuk melihat user aktif dan memutus koneksi (`Kick`).
   - Matikan koneksi internet PC/WiFi uplink untuk membuktikan seluruh alur aplikasi tetap berjalan normal 100% offline.
2. **Tahap 2 — Tes Real dengan Router:**
   - Hubungkan MikroTik fisik atau MikroTik CHR (VirtualBox/Docker) ke jaringan rumah.
   - Tambahkan router dengan tipe `MikroTikRouter`, tes koneksi, buat voucher, dan coba login sungguhan dari HP ke SSID Hotspot MikroTik.
3. **Tahap 3 — Deploy Lapangan:**
   - Pasang di Mini PC / Raspberry Pi hemat daya di pusat jaringan (misal sumber Starlink + PLTS/aki), aktifkan isolasi klien dan Tailscale/Cloudflare Tunnel untuk akses jarak jauh.

---

## 7. Acceptance Criteria (Kriteria Selesai MVP)

- [ ] Aplikasi dapat dijalankan secara lokal dan seluruh halaman dapat dimuat tanpa akses internet sama sekali.
- [ ] First-run wizard muncul saat database kosong; setelah admin dibuat, seluruh halaman dan API terlindungi autentikasi.
- [ ] Kredensial router tersimpan terenkripsi di database (tidak pernah plaintext atau dikirim kembali ke frontend).
- [ ] Pengguna dapat menambah router mode `mock` maupun `mikrotik`, mengecek status kesehatan, dan melihat metrik user aktif serta tegangan.
- [ ] Pengguna dapat membuat paket per jam, meng-generate voucher satuan/massal, melihat daftar voucher, mencabut voucher, dan mencetak tampilan Thermal 58mm/80mm serta A4.
- [ ] Pengguna dapat melihat daftar user aktif dan melakukan aksi Putus Koneksi (`Kick`).
- [ ] Laporan penjualan menampilkan rekap akurat dari transaksi dan dapat di-export ke file CSV secara offline.
- [ ] `npm run build` selesai tanpa error TypeScript maupun lint fatal.

---

## 8. Catatan Keamanan & Legalitas Operasional

1. **Isolasi Jaringan Pelanggan:** Pada implementasi lapangan, trafik pelanggan WiFi wajib dipisahkan (menggunakan VLAN, bridge filter, atau firewall rule di router) agar pelanggan tidak dapat mengakses IP server Netvoy maupun port manajemen router.
2. **Proteksi Kelistrikan & Petir:** Untuk penarikan kabel LAN outdoor atau pemasangan antena PTP antar rumah di daerah terpencil, wajib menggunakan kabel outdoor berpelindung (*shielded*) serta *surge arrester* dan grounding yang baik.
3. **Kepatuhan Legalitas:** Pastikan di setiap lokasi pemasangan komersial, sumber koneksi internet yang digunakan telah memenuhi ketentuan penyedia layanan (ISP) atau melalui skema kemitraan/reseller resmi yang berlaku.
