# Lunasin — Aplikasi Web Pembayaran Tagihan Multi-Layanan & Pengisian Pulsa

> **Bill Payment & Top-Up Application** · Tugas Pemrograman Web 2 (Frontend)

Lunasin adalah aplikasi web *single page* (SPA) untuk **simulasi pembayaran tagihan** — listrik PLN, air PDAM, internet, tiket seminar, biaya kuliah (SPP) — serta **isi pulsa dan paket data** semua operator. Aplikasi berjalan 100% di sisi klien (tanpa backend): data tagihan memakai data dummy, proses jaringan disimulasikan dengan `setTimeout`, dan riwayat transaksi disimpan di `localStorage` browser.

Nama **Lunasin** diambil dari ajakan sehari-hari "lunasin tagihan": satu tempat untuk melunasi semua tagihan rutin.

Tampilan dibuat seperti etalase layanan PPOB (gaya Tokopedia Bayar Tagihan / Dana): **navbar dua tingkat** dengan pencarian cepat, beranda berisi banner promo, dompet ringkas, dan **grid layanan** besar. Navigasi memakai tab di atas (sesuai soal: *navbar / tab navigation, SPA style*) dan di ponsel berpindah ke navigasi bawah.

Gaya visualnya mengikuti pola aplikasi dompet digital seperti Dana, Tokopedia, dan PLN Mobile, dengan tema brand sendiri **Biru Laut** dengan aksen oranye lembut agar tetap nyaman di mata: pita saldo biru tua dengan tombol aksi cepat di beranda, kartu layanan yang menumpang di bawahnya, dan kartu datar bergaris tipis di atas latar putih-abu sejuk. Huruf memakai satu keluarga **Figtree** dengan **IBM Plex Mono** untuk nomor, serta ikon Font Awesome 6.

---

## Cara Menjalankan

1. Unduh atau clone repositori ini.
2. Buka file **`index.html`** dengan browser modern (Chrome, Edge, Firefox, Safari).
3. Klik **"Masuk dengan Akun Demo"** atau masuk dengan email apa saja + kata sandi minimal 6 karakter.

Tidak perlu instalasi atau server. Koneksi internet dibutuhkan untuk memuat library dari CDN (Tailwind, Font Awesome, qrcode.js, jsPDF, Chart.js, Google Fonts).

> Akun demo: `demo@lunasin.id` / `bayar123`

## Link Demo

- Demo (Cloudflare Pages): https://lunasin-1k3.pages.dev (domain kustom: https://lunasin.heinrichraxwell.my.id)
- Video demo: *(isi link YouTube di sini)*

## Screenshot

| Desktop | Mobile |
|---|---|
| ![Login desktop](screenshots/desktop-login.png) | ![Login mobile](screenshots/mobile-login.png) |
| ![Beranda desktop](screenshots/desktop-beranda.png) | ![Beranda mobile](screenshots/mobile-beranda.png) |
| ![Bayar tagihan desktop](screenshots/desktop-tagihan.png) | ![Bayar tagihan mobile](screenshots/mobile-tagihan.png) |
| ![Biaya kuliah desktop](screenshots/desktop-spp.png) | ![QRIS mobile](screenshots/mobile-qris.png) |
| ![Riwayat desktop](screenshots/desktop-riwayat.png) | ![Struk mobile](screenshots/mobile-struk.png) |
| ![Voucher & poin desktop](screenshots/desktop-voucher.png) | ![Voucher mobile](screenshots/mobile-voucher.png) |
| ![Kalender tagihan desktop](screenshots/desktop-kalender.png) | ![Kalender mobile](screenshots/mobile-kalender.png) |
| ![Dompet desktop](screenshots/desktop-dompet.png) | ![Anggaran mobile](screenshots/mobile-anggaran.png) |
| ![Pencarian cepat Ctrl+K](screenshots/desktop-pencarian.png) | ![Pulsa mobile](screenshots/mobile-pulsa.png) |

---

## Daftar Fitur

### 1. Beranda (Dashboard)
- Kartu **saldo simulasi** (bisa disembunyikan) dan tombol **Isi Saldo**.
- **Akses cepat** ke PLN, PDAM, Internet, Seminar, Biaya Kuliah, Pulsa, Paket Data, Riwayat.
- **Banner promo** bergeser otomatis (berhenti saat disentuh/di-hover, bisa digeser manual).
- Statistik bulan ini: total pengeluaran, jumlah transaksi, tingkat keberhasilan.
- **Grafik pengeluaran 6 bulan** (Chart.js).
- **Pengingat tagihan** yang belum dibayar dan daftar **5 transaksi terakhir** (klik untuk lihat struk).

### 2. Bayar Tagihan — PLN, PDAM, Internet, Seminar
- Tab per layanan, input **ID pelanggan 8–12 digit angka** (seminar: **kode alfanumerik**).
- Validasi **real-time** dan saat submit, penghitung digit, contoh nomor uji coba sekali klik.
- Tombol **Cek Tagihan** → *skeleton loading* → hasil: nama, alamat/periode, tagihan pokok, **denda**, biaya admin, total, dan **jatuh tempo** (tanda "terlambat" bila lewat).
- Tagihan yang sudah lunas ditampilkan berbeda dan **tidak bisa dibayar ulang**.

### 3. Biaya Kuliah / SPP
- **Cari dengan NIM 12 digit** → profil mahasiswa + daftar **6–8 tagihan per semester** (pilihan semester).
- Tabel kolom **No, Deskripsi, Jumlah, Status, Checkbox**; bisa **pilih beberapa** atau **pilih semua**; total dihitung otomatis.
- Progress pelunasan semester; tampilan tabel di desktop, kartu di ponsel.
- **Cari dengan Kode Tagihan 15 digit**, menampilkan detail seperti
  `986248962486438 | Tagihan UTS | Semester 20252 | Belum Lunas`.

### 4. Isi Pulsa & Paket Data
- Input nomor HP dengan validasi **diawali 08, 10–13 digit** (spasi/tanda hubung otomatis dibuang).
- **Deteksi operator otomatis** dari prefix nomor: Telkomsel, XL, Indosat, Tri, Smartfren, Axis.
- Peringatan jika operator yang dipilih manual **tidak cocok** dengan nomor.
- Nominal pulsa **10rb, 25rb, 50rb, 100rb, 200rb** + **nominal bebas** (Rp5.000–Rp1.000.000, kelipatan Rp1.000).
- **Paket data** per operator (kuota, masa aktif, label Terlaris/Hemat).
- **Preview ringkasan** pembelian sebelum bayar.

### 5. Metode Pembayaran (dipakai semua layanan)
| Metode | Yang ditampilkan |
|---|---|
| **Virtual Account** | Pilih bank (BCA, BNI, Mandiri, BRI, BSI, Permata) → nomor VA unik + tombol salin + instruksi ATM / m-Banking / Internet Banking |
| **QRIS** | Kode QR dari **qrcode.js** + **hitung mundur 5 menit**; habis waktu → status *Kedaluwarsa* + tombol **Buat QR Baru** |
| **Teller / Kasir** | **Kode pembayaran** + daftar **lokasi kantor/loket** pembayaran |
| Saldo Lunasin *(tambahan)* | Memotong saldo simulasi langsung |

Alur: **Bayar Sekarang** → modal konfirmasi → spinner **"Memproses pembayaran..."** → instruksi pembayaran → *Cek Status / Saya Sudah Bayar* → **modal sukses + struk** → tersimpan di riwayat.

### 6. Struk / Bukti Pembayaran
- Struk rapi dengan nomor transaksi, tanggal, rincian, metode, total.
- **Cetak** dengan `window.print()` + CSS khusus cetak (hanya struk yang tercetak).
- **Unduh PDF** dengan **jsPDF** (format struk 80 mm).

### 7. Riwayat Transaksi
- Data dari **localStorage**; kartu ringkasan (KPI), grafik **per kategori** (donat) dan **tren bulanan**.
- **Filter**: pencarian (no. transaksi, nama, nomor pelanggan), kategori, status, periode.
- Tabel di desktop, kartu di ponsel, **pagination**, buka struk tiap transaksi.
- **Ekspor CSV** dan **Hapus Riwayat** (dengan konfirmasi).

### 8. Fitur Opsional
- **Login & profil simulasi** (edit nama, email, nomor HP dengan validasi).
- **Mode gelap** (tersimpan, mengikuti sistem secara default).
- **Bantuan & FAQ** dengan pencarian + tabel **data uji coba** (klik untuk salin).
- **Metode bayar favorit** yang terpilih otomatis.
- **Pintasan keyboard**: `Ctrl+K` pencarian cepat, `Alt+1…7` pindah halaman, `Alt+D` mode gelap, panah kiri/kanan untuk tab.

### 9. Fitur Tambahan (Kreativitas & Extra Features)
Semua berjalan di browser dan tersimpan di localStorage. Halaman-halamannya ada di menu **Fitur Tambahan** pada navbar (**Fitur lainnya**), atau di halaman **Semua Fitur** (ikon grid di pojok kanan atas).

| Fitur | Isi |
|---|---|
| **Dompet** | Saldo, mutasi masuk/keluar dengan filter, isi saldo, **tarik saldo** ke rekening (validasi + biaya), ekspor mutasi **CSV** |
| **Voucher & Poin** | 1 poin tiap Rp10.000, 4 tingkatan (Reguler → Platinum), tukar poin dengan voucher. Voucher yang dipasang **otomatis memotong total** di konfirmasi bayar, struk, dan PDF |
| **Tagihan Favorit** | Simpan nomor langganan, saran dari riwayat, **bayar sekali klik** (nomor terisi & dicek otomatis) |
| **Kalender Tagihan** | Kalender bulanan dengan penanda jatuh tempo per kategori, **pengingat** buatan sendiri (bisa berulang tiap bulan) |
| **Anggaran** | Batas bulanan, progres, jatah harian, proyeksi akhir bulan, rincian per kategori, **laporan PDF** |
| **Lacak Transaksi** | Linimasa tahapan pesanan dari nomor transaksi |
| **Asisten Lunasin** | Chatbot berbasis aturan (saldo, tagihan, pengeluaran, poin, cara bayar, buka halaman) tanpa server |
| **Pusat Notifikasi** | Lonceng dengan penanda belum dibaca: pembayaran, pengingat jatuh tempo, peringatan anggaran |
| **Pencarian cepat** | `Ctrl+K` mencari halaman, aksi, dan nomor transaksi |
| **Cadangan data** | Unduh seluruh data sebagai JSON dan pulihkan kembali |

### 10. Fitur Pendukung
- **Responsif mobile-first**: desktop memakai navbar atas + layout multi-kolom; ponsel memakai bottom navigation dan modal *bottom sheet*.
- **Catatan mode simulasi** di Beranda dan **bar ringkasan pesanan** yang menempel di bawah layar ponsel (halaman Pulsa & Biaya Kuliah).
- **Toast notification** (sukses, error, info, peringatan), **loading spinner**, **skeleton**, **modal** aksesibel.
- **Edge case** ditangani: NIM/ID tidak terdaftar, tagihan sudah lunas, nomor HP/prefix tidak valid, bayar tanpa memilih metode, bayar tanpa memilih tagihan/nominal, saldo tidak cukup, QRIS kedaluwarsa, pembayaran dibatalkan, hapus riwayat saat kosong.
- **Aksesibilitas**: HTML semantik, *skip link*, label & `aria-describedby` di setiap input, `aria-invalid`, `aria-live` untuk notifikasi, fokus terkunci di dalam modal (Esc untuk menutup), navigasi tab dengan keyboard, dukungan `prefers-reduced-motion`.

---

## Teknologi

| Teknologi | Kegunaan |
|---|---|
| HTML5 | Struktur semantik (`header`, `nav`, `main`, `section`, `aside`, `dialog role`) |
| CSS3 | Flexbox, Grid, *custom properties* (variabel warna & tema gelap), animasi, `@media print` |
| JavaScript ES6+ (Vanilla) | Modul objek, `async/await`, *template literal*, *arrow function*, `Promise`, `CustomEvent`, `localStorage` |
| Tailwind CSS (CDN) | Utility class untuk layout & responsif |
| Font Awesome 6 | Ikon di seluruh antarmuka |
| Google Fonts (Figtree, IBM Plex Mono) | Huruf judul/teks dan angka/kode |
| qrcode.js | Membuat kode QR untuk QRIS |
| jsPDF | Unduh struk PDF |
| Chart.js | Grafik dasbor & riwayat |

## Struktur Folder

```
lunasin/
├── index.html              # Kerangka SPA (login, navbar, 15 halaman, modal, toast)
├── css/
│   └── style.css           # Komponen, tema gelap, animasi, CSS cetak
├── assets/
│   └── logos/              # Logo operator, bank, dan QRIS (SVG)
├── js/
│   ├── data.js             # Data dummy: tagihan, NIM, operator, bank, promo, FAQ
│   ├── utils.js            # Format, validator, Store (localStorage), Toast, Modal, Loader
│   ├── payment.js          # Metode bayar, alur checkout (VA/QRIS/Teller), struk & PDF
│   ├── extras.js           # Fitur tambahan: dompet, voucher, kalender, anggaran, asisten, Ctrl+K
│   ├── app.js              # Login, router hash, tema, pintasan keyboard
│   └── views/
│       ├── dashboard.js    # Beranda + statistik bersama
│       ├── bills.js        # PLN, PDAM, Internet, Seminar
│       ├── spp.js          # Biaya kuliah (NIM & kode tagihan)
│       ├── pulsa.js        # Pulsa & paket data
│       ├── history.js      # Riwayat transaksi
│       └── account.js      # Profil & Bantuan
└── screenshots/
```

## Data Uji Coba

| Layanan | Nomor | Keterangan |
|---|---|---|
| PLN | `532101234567` | Budi Santoso — belum lunas |
| PLN | `532111223344` | Ahmad Fauzi — belum lunas + denda |
| PLN | `532155667788` | Pelanggan bisnis |
| PLN | `532100000001` | Sudah lunas (uji bayar ulang) |
| PDAM | `1020304050` | Belum lunas |
| PDAM | `1020304099` | Belum lunas + denda |
| PDAM | `3344556677` | Sudah lunas |
| Internet | `122334455667` | Belum lunas |
| Internet | `133445566778` | Belum lunas + denda |
| Internet | `155667788990` | Sudah lunas |
| Seminar | `SEMTEK26A01`, `WEBDEV2026X`, `CYBER27VIP9` | Tiket belum dibayar |
| Seminar | `GOVTECH2026` | Sudah lunas |
| NIM | `231011400123` | 8 tagihan semester 20261 (sebagian lunas) |
| NIM | `221011500234`, `241011700345` | Mahasiswa lain |
| NIM | `201011100999` | Semua tagihan lunas |
| NIM | `231011409999` | Tidak terdaftar (uji error) |
| Kode Tagihan | `986248962486438` | Tagihan UTS Semester 20252 — belum lunas |
| No. HP | `0812…` Telkomsel, `0878…` XL, `0857…` Indosat, `0896…` Tri, `0888…` Smartfren, `0838…` Axis | Deteksi operator |
| No. HP | `07123456789` | Tidak valid (uji error) |

Semua nomor juga tersedia sebagai tombol contoh di setiap form dan di halaman **Bantuan**.

## Catatan

- Logo operator seluler, bank, dan QRIS adalah merek dagang masing-masing pemiliknya (berkas SVG di `assets/logos/`, bersumber dari Wikimedia Commons). Dipakai hanya untuk mengidentifikasi layanan di aplikasi simulasi ini.
- Seluruh transaksi adalah **simulasi**; nomor VA, QRIS, dan kode bayar bersifat fiktif.
- Untuk mengulang dari awal, buka **Profil → Reset Semua Data**.
- Tanggal jatuh tempo data contoh dihitung **relatif terhadap hari ini**, jadi status "jatuh tempo X hari lagi" selalu masuk akal.

---

## Pembuat

| | |
|---|---|
| Nama | Haidar Reyhan |
| NIM | 231011400547 |
| Mata Kuliah | Pemrograman Web 2 |
| Kampus | Universitas Pamulang |
