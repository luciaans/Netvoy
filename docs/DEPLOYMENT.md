# Panduan Deployment & Keamanan Lapangan — Netvoy

Dokumen ini menjelaskan cara memasang **Netvoy** di perangkat lokal (PC Windows, Mini PC Linux, Raspberry Pi, atau Docker) serta langkah pengamanan jaringan saat dipasang di lokasi pelanggan.

---

## 1. Pilihan Metode Instalasi

### A. Docker Compose *(Direkomendasikan untuk Mini PC / Linux / Server)*
Otomatis menyala kembali setelah listrik padam (`restart: unless-stopped`) dan menjaga database tetap aman di `./data`.

```bash
docker compose up -d --build
```
Buka `http://<IP-SERVER>:3000`.

### B. One-Click Script Windows
Cocok untuk uji coba di laptop/PC Windows atau server kasir Windows:
1. Pastikan **Node.js 20+** terpasang.
2. Klik dua kali `scripts/start-windows.bat`.
3. Jika diakses dari HP di WiFi yang sama, izinkan port `3000` di Windows Firewall untuk profil **Private**.

### C. Installer Linux / Raspberry Pi (`systemd` Auto-Start)
Cocok untuk perangkat hemat daya (Raspberry Pi / Orange Pi / Mini PC Ubuntu/Debian):
```bash
chmod +x scripts/install-linux.sh
./scripts/install-linux.sh
```
Service `netvoy` akan otomatis berjalan di background pada port `3000` dan langsung hidup kembali jika listrik sempat padam.

---

## 2. Isolasi Jaringan Pelanggan (Wajib di Lapangan)

Pelanggan WiFi Hotspot **tidak boleh** bisa mengakses dashboard Netvoy (`:3000`) maupun port manajemen router (`8728`/`8291`/`80`).

Contoh aturan firewall MikroTik (sesuaikan `in-interface` dan `dst-address` dengan subnet manajemen Anda):
```rsc
/ip firewall filter
add chain=forward in-interface=bridge-hotspot dst-address=192.168.10.0/24 action=drop comment="Blokir klien hotspot ke LAN manajemen & Netvoy"
add chain=input in-interface=bridge-hotspot protocol=tcp dst-port=8728,8729,8291,22,80 action=drop comment="Blokir akses manajemen router dari klien"
```

---

## 3. Akses Jarak Jauh Aman (Starlink / CGNAT / Tanpa IP Publik)

Karena Starlink dan modem 4G menggunakan CGNAT, jangan pernah melakukan *port forwarding* ke internet publik. Gunakan salah satu tunnel terenkripsi berikut:

- **Tailscale:** Pasang Tailscale di server lokal Netvoy dan di HP admin. Buka dashboard dari luar kota melalui IP Tailscale (`http://100.x.y.z:3000`).
- **Cloudflare Tunnel (`cloudflared`):** Arahkan subdomain pribadi (misal `hotspot.domainanda.com`) ke `http://127.0.0.1:3000` tanpa membuka port router.

---

## 4. Backup & Pindah Perangkat

1. Buka menu **Settings → Backup & Restore → Download Backup (.db)** secara berkala (simpan ke flashdisk atau laptop).
2. **Penting:** Password API MikroTik dienkripsi menggunakan file lokal `data/.master.key`. Jika memindahkan Netvoy ke perangkat baru, salin juga file `data/.master.key` bersama file backup `.db`.
