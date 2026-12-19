/**
 * ============================================================================
 *  Lunasin — data.js
 *  Data simulasi (dummy) yang di-hardcode untuk seluruh aplikasi.
 *  Tidak ada koneksi ke server/API sungguhan. Semua angka adalah fiktif.
 * ============================================================================
 */
'use strict';

/** Biaya admin per kategori (Rupiah). */
const ADMIN_FEE = {
  pln: 2500,
  pdam: 2500,
  internet: 2500,
  seminar: 0,
  spp: 3500,
  pulsa: 0,      // harga pulsa sudah termasuk biaya layanan
  paket: 0,
};

/** Metadata kategori layanan (label, ikon Font Awesome, warna aksen). */
const CATEGORIES = {
  pln:      { label: 'Listrik PLN',     short: 'PLN',      icon: 'fa-bolt',             color: '#f59e0b', idLabel: 'ID Pelanggan / No. Meter', placeholder: 'Contoh: 532101234567', alnum: false },
  pdam:     { label: 'Air PDAM',        short: 'PDAM',     icon: 'fa-droplet',          color: '#0ea5e9', idLabel: 'Nomor Pelanggan PDAM',     placeholder: 'Contoh: 1020304050',   alnum: false },
  internet: { label: 'Internet & TV',   short: 'Internet', icon: 'fa-wifi',             color: '#8b5cf6', idLabel: 'Nomor Pelanggan Internet', placeholder: 'Contoh: 122334455667', alnum: false },
  seminar:  { label: 'Seminar & Event', short: 'Seminar',  icon: 'fa-ticket',           color: '#ec4899', idLabel: 'Nomor Referensi / Kode Booking', placeholder: 'Contoh: SEMTEK26A01', alnum: true },
  spp:      { label: 'Biaya Kuliah',    short: 'SPP',      icon: 'fa-graduation-cap',   color: '#0f766e', idLabel: 'NIM' },
  pulsa:    { label: 'Pulsa',           short: 'Pulsa',    icon: 'fa-mobile-screen',    color: '#3a7fc4', idLabel: 'Nomor HP' },
  paket:    { label: 'Paket Data',      short: 'Paket',    icon: 'fa-signal',           color: '#06b6d4', idLabel: 'Nomor HP' },
};

/**
 * Data tagihan umum. Key = nomor pelanggan.
 * status: 'unpaid' | 'paid'. amount = tagihan pokok, penalty = denda.
 */
const billData = {
  /* ---------------------------- LISTRIK (PLN) ---------------------------- */
  pln: {
    '532101234567': {
      name: 'Budi Santoso', address: 'Jl. Merpati No. 12, Pamulang, Tangerang Selatan',
      tariff: 'R1 / 1.300 VA', period: 'Desember 2026', meter: '04521 - 04788 kWh',
      amount: 245000, penalty: 0, dueDate: '2026-12-20', status: 'unpaid',
    },
    '532109876543': {
      name: 'Siti Rahmawati', address: 'Perum Griya Asri Blok C3/7, Serpong',
      tariff: 'R1 / 2.200 VA', period: 'Desember 2026', meter: '11230 - 11612 kWh',
      amount: 587500, penalty: 0, dueDate: '2026-12-20', status: 'unpaid',
    },
    '532111223344': {
      name: 'Ahmad Fauzi', address: 'Jl. Pajajaran Raya No. 88, Ciputat',
      tariff: 'R1 / 900 VA', period: 'November 2026', meter: '02210 - 02355 kWh',
      amount: 186300, penalty: 15000, dueDate: '2026-11-20', status: 'unpaid',
    },
    '532155667788': {
      name: 'PT Sinar Logistik Nusantara', address: 'Kawasan Industri Jatake Blok B-21, Tangerang',
      tariff: 'B2 / 23.000 VA', period: 'Desember 2026', meter: '88120 - 92455 kWh',
      amount: 6342800, penalty: 0, dueDate: '2026-12-20', status: 'unpaid',
    },
    '532199887766': {
      name: 'Dewi Lestari', address: 'Jl. Kenanga II No. 4, Bintaro Sektor 9',
      tariff: 'R1M / 900 VA', period: 'Desember 2026', meter: '06741 - 06859 kWh',
      amount: 152400, penalty: 0, dueDate: '2026-12-20', status: 'unpaid',
    },
    '532100000001': {
      name: 'Rudi Hartono', address: 'Jl. Cendrawasih No. 3, Pondok Aren',
      tariff: 'R1 / 1.300 VA', period: 'Desember 2026', meter: '03310 - 03520 kWh',
      amount: 231000, penalty: 0, dueDate: '2026-12-20', status: 'paid', paidAt: '2026-12-05T10:12:00+07:00',
    },
  },

  /* ------------------------------- PDAM ---------------------------------- */
  pdam: {
    '1020304050': {
      name: 'Hendra Wijaya', address: 'Jl. Sawo Kecik No. 21, Pamulang Barat',
      provider: 'PDAM Tirta Kerta Raharja', period: 'Desember 2026', usage: '18 m³',
      amount: 98500, penalty: 0, dueDate: '2026-12-25', status: 'unpaid',
    },
    '1020304099': {
      name: 'Maria Ulfa', address: 'Cluster Melati No. 9, Pagedangan',
      provider: 'PDAM Tirta Kerta Raharja', period: 'November 2026', usage: '27 m³',
      amount: 164200, penalty: 10000, dueDate: '2026-11-25', status: 'unpaid',
    },
    '2233445566': {
      name: 'Yayasan Pendidikan Bina Insani', address: 'Jl. Raya Puspiptek No. 5, Setu',
      provider: 'PDAM Tirta Benteng', period: 'Desember 2026', usage: '142 m³',
      amount: 1287000, penalty: 0, dueDate: '2026-12-25', status: 'unpaid',
    },
    '3344556677': {
      name: 'Joko Prasetyo', address: 'Jl. Anggrek Raya No. 17, Karawaci',
      provider: 'PDAM Tirta Benteng', period: 'Desember 2026', usage: '15 m³',
      amount: 76800, penalty: 0, dueDate: '2026-12-25', status: 'paid', paidAt: '2026-12-08T08:40:00+07:00',
    },
  },

  /* ----------------------------- INTERNET -------------------------------- */
  internet: {
    '122334455667': {
      name: 'Rina Kusuma', address: 'Jl. Bambu Apus No. 2, Pamulang',
      provider: 'IndiNet Fiber', plan: 'Paket 50 Mbps + TV', period: 'Desember 2026',
      amount: 385000, penalty: 0, dueDate: '2026-12-15', status: 'unpaid',
    },
    '133445566778': {
      name: 'Kevin Pratama', address: 'Apartemen Green Lake Tower B/1205, Cipondoh',
      provider: 'NusaLink Broadband', plan: 'Home 100 Mbps', period: 'Desember 2026',
      amount: 450000, penalty: 25000, dueDate: '2026-12-10', status: 'unpaid',
    },
    '144556677889': {
      name: 'CV Kreatif Digital Media', address: 'Ruko Golden Boulevard Blok F/18, BSD',
      provider: 'MegaNet Business', plan: 'Dedicated 200 Mbps', period: 'Desember 2026',
      amount: 1650000, penalty: 0, dueDate: '2026-12-28', status: 'unpaid',
    },
    '155667788990': {
      name: 'Lukman Hakim', address: 'Jl. Flamboyan No. 6, Ciledug',
      provider: 'IndiNet Fiber', plan: 'Paket 30 Mbps', period: 'Desember 2026',
      amount: 280000, penalty: 0, dueDate: '2026-12-15', status: 'paid', paidAt: '2026-12-02T19:22:00+07:00',
    },
  },

  /* ------------------------- SEMINAR / EVENT ----------------------------- */
  seminar: {
    'SEMTEK26A01': {
      name: 'Haikal Pratama', event: 'National Tech Summit 2026: AI for Public Service',
      venue: 'Auditorium Gedung A, Tangerang Selatan', eventDate: '2027-01-17',
      ticket: 'Reguler — Mahasiswa', period: 'Booking #A01',
      amount: 150000, penalty: 0, dueDate: '2026-12-31', status: 'unpaid',
    },
    'WEBDEV2026X': {
      name: 'Nadia Putri', event: 'Workshop Frontend Modern: Tailwind & Vanilla JS',
      venue: 'Lab Komputer Lt. 3, Kampus Viktor', eventDate: '2027-01-10',
      ticket: 'Early Bird + Sertifikat', period: 'Booking #X',
      amount: 75000, penalty: 0, dueDate: '2026-12-28', status: 'unpaid',
    },
    'CYBER27VIP9': {
      name: 'Arif Rahman', event: 'Indonesia Cyber Security Forum 2027',
      venue: 'Jakarta Convention Center, Hall B', eventDate: '2027-02-06',
      ticket: 'VIP — Akses Semua Sesi', period: 'Booking #VIP9',
      amount: 850000, penalty: 0, dueDate: '2027-01-15', status: 'unpaid',
    },
    'GOVTECH2026': {
      name: 'Sari Wulandari', event: 'GovTech Expo: Transformasi Digital Layanan Publik',
      venue: 'ICE BSD, Hall 5', eventDate: '2026-12-20',
      ticket: 'Profesional', period: 'Booking #GT',
      amount: 300000, penalty: 0, dueDate: '2026-12-15', status: 'paid', paidAt: '2026-12-01T13:05:00+07:00',
    },
  },
};

/**
 * Data mahasiswa & tagihan biaya kuliah (SPP).
 * Key = NIM (12 digit). Setiap mahasiswa punya tagihan per semester.
 * Kode semester: 20252 = Genap 2025/2026, 20261 = Ganjil 2026/2027.
 * Setiap item punya `code` (kode tagihan 15 digit) yang bisa dicari langsung.
 */
const sppData = {
  '231011400123': {
    name: 'Rizky Aditya Nugraha', program: 'S1 Teknik Informatika', faculty: 'Fakultas Ilmu Komputer',
    batch: 2023, campus: 'Kampus Viktor', status: 'Aktif',
    semesters: {
      '20261': [
        { id: 1, code: '986248962486431', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-1', type: 'SPP',       amount: 1250000, dueDate: '2026-09-15', status: 'paid' },
        { id: 2, code: '986248962486439', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-2', type: 'SPP',       amount: 1250000, dueDate: '2026-10-15', status: 'paid' },
        { id: 3, code: '986248962486440', desc: 'Tagihan UTS Semester Ganjil 2026/2027',         type: 'UTS',       amount: 450000,  dueDate: '2026-10-25', status: 'paid' },
        { id: 4, code: '986248962486441', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-3', type: 'SPP',       amount: 1250000, dueDate: '2026-11-15', status: 'unpaid' },
        { id: 5, code: '986248962486442', desc: 'Biaya Praktikum Laboratorium Komputer',         type: 'Praktikum', amount: 350000,  dueDate: '2026-11-30', status: 'unpaid' },
        { id: 6, code: '986248962486443', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-4', type: 'SPP',       amount: 1250000, dueDate: '2026-12-15', status: 'unpaid' },
        { id: 7, code: '986248962486444', desc: 'Tagihan UAS Semester Ganjil 2026/2027',         type: 'UAS',       amount: 450000,  dueDate: '2027-01-05', status: 'unpaid' },
        { id: 8, code: '986248962486445', desc: 'Biaya Kegiatan Kemahasiswaan',                  type: 'Kegiatan',  amount: 200000,  dueDate: '2027-01-10', status: 'unpaid' },
      ],
      '20252': [
        { id: 1, code: '986248962486301', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-1', type: 'SPP', amount: 1200000, dueDate: '2026-03-15', status: 'paid' },
        { id: 2, code: '986248962486302', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-2', type: 'SPP', amount: 1200000, dueDate: '2026-04-15', status: 'paid' },
        { id: 3, code: '986248962486303', desc: 'Tagihan UTS Semester Genap 2025/2026',         type: 'UTS', amount: 450000,  dueDate: '2026-04-25', status: 'paid' },
        { id: 4, code: '986248962486304', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-3', type: 'SPP', amount: 1200000, dueDate: '2026-05-15', status: 'paid' },
        { id: 5, code: '986248962486305', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-4', type: 'SPP', amount: 1200000, dueDate: '2026-06-15', status: 'paid' },
        { id: 6, code: '986248962486306', desc: 'Tagihan UAS Semester Genap 2025/2026',         type: 'UAS', amount: 450000,  dueDate: '2026-07-01', status: 'paid' },
      ],
    },
  },
  '221011500234': {
    name: 'Anisa Fitriani', program: 'S1 Sistem Informasi', faculty: 'Fakultas Ilmu Komputer',
    batch: 2022, campus: 'Kampus Witana Harja', status: 'Aktif',
    semesters: {
      '20261': [
        { id: 1, code: '986248962487101', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-1', type: 'SPP',     amount: 1100000, dueDate: '2026-09-15', status: 'paid' },
        { id: 2, code: '986248962487102', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-2', type: 'SPP',     amount: 1100000, dueDate: '2026-10-15', status: 'unpaid' },
        { id: 3, code: '986248962487103', desc: 'Tagihan UTS Semester Ganjil 2026/2027',         type: 'UTS',     amount: 450000,  dueDate: '2026-10-25', status: 'unpaid' },
        { id: 4, code: '986248962487104', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-3', type: 'SPP',     amount: 1100000, dueDate: '2026-11-15', status: 'unpaid' },
        { id: 5, code: '986248962487105', desc: 'Biaya Bimbingan Skripsi',                       type: 'Skripsi', amount: 1500000, dueDate: '2026-11-30', status: 'unpaid' },
        { id: 6, code: '986248962487106', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-4', type: 'SPP',     amount: 1100000, dueDate: '2026-12-15', status: 'unpaid' },
        { id: 7, code: '986248962487107', desc: 'Tagihan UAS Semester Ganjil 2026/2027',         type: 'UAS',     amount: 450000,  dueDate: '2027-01-05', status: 'unpaid' },
      ],
      '20252': [
        { id: 1, code: '986248962487001', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-1', type: 'SPP', amount: 1100000, dueDate: '2026-03-15', status: 'paid' },
        { id: 2, code: '986248962487002', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-2', type: 'SPP', amount: 1100000, dueDate: '2026-04-15', status: 'paid' },
        { id: 3, code: '986248962487003', desc: 'Tagihan UTS Semester Genap 2025/2026',         type: 'UTS', amount: 450000,  dueDate: '2026-04-25', status: 'paid' },
        { id: 4, code: '986248962487004', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-3', type: 'SPP', amount: 1100000, dueDate: '2026-05-15', status: 'paid' },
        { id: 5, code: '986248962487005', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-4', type: 'SPP', amount: 1100000, dueDate: '2026-06-15', status: 'unpaid' },
        { id: 6, code: '986248962487006', desc: 'Tagihan UAS Semester Genap 2025/2026',         type: 'UAS', amount: 450000,  dueDate: '2026-07-01', status: 'paid' },
      ],
    },
  },
  '241011700345': {
    name: 'Muhammad Farhan Akbar', program: 'S1 Akuntansi', faculty: 'Fakultas Ekonomi dan Bisnis',
    batch: 2024, campus: 'Kampus Pusat', status: 'Aktif',
    semesters: {
      '20261': [
        { id: 1, code: '986248962488201', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-1', type: 'SPP',      amount: 950000, dueDate: '2026-09-15', status: 'unpaid' },
        { id: 2, code: '986248962488202', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-2', type: 'SPP',      amount: 950000, dueDate: '2026-10-15', status: 'unpaid' },
        { id: 3, code: '986248962488203', desc: 'Tagihan UTS Semester Ganjil 2026/2027',         type: 'UTS',      amount: 400000, dueDate: '2026-10-25', status: 'unpaid' },
        { id: 4, code: '986248962488204', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-3', type: 'SPP',      amount: 950000, dueDate: '2026-11-15', status: 'unpaid' },
        { id: 5, code: '986248962488205', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-4', type: 'SPP',      amount: 950000, dueDate: '2026-12-15', status: 'unpaid' },
        { id: 6, code: '986248962488206', desc: 'Biaya Kuliah Kerja Lapangan (KKL)',             type: 'KKL',      amount: 750000, dueDate: '2026-12-20', status: 'unpaid' },
        { id: 7, code: '986248962488207', desc: 'Tagihan UAS Semester Ganjil 2026/2027',         type: 'UAS',      amount: 400000, dueDate: '2027-01-05', status: 'unpaid' },
        { id: 8, code: '986248962488208', desc: 'Iuran Asuransi Mahasiswa',                      type: 'Asuransi', amount: 100000, dueDate: '2027-01-10', status: 'unpaid' },
      ],
      '20252': [
        { id: 1, code: '986248962488101', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-1', type: 'SPP', amount: 900000, dueDate: '2026-03-15', status: 'paid' },
        { id: 2, code: '986248962488102', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-2', type: 'SPP', amount: 900000, dueDate: '2026-04-15', status: 'paid' },
        { id: 3, code: '986248962486438', desc: 'Tagihan UTS Semester Genap 2025/2026',         type: 'UTS', amount: 400000, dueDate: '2026-04-25', status: 'unpaid' },
        { id: 4, code: '986248962488104', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-3', type: 'SPP', amount: 900000, dueDate: '2026-05-15', status: 'paid' },
        { id: 5, code: '986248962488105', desc: 'SPP Semester Genap 2025/2026 - Cicilan ke-4', type: 'SPP', amount: 900000, dueDate: '2026-06-15', status: 'paid' },
        { id: 6, code: '986248962488106', desc: 'Tagihan UAS Semester Genap 2025/2026',         type: 'UAS', amount: 400000, dueDate: '2026-07-01', status: 'paid' },
      ],
    },
  },
  '201011100999': {
    name: 'Putri Ayu Lestari', program: 'S1 Manajemen', faculty: 'Fakultas Ekonomi dan Bisnis',
    batch: 2020, campus: 'Kampus Pusat', status: 'Aktif',
    semesters: {
      '20261': [
        { id: 1, code: '986248962489301', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-1', type: 'SPP',     amount: 900000,  dueDate: '2026-09-15', status: 'paid' },
        { id: 2, code: '986248962489302', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-2', type: 'SPP',     amount: 900000,  dueDate: '2026-10-15', status: 'paid' },
        { id: 3, code: '986248962489303', desc: 'Tagihan UTS Semester Ganjil 2026/2027',         type: 'UTS',     amount: 400000,  dueDate: '2026-10-25', status: 'paid' },
        { id: 4, code: '986248962489304', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-3', type: 'SPP',     amount: 900000,  dueDate: '2026-11-15', status: 'paid' },
        { id: 5, code: '986248962489305', desc: 'SPP Semester Ganjil 2026/2027 - Cicilan ke-4', type: 'SPP',     amount: 900000,  dueDate: '2026-12-15', status: 'paid' },
        { id: 6, code: '986248962489306', desc: 'Biaya Sidang Skripsi & Wisuda',                 type: 'Wisuda',  amount: 2500000, dueDate: '2026-12-01', status: 'paid' },
      ],
    },
  },
};

/** Label semester agar mudah dibaca. */
const SEMESTER_LABELS = {
  '20261': 'Ganjil 2026/2027 (20261)',
  '20252': 'Genap 2025/2026 (20252)',
};

/**
 * Provider seluler beserta prefix nomor (4 digit pertama) untuk deteksi otomatis.
 * Logo berupa ikon kartu SIM (bukan logo resmi) dengan warna solid khas masing-masing.
 */
const providers = [
  { id: 'telkomsel', name: 'Telkomsel',       mono: 'TSEL', color: '#e11d48',       prefixes: ['0811', '0812', '0813', '0821', '0822', '0823', '0851', '0852', '0853'] },
  { id: 'xl',        name: 'XL Axiata',       mono: 'XL',   color: '#2563eb',    prefixes: ['0817', '0818', '0819', '0859', '0877', '0878'] },
  { id: 'indosat',   name: 'Indosat Ooredoo', mono: 'IM3',  color: '#eab308',   prefixes: ['0814', '0815', '0816', '0855', '0856', '0857', '0858'] },
  { id: 'tri',       name: 'Tri (3)',         mono: '3',    color: '#7c3aed', prefixes: ['0895', '0896', '0897', '0898', '0899'] },
  { id: 'smartfren', name: 'Smartfren',       mono: 'SF',   color: '#db2777',      prefixes: ['0881', '0882', '0883', '0884', '0885', '0886', '0887', '0888', '0889'] },
  { id: 'axis',      name: 'Axis',            mono: 'AXIS', color: '#9333ea',  prefixes: ['0831', '0832', '0833', '0838'] },
];

/** Map prefix → id provider (dibangun otomatis dari array providers). */
const PREFIX_MAP = providers.reduce((map, p) => {
  p.prefixes.forEach((px) => { map[px] = p.id; });
  return map;
}, {});

/** Nominal pulsa standar. Harga = nominal + selisih harga jual. */
const pulsaNominals = [
  { value: 10000,  price: 11500 },
  { value: 25000,  price: 26000 },
  { value: 50000,  price: 50500 },
  { value: 100000, price: 99500 },
  { value: 200000, price: 198000 },
];

/** Paket data populer per provider. */
const dataPackages = {
  telkomsel: [
    { id: 'tsel-1', name: 'Combo Sakti 12 GB',  quota: '12 GB + 30 menit', validity: '30 hari', price: 65000,  tag: 'Terlaris' },
    { id: 'tsel-2', name: 'Internet OMG! 25 GB', quota: '25 GB',           validity: '30 hari', price: 110000 },
    { id: 'tsel-3', name: 'Harian 2 GB',         quota: '2 GB',            validity: '1 hari',  price: 10000 },
    { id: 'tsel-4', name: 'Unlimited Max 50 GB', quota: '50 GB + Unlimited Apps', validity: '30 hari', price: 175000 },
  ],
  xl: [
    { id: 'xl-1', name: 'Xtra Combo Flex S', quota: '10 GB',  validity: '30 hari', price: 55000, tag: 'Hemat' },
    { id: 'xl-2', name: 'Xtra Combo Flex M', quota: '20 GB',  validity: '30 hari', price: 85000 },
    { id: 'xl-3', name: 'HotRod 3 GB',       quota: '3 GB',   validity: '7 hari',  price: 25000 },
    { id: 'xl-4', name: 'Xtra Combo Flex L', quota: '40 GB',  validity: '30 hari', price: 130000 },
  ],
  indosat: [
    { id: 'isat-1', name: 'Freedom Internet 15 GB', quota: '15 GB', validity: '30 hari', price: 60000, tag: 'Terlaris' },
    { id: 'isat-2', name: 'Freedom Internet 30 GB', quota: '30 GB', validity: '30 hari', price: 100000 },
    { id: 'isat-3', name: 'Freedom Harian 1,5 GB',  quota: '1,5 GB', validity: '1 hari', price: 7000 },
  ],
  tri: [
    { id: 'tri-1', name: 'Happy 18 GB',      quota: '18 GB', validity: '30 hari', price: 50000, tag: 'Hemat' },
    { id: 'tri-2', name: 'AlwaysOn 32 GB',   quota: '32 GB', validity: '30 hari', price: 90000 },
    { id: 'tri-3', name: 'Happy Mini 4 GB',  quota: '4 GB',  validity: '5 hari',  price: 15000 },
  ],
  smartfren: [
    { id: 'sf-1', name: 'Unlimited Nonstop 6 GB/hari', quota: 'Unlimited (FUP 6 GB/hari)', validity: '28 hari', price: 100000, tag: 'Unlimited' },
    { id: 'sf-2', name: 'Kuota 20 GB',                 quota: '20 GB', validity: '30 hari', price: 60000 },
    { id: 'sf-3', name: 'Kuota Harian 1 GB',           quota: '1 GB',  validity: '1 hari',  price: 5000 },
  ],
  axis: [
    { id: 'axis-1', name: 'Bronet 24 Jam 8 GB', quota: '8 GB',  validity: '30 hari', price: 40000, tag: 'Hemat' },
    { id: 'axis-2', name: 'Bronet 24 Jam 16 GB', quota: '16 GB', validity: '30 hari', price: 70000 },
    { id: 'axis-3', name: 'OWSEM 2 GB',          quota: '2 GB',  validity: '3 hari',  price: 12000 },
  ],
};

/** Bank untuk Virtual Account beserta prefix VA (simulasi) dan instruksi. */
const banks = [
  { id: 'bca',     name: 'BCA',             prefix: '39358', color: '#1d4ed8' },
  { id: 'bni',     name: 'BNI',             prefix: '8808',  color: '#f97316' },
  { id: 'mandiri', name: 'Mandiri',         prefix: '89608', color: '#0f3d7a' },
  { id: 'bri',     name: 'BRI',             prefix: '26215', color: '#1e40af' },
  { id: 'bsi',     name: 'BSI',             prefix: '9347',  color: '#0d9488' },
  { id: 'permata', name: 'Permata',         prefix: '8625',  color: '#15803d' },
];

/** Lokasi pembayaran teller/kasir (simulasi). */
const tellerLocations = [
  { name: 'Kantor Pos Pamulang',            type: 'Kantor Pos', address: 'Jl. Siliwangi No. 1, Pamulang, Tangerang Selatan', hours: 'Senin–Sabtu, 08.00–17.00', icon: 'fa-envelope' },
  { name: 'Indomaret Point Pajajaran',      type: 'Minimarket', address: 'Jl. Pajajaran Raya No. 45, Pamulang Barat',         hours: 'Setiap hari, 24 jam',     icon: 'fa-store' },
  { name: 'Alfamart Witana Harja',          type: 'Minimarket', address: 'Jl. Surya Kencana No. 10, Pamulang',                hours: 'Setiap hari, 07.00–22.00', icon: 'fa-store' },
  { name: 'Loket Layanan Terpadu BSD',      type: 'Kantor Layanan', address: 'Gedung Pelayanan Publik Lt. 1, BSD City',        hours: 'Senin–Jumat, 08.00–15.00', icon: 'fa-building-columns' },
  { name: 'Teller Bank Mitra Cab. Ciputat', type: 'Bank',       address: 'Jl. Ir. H. Juanda No. 22, Ciputat',                 hours: 'Senin–Jumat, 08.00–15.00', icon: 'fa-landmark' },
];

/** Banner promo di dashboard. */
const promos = [
  { title: 'Cashback 20% Bayar Listrik', desc: 'Maksimal Rp25.000 untuk pembayaran PLN pertama bulan ini.', icon: 'fa-bolt', color: '#1d4f88', code: 'LISTRIKHEMAT' },
  { title: 'Gratis Admin Biaya Kuliah', desc: 'Bayar SPP via QRIS tanpa biaya admin sampai 31 Desember 2026.', icon: 'fa-graduation-cap', color: '#183f6c', code: 'KULIAHTENANG' },
  { title: 'Bonus Kuota 5 GB', desc: 'Setiap beli paket data minimal Rp50.000 untuk semua operator.', icon: 'fa-signal', color: '#155e75', code: 'KUOTAPLUS' },
];

/** Pertanyaan yang sering diajukan (halaman Bantuan). */
const faqs = [
  { q: 'Apakah transaksi di Lunasin menggunakan uang sungguhan?', a: 'Tidak. Lunasin adalah aplikasi simulasi untuk keperluan pembelajaran. Semua tagihan, nomor Virtual Account, QRIS, dan kode bayar bersifat fiktif.' },
  { q: 'Di mana data transaksi saya disimpan?', a: 'Seluruh data disimpan di localStorage browser Anda. Data tidak dikirim ke server mana pun dan akan hilang jika Anda menghapus data situs atau menekan tombol "Hapus Riwayat".' },
  { q: 'Metode pembayaran apa saja yang tersedia?', a: 'Virtual Account (BCA, BNI, Mandiri, BRI, BSI, Permata), QRIS dengan batas waktu 5 menit, pembayaran di Teller/Kasir dengan kode bayar, serta Saldo Lunasin.' },
  { q: 'Berapa lama QRIS berlaku?', a: 'Kode QRIS berlaku 5 menit sejak dibuat. Jika waktu habis, transaksi otomatis kedaluwarsa dan Anda dapat membuat kode QR baru.' },
  { q: 'Bagaimana cara membayar beberapa cicilan kuliah sekaligus?', a: 'Buka menu Biaya Kuliah, masukkan NIM, lalu centang cicilan yang ingin dibayar. Total akan dihitung otomatis sebelum Anda memilih metode pembayaran.' },
  { q: 'Mengapa tagihan saya tidak bisa dibayar?', a: 'Tagihan yang sudah berstatus Lunas tidak dapat dibayar ulang. Pastikan juga nomor pelanggan sudah benar dan sesuai format yang diminta.' },
  { q: 'Bagaimana cara mencetak atau mengunduh bukti pembayaran?', a: 'Setelah pembayaran berhasil, tekan tombol "Cetak" untuk mencetak struk atau "Unduh PDF" untuk menyimpan struk. Struk lama bisa dibuka lagi dari menu Riwayat.' },
  { q: 'Apakah tersedia mode gelap?', a: 'Ya. Tekan ikon bulan/matahari di bagian atas atau atur di halaman Profil. Pilihan Anda akan diingat di perangkat ini.' },
];

/**
 * Riwayat transaksi contoh. Dimuat sekali saat aplikasi pertama dibuka
 * agar dashboard dan grafik langsung terisi. Bisa dihapus dari menu Riwayat.
 */
const sampleTransactions = [
  { daysAgo: 2,   category: 'pulsa',    title: 'Pulsa Telkomsel Rp50.000',             customerId: '081234567890', customerName: 'Telkomsel',          amount: 50500,   method: 'qris',   status: 'success' },
  { daysAgo: 6,   category: 'pln',      title: 'Tagihan Listrik PLN — November 2026',  customerId: '532101234567', customerName: 'Budi Santoso',       amount: 238500,  method: 'va',     bank: 'bca', status: 'success' },
  { daysAgo: 11,  category: 'internet', title: 'Internet IndiNet Fiber — November 2026', customerId: '122334455667', customerName: 'Rina Kusuma',      amount: 385000,  method: 'va',     bank: 'mandiri', status: 'success' },
  { daysAgo: 15,  category: 'paket',    title: 'Paket Data XL Xtra Combo Flex M',      customerId: '081798765432', customerName: 'XL Axiata',          amount: 85000,   method: 'saldo',  status: 'success' },
  { daysAgo: 21,  category: 'pdam',     title: 'Tagihan Air PDAM — November 2026',     customerId: '1020304050',   customerName: 'Hendra Wijaya',      amount: 94300,   method: 'teller', status: 'success' },
  { daysAgo: 34,  category: 'spp',      title: 'Biaya Kuliah — 1 tagihan',             customerId: '231011400123', customerName: 'Rizky Aditya Nugraha', amount: 1250000, method: 'va',  bank: 'bni', status: 'success' },
  { daysAgo: 40,  category: 'pulsa',    title: 'Pulsa Indosat Rp25.000',               customerId: '085612345678', customerName: 'Indosat Ooredoo',    amount: 26000,   method: 'qris',   status: 'expired' },
  { daysAgo: 52,  category: 'seminar',  title: 'Tiket Workshop UI/UX Fundamental',     customerId: 'UIUX2026B07',  customerName: 'Peserta',            amount: 100000,  method: 'qris',   status: 'success' },
  { daysAgo: 66,  category: 'pln',      title: 'Tagihan Listrik PLN — Oktober 2026',   customerId: '532101234567', customerName: 'Budi Santoso',       amount: 251200,  method: 'va',     bank: 'bca', status: 'success' },
  { daysAgo: 95,  category: 'spp',      title: 'Biaya Kuliah — 2 tagihan',             customerId: '231011400123', customerName: 'Rizky Aditya Nugraha', amount: 1700000, method: 'teller', status: 'success' },
  { daysAgo: 124, category: 'internet', title: 'Internet IndiNet Fiber — Agustus 2026', customerId: '122334455667', customerName: 'Rina Kusuma',       amount: 385000,  method: 'saldo',  status: 'cancelled' },
  { daysAgo: 150, category: 'pln',      title: 'Tagihan Listrik PLN — Juli 2026',      customerId: '532101234567', customerName: 'Budi Santoso',       amount: 266800,  method: 'qris',   status: 'success' },
];

/** Akun demo untuk login simulasi. */
const DEMO_ACCOUNT = { email: 'demo@lunasin.id', password: 'bayar123', name: 'Pengguna Demo', phone: '081234567890' };

/** Saldo awal dompet Lunasin (simulasi). */
const INITIAL_BALANCE = 2500000;

/**
 * Jadikan seluruh tanggal contoh RELATIF terhadap hari ini.
 * Data aslinya ditulis untuk tanggal acuan 18 Des 2026; semua tanggal digeser
 * sebesar selisih hari ke hari ini, jadi "jatuh tempo X hari lagi" tetap
 * masuk akal kapan pun aplikasi dibuka. Label periode mengikuti bulan jatuh tempo.
 */
(function shiftSampleDates() {
  const REF = Date.UTC(2026, 11, 18);
  const now = new Date();
  const delta = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - REF) / 864e5);
  if (!delta) return;
  const shift = (iso) => {
    const d = new Date(iso);
    d.setUTCDate(d.getUTCDate() + delta);
    return iso.length === 10 ? d.toISOString().slice(0, 10) : d.toISOString();
  };
  const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  Object.entries(billData).forEach(([cat, group]) => {
    Object.values(group).forEach((b) => {
      b.dueDate = shift(b.dueDate);
      if (b.eventDate) b.eventDate = shift(b.eventDate);
      if (b.paidAt) b.paidAt = shift(b.paidAt);
      if (cat !== 'seminar' && /^[A-Za-z]+ \d{4}$/.test(b.period)) {
        const d = new Date(b.dueDate);
        b.period = `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      }
    });
  });
  Object.values(sppData).forEach((s) => Object.values(s.semesters).forEach((list) => list.forEach((i) => { i.dueDate = shift(i.dueDate); })));
})();

/**
 * Logo resmi operator, bank, dan QRIS (berkas SVG di assets/logos).
 * Nama dan merek dagang milik masing-masing perusahaan; dipakai di sini
 * hanya untuk mengidentifikasi layanan pada aplikasi simulasi.
 */
providers.forEach((p) => { p.logo = `assets/logos/${p.id}.svg`; });
banks.forEach((b) => { b.logo = `assets/logos/${b.id}.svg`; });
const QRIS_LOGO = 'assets/logos/qris.svg';
