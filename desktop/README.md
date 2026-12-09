# Aplikasi Desktop Windows — Daftar Nilai SMPN 1 Sampang

Folder ini berisi wrapper aplikasi desktop (**Electron**) agar guru dapat membuka aplikasi di laptop Windows masing-masing sambil tetap menggunakan **1 database terpusat** di server Linux (port `1040`).

## Cara Build Installer Windows (`.exe`)

Jalankan perintah berikut di folder `desktop/` (disarankan di Windows atau Linux dengan `wine`):

```bash
cd desktop
npm install
npm run build:win
```

Hasil build akan muncul di `desktop/dist-desktop/`:
- **Installer Windows**: `Daftar Nilai SMPN 1 Sampang Setup 1.0.0.exe`
- **Versi Portable (tanpa install)**: `Daftar Nilai SMPN 1 Sampang 1.0.0.exe`

## Penggunaan di Laptop Guru
1. Pastikan laptop guru terhubung ke internet (jika memakai domain) atau VPN (jika memakai IP VPN).
2. Buka aplikasi desktop **Daftar Nilai SMPN 1 Sampang**.
3. Pada pembukaan pertama, masukkan **Alamat Server** (contoh: `https://nilai.smpn1sampang.sch.id` atau `http://<IP-VPN>:1040`) lalu klik **Simpan & Hubungkan**.
4. Login menggunakan akun guru masing-masing.

