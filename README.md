# Aplikasi Daftar Nilai & Daftar Hadir Pembelajaran

Aplikasi web pengelolaan **Daftar Nilai Asesmen Formatif**, **Daftar Nilai Asesmen Sumatif (Umum & Khusus PAI/Pend. Pancasila)**, **Daftar Hadir Pembelajaran**, dan **Cetak Cover** untuk **SMP Negeri 1 Sampang**.

Aplikasi berjalan secara otomatis pada port **`1040`** menggunakan **Express + SQLite** (`better-sqlite3`) dan antarmuka **React + TypeScript + Tailwind CSS**.

---

## Fitur Utama

1. **Manajemen Multi-Role (Admin & Guru)**
   - **Admin**: Mengelola identitas sekolah, rumus penilaian, mata pelajaran, daftar kelas & siswa (termasuk impor Excel/CSV), akun guru, serta **Data Mengajar** (centang mapel dan kelas yang diampu tiap guru).
   - **Guru**: Login menggunakan akun masing-masing dan hanya dapat mengakses **Kelas & Mata Pelajaran** yang ditugaskan kepadanya.
   - **Menu Adaptif PAI / Pendidikan Pancasila**:
     - Guru mapel umum hanya melihat menu **Daftar Nilai Sumatif** (tanpa kolom `SIKAP`).
     - Guru mapel **PAI** atau **Pendidikan Pancasila** hanya melihat menu **Daftar Nilai Sumatif PAI-PP** (dengan kolom `SIKAP`).

2. **Modul Dokumen & Output**
   - **Daftar Nilai Formatif**: Input `TP 1`–`TP 20` dengan pengelompokan `LM 1`–`LM 6` (baris header LM dapat ditampilkan/disembunyikan), perhitungan `Rata-rata Siswa` & `RATA-RATA` per kolom, cetak A4 Portrait, Download PDF, dan Export Excel.
   - **Daftar Nilai Sumatif**: Input `Tes` dan `Non Tes` pada `LM 1`–`LM 6` serta `ASESMEN SUMATIF AKHIR SEMESTER` (`SAS`), perhitungan otomatis `NS 1`–`NS 6`, `NS`, `NILAI RAPOR`, dan `RATA-RATA`, cetak A4 Portrait, Download PDF, dan Export Excel.
   - **Daftar Nilai Sumatif PAI-PP**: Format khusus mapel PAI & Pendidikan Pancasila dengan tambahan kolom `SIKAP` pada setiap LM dan SAS, cetak A4 Landscape, Download PDF, dan Export Excel.
   - **Daftar Hadir**: Input kehadiran pertemuan `1`–`30` (`•`/`H`, `S`, `I`, `A` via klik atau keyboard), tombol **Hadirkan Semua**, rekap otomatis `JUMLAH (S, I, A)`, cetak A4 Landscape, Download PDF, dan Export Excel.
   - **Cetak Cover**: Cover resmi dengan bingkai biru dongker & emas, logo sekolah, kotak identitas guru (`NAMA`, `NIP`, `MAPEL`), serta pilihan ukuran kertas responsif **A4 (21 × 29,7 cm)** dan **F4 (21,59 × 33 cm)**.

---

## Rumus Penilaian

Seluruh perhitungan diimplementasikan pada [calculations.ts](src/utils/calculations.ts) dan dapat dikonfigurasi oleh Admin melalui menu **Kelola Admin → Sekolah & Rumus Nilai**.

### 1. Asesmen Formatif
- **Pengelompokan Tujuan Pembelajaran (TP)**:
  - `LM 1`: `TP 1` – `TP 4`
  - `LM 2`: `TP 5` – `TP 7`
  - `LM 3`: `TP 8` – `TP 10`
  - `LM 4`: `TP 11` – `TP 14`
  - `LM 5`: `TP 15` – `TP 17`
  - `LM 6`: `TP 18` – `TP 20`
- **Rata-rata Siswa**:
  $$\text{Rata-rata Siswa} = \frac{\sum \text{Nilai TP terisi}}{n_{\text{TP terisi}}}$$
- **Rata-rata Kolom TP** (baris `RATA-RATA`):
  $$\text{Rata-rata TP}_k = \frac{\sum \text{Nilai siswa pada TP}_k \text{ yang terisi}}{n_{\text{siswa terisi}}}$$

### 2. Asesmen Sumatif (Umum)
Setiap Lingkup Materi (`LM 1`–`LM 6`) dan Asesmen Sumatif Akhir Semester (`SAS`) memiliki komponen **Tes** dan **Non Tes**:
- **Nilai Sumatif per LM (`NS 1`–`NS 6`) & `NS SAS`**:
  $$\text{NS} = \frac{\sum \text{Komponen terisi (Tes, Non Tes)}}{n_{\text{komponen terisi}}}$$
  *(Jika hanya `Tes` yang diisi, maka `NS = Tes`. Jika keduanya diisi, maka `NS = (Tes + Non Tes) / 2`.)*

### 3. Asesmen Sumatif PAI-PP (PAI & Pendidikan Pancasila)
Setiap `LM 1`–`LM 6` dan `SAS` memiliki 3 komponen: **Tes**, **Non Tes**, dan **SIKAP**.
- **Mode Rata-rata Sederhana** (*default*):
  $$\text{NS} = \frac{\sum \text{Komponen terisi (Tes, Non Tes, SIKAP)}}{n_{\text{komponen terisi}}}$$
- **Mode Pembobotan (%)** *(konfigurasi default Admin: `Tes = 40`, `Non Tes = 40`, `SIKAP = 20`)*:
  $$\text{NS} = \frac{\sum (\text{Nilai}_i \times \text{Bobot}_i)}{\sum \text{Bobot komponen yang terisi}}$$

### 4. Nilai Rapor (`NILAI RAPOR`)
Dihitung dari daftar `NS 1`–`NS 6` yang terisi dan `NS SAS`:
- **Mode Rata-rata** (*default*):
  $$\text{NILAI RAPOR} = \frac{\sum \text{NS}_{\text{LM terisi}} + \text{NS}_{\text{SAS}}}{n_{\text{NS terisi}}}$$
- **Mode Pembobotan (%)** *(konfigurasi default Admin: `Bobot LM = 60%`, `Bobot SAS = 40%`)*:
  $$\text{Rata-rata LM} = \frac{\sum \text{NS}_{\text{LM terisi}}}{n_{\text{LM terisi}}}$$
  $$\text{NILAI RAPOR} = \frac{(\text{Rata-rata LM} \times w_{\text{LM}}) + (\text{NS}_{\text{SAS}} \times w_{\text{SAS}})}{w_{\text{LM}} + w_{\text{SAS}}}$$
  *(Jika salah satu dari LM atau SAS belum terisi, nilai diambil dari komponen yang tersedia.)*

### 5. Daftar Hadir
- Status per pertemuan (`1`–`30`): `H` (Hadir, tampil sebagai `•`), `S` (Sakit), `I` (Izin), `A` (Alpa).
- Kolom `JUMLAH` menghitung total masing-masing status `S`, `I`, dan `A` dari pertemuan 1 sampai 30 secara otomatis.

---

## Akun Default Awal

Saat pertama kali dijalankan, database SQLite (`data/df_nilai.db`) otomatis membuat akun awal berikut:
- **Admin**: username `admin` | password `admin123`
- **Contoh Guru**: username `idris` | password `guru123`

*(Disarankan segera mengganti password dan menambah akun guru melalui menu **Kelola Admin**.)*

---

## Instalasi & Menjalankan Aplikasi

```bash
# 1. Install dependencies
npm install

# 2. Build frontend (dist/)
npm run build

# 3. Jalankan server produksi (port 1040)
npm start
```

Untuk pengembangan frontend dengan hot-reload (proxy `/api` ke port `1040`):
```bash
npm run dev
```

### Manajemen Service Otomatis (`systemd --user`)
Aplikasi dijalankan oleh `df-nilai.service` agar tetap aktif di port **`1040`** dan menyala otomatis saat komputer restart/mati listrik:

```bash
# Cek status service
systemctl --user status df-nilai.service

# Restart service setelah rebuild
npm run build && systemctl --user restart df-nilai.service
```

