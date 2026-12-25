# Panduan Update Our Class 1.0.0 → 1.1.0

Update ini menyangkut menu **Kas**. Ada dua bagian yang perlu diganti: **Kode.gs** di Apps Script dan **berkas website** di GitHub. Waktu yang dibutuhkan sekitar 10–15 menit.

## Data Anda aman

- Tidak ada sheet, kolom, atau baris yang ditambah, diubah, atau dihapus.
- Fungsi `setupAppEnvironment` **tidak perlu** dijalankan lagi.
- Alamat website dan alamat `/exec` tetap sama.
- Semua akun tetap bisa login dengan sandi yang sama.

## Apa yang baru

1. **Kas bisa dilihat per pekan, per bulan, per 3 bulan, atau per semester.** Di atas kartu ada pilihan *Pekan · Bulan · 3 Bulan · Semester*, dengan tombol ‹ › untuk mundur atau maju. Pilihan terakhir Anda diingat.
2. **Tabel centang iuran.** Tabel ini menunjukkan siapa yang sudah membayar setiap pekan: ✓ hijau berarti lunas, ✗ merah berarti belum. Klik tanda ✗ untuk langsung membuka form **Catat Bayar** dengan siswa dan pekan itu sudah terpilih.
3. **Unduh rekap dalam bentuk PDF atau Excel**, untuk satu pekan, satu bulan, 3 bulan, atau satu semester:
   - lewat tombol **Unduh Rekap** di halaman Kas, atau
   - lewat menu **Laporan → Rekap Kas**.
4. **Perbaikan tampilan:**
   - Tulisan ganda "Kelas Kelas Saya" sudah diperbaiki.
   - Bar "Komposisi realisasi iuran" sebelumnya tampil hitam penuh 100% padahal targetnya Rp 0. Sekarang bar menampilkan persentase yang benar, atau keterangan bila belum ada iuran yang jatuh tempo.

### Isi berkas unduhan

| | PDF | Excel |
|---|---|---|
| Ringkasan: saldo awal, pemasukan, pengeluaran, saldo akhir | ✅ | ✅ (lembar *Ringkasan*) |
| Tabel iuran per siswa | ✅ L / B per pekan (per bulan bila lebih dari 14 pekan) | ✅ ✓ / ✗ per pekan (lembar *Iuran Siswa*) |
| Ringkasan per pekan | ✅ | ✅ (lembar *Per Pekan*) |
| Rincian transaksi | ✅ | ✅ (lembar *Transaksi*) |
| Kolom tanda tangan wali kelas & bendahara | ✅ | — |
| Tempat penyimpanan | Otomatis tersimpan di Google Drive, dan muncul di Riwayat laporan | Langsung terunduh ke HP atau laptop |

### Aturan pembagian periode

- **Pekan** dihitung dari Senin sampai Minggu. Pekan 1 adalah pekan yang memuat tanggal mulai iuran.
- **3 bulan** mengikuti kuartal kalender: Jan–Mar, Apr–Jun, Jul–Sep, Okt–Des.
- **Semester Ganjil** = Juli–Desember. **Semester Genap** = Januari–Juni.
- Satu pekan dihitung milik bulan tempat hari **Senin**-nya berada. Contoh: pekan 30 Nov – 6 Des masuk iuran November.

### Dua angka yang sering tertukar

- **Pemasukan** adalah uang yang **diterima** pada periode itu.
- **Lunas iuran** adalah jumlah siswa yang iuran pekan itu sudah tertutup. Iuran bisa sudah tertutup walaupun dibayar lebih awal.

Contoh: Ani membayar 4 pekan sekaligus pada Pekan 5. Pemasukan Pekan 5 bertambah Rp 20.000. Status lunas Ani tercatat di Pekan 5, 6, 7, dan 8.

## Urutan update (disarankan: backend dulu)

| Kondisi | Hasilnya |
|---|---|
| Backend sudah baru, website masih lama | Website tetap berjalan seperti biasa |
| Website sudah baru, backend masih lama | Halaman Kas menampilkan pesan kuning "Backend belum diperbarui ke versi 1.1.0". Catat bayar tetap bisa dipakai. Tampilan per pekan dan unduh rekap belum bisa |
| Keduanya sudah baru | Semua fitur baru aktif |

---

## Langkah 1 — Perbarui backend (Apps Script)

1. Buka https://script.google.com, lalu buka proyek **Our Class**.
2. **Cadangkan kode lama dulu.** Klik berkas `Kode.gs`, tekan **Ctrl+A**, lalu **Ctrl+C**, dan tempel ke Notepad. Simpan dengan nama `Kode-1.0.0-cadangan.txt`.
3. Masih di `Kode.gs`, tekan **Ctrl+A** lalu **Delete** sampai editor kosong.
4. Buka berkas **Kode.gs (v1.1.0)** yang saya kirim. Salin seluruh isinya, lalu tempel ke editor.
5. Tekan **Ctrl+S** untuk menyimpan.
   - Tanda berhasil: tidak ada garis merah, dan baris ke-5 berbunyi `Versi 1.1.0`.
6. Klik **Terapkan** (*Deploy*) → **Kelola deployment** (*Manage deployments*).
7. Klik ikon ✏️ **Edit**.
8. Pada kolom **Versi**, pilih **Versi baru** (*New version*). Isi deskripsi `Our Class v1.1.0`, lalu klik **Terapkan** (*Deploy*).

   > ⚠️ Jangan memilih **Deployment baru** (*New deployment*). Pilihan itu membuat alamat `/exec` baru, sehingga website tidak tersambung lagi.

9. Untuk mengecek, buka alamat `/exec` Anda di browser. Halaman harus menampilkan `"versi":"1.1.0"`.

> Fungsi `setupAppEnvironment` **tidak perlu** dijalankan.

## Langkah 2 — Perbarui website (GitHub Pages)

ZIP yang saya kirim sudah berisi `js/config.js` dengan alamat `/exec` Anda, yang saya ambil dari repository Anda sendiri. Jadi berkas itu aman untuk ikut ditimpa.

### 2a. Bila folder repository masih ada di laptop

Folder repository adalah folder tempat dulu Anda menjalankan `git init` dan `git push`. Isinya `index.html`, `css`, dan `js`.

1. Ekstrak ZIP **our-class-frontend-1.1.0.zip**.
2. Salin **semua isi** folder hasil ekstrak ke folder repository Anda. Bila Windows bertanya, pilih **Ganti berkas di tujuan** (*Replace*).
3. Buka PowerShell di folder repository. Caranya: klik bilah alamat di File Explorer, ketik `powershell`, lalu tekan Enter.
4. Jalankan perintah berikut **satu per satu**:

```powershell
git status
git add .
git commit -m "Update kas v1.1.0"
git push
```

- `git status` harus menampilkan berkas yang berubah, antara lain `js/pages/kas.js` dan `js/xlsx.js`.
- Tanda berhasil setelah `git push`: muncul baris `main -> main`.

### 2b. Bila folder repository sudah tidak ada (misalnya dulu memakai laptop teman)

```powershell
cd $HOME\Documents
git clone https://github.com/restuputram2710/OurClass.git
cd OurClass
```

Setelah itu, salin semua isi ZIP ke folder `Documents\OurClass` dan pilih **Ganti berkas** (*Replace*). Lanjutkan dengan empat perintah di 2a (`git status` sampai `git push`).

> Bila diminta **Password** saat `git push`, tempel **Personal Access Token** (diawali `ghp_`), bukan sandi akun GitHub. Saat token ditempel, layar memang tampak kosong. Itu normal; tekan Enter saja. Cara membuat token ada di PANDUAN-INSTALASI.md, Bagian B7.

### 2c. Buka website

Tunggu 1–2 menit, buka website, lalu tekan **Ctrl+Shift+R**. Di HP, tutup lalu buka lagi tab browser-nya. Menu **Kas** sekarang menampilkan pilihan *Pekan · Bulan · 3 Bulan · Semester*.

## Langkah 3 — Isi nama kelas (opsional, dianjurkan)

Bila kelas belum diberi nama, judul dan kop laporan menampilkan "Kelas Saya". Buka **Pengaturan → Data Kelas** dan isi kolom berikut agar kop PDF dan Excel rapi:

- **Nama kelas**, misalnya `XII MIPA 2`
- **Nama wali kelas**
- **Nama sekolah**
- **Tahun ajaran**

---

## Kendala umum

| Gejala | Penyebab | Solusi |
|---|---|---|
| Ada pesan kuning "Backend belum diperbarui ke versi 1.1.0" | Langkah 1 belum selesai, atau belum dibuat **Versi baru** | Ulangi Langkah 1, nomor 6–8 |
| Tampilan Kas masih yang lama | Browser masih memakai berkas lama | Tekan **Ctrl+Shift+R** atau buka jendela Incognito |
| `/exec` masih menampilkan `"versi":"1.0.0"` | Kode baru belum disimpan, atau belum dibuat **Versi baru** | Tekan Ctrl+S, lalu ulangi Langkah 1, nomor 6–8 |
| Website tidak bisa login setelah update | Memilih **Deployment baru** sehingga alamat `/exec` berubah | Pakai deployment lama (Kelola deployment → Edit → Versi baru), atau salin alamat `/exec` yang baru ke `js/config.js` lalu push ulang |
| `git push` ditolak dengan pesan "rejected … fetch first" | Repository di GitHub berisi perubahan yang belum ada di laptop | Jalankan `git pull --no-edit`, lalu `git push` lagi |
| Excel tidak terunduh di HP | Browser memblokir unduhan | Izinkan unduhan untuk situs ini, atau pakai Chrome |

## Kembali ke versi lama (bila diperlukan)

- **Backend:** tempel isi `Kode-1.0.0-cadangan.txt`, simpan, lalu buat **Versi baru** seperti Langkah 1.
- **Website:** di folder repository, jalankan perintah berikut satu per satu:

```powershell
git revert HEAD --no-edit
git push
```

Data tetap utuh, karena versi 1.1.0 tidak mengubah isi spreadsheet.

## Hasil uji sebelum dikirim

Semua uji dijalankan di simulator Apps Script dan browser Chromium.

- **Backend: 106 uji lulus.** Yang diuji antara lain:
  - rekap pekan, bulan, 3 bulan, dan semester, termasuk pekan yang melewati pergantian bulan atau tahun;
  - kecocokan dengan daftar tunggakan;
  - PDF semua mode;
  - hak akses sekretaris;
  - fitur lain tidak berubah.
- **Browser: 38 uji lulus, tanpa error JavaScript.** Yang diuji antara lain:
  - ganti periode;
  - klik ✗ untuk catat bayar;
  - unduh Excel dan PDF dari halaman Kas maupun menu Laporan;
  - tampilan HP (lebar 390 px) tanpa geser ke samping.
- **Kompatibilitas:** website baru dengan backend lama tetap berjalan dan menampilkan pesan update.
