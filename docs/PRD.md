# Product Requirements Document (PRD) — Cataty v2.0

**Nama Produk:** Cataty  
**Versi Dokumen:** 2.0 (Diperbarui dari *PRD Personal Finance Tracker v1.0*)  
**Bahasa Aplikasi & Kategori:** Bahasa Indonesia (100%)  
**Mata Uang Default:** IDR (Rupiah, integer tanpa desimal)  
**Zona Waktu:** `Asia/Jakarta`  
**Target Pengguna:** Penggunaan pribadi (*single-user*, 1 perangkat HP utama)  
**Target Biaya Infrastruktur:** Rp0 (*Zero Cost* — Cloudflare Pages + Local IndexedDB + Google Drive pribadi)

---

## 1. Visi & Masalah yang Diselesaikan

**Cataty** adalah aplikasi pencatatan keuangan pribadi sehari-hari yang cepat dipakai di ponsel, tetap berfungsi penuh saat tidak ada sinyal (*offline-first*), akurat secara pembukuan (*ledger-first*), dan aman datanya melalui pencadangan otomatis ke Google Drive pribadi.

Masalah utama yang diselesaikan:
1. Pencatatan sering terhambat sinyal atau aplikasi lambat — diselesaikan dengan penyimpanan lokal **IndexedDB (Dexie)** dan **PWA**.
2. Pemindahan uang ke tabungan/dana darurat keliru terbaca sebagai pengeluaran — diselesaikan dengan tipe transaksi **`transfer`** antar-akun.
3. Saldo uang siap pakai tercampur dengan tabungan/dana darurat — diselesaikan dengan pemisahan **`Available Balance`**, **`Total Tracked Assets`**, dan **`Net Worth`**.
4. Satu struk belanja berisi bermacam-macam kategori — diselesaikan dengan **Multi-item Transaction** dan pemisahan **Merchant vs Category**.
5. Uang talangan (piutang), cicilan utang, dan selisih saldo riil sulit dilacak — diselesaikan dengan modul **Piutang**, **Utang**, dan **Reconcile Saldo**.

---

## 2. Prinsip Produk

1. **Accurate over fancy:** Akurasi ledger dan saldo lebih utama daripada animasi atau grafik berlebihan.
2. **Offline-first & Instant:** Semua baca/tulis terjadi di perangkat lokal; internet hanya dibutuhkan untuk sinkronisasi cadangan ke Google Drive.
3. **Fast entry:** Input transaksi harian harus nyaman dengan satu tangan di ponsel.
4. **Ledger-first:** Saldo akun tidak boleh diedit langsung; semua perubahan berasal dari transaksi atau proses *reconcile* yang tercatat.
5. **Zero-cost & Data Ownership:** Tidak ada biaya server/database bulanan; data 100% milik pengguna di perangkat dan Google Drive pribadinya.

---

## 3. Scope Fitur Lengkap (Versi 2.0)

Seluruh fitur inti dan lanjutan berikut masuk dalam cakupan arsitektur Cataty sejak awal:

| Area | Kemampuan |
|---|---|
| **Dashboard** | Available Balance, Total Tracked Assets, Net Worth, ringkasan Pemasukan/Pengeluaran periode berjalan, progress Budget utama, pengingat Recurring jatuh tempo, transaksi terbaru, dan Quick Actions |
| **Accounts (Akun)** | Buat/edit/arsip akun (`tunai`, `bank`, `e_wallet`, `tabungan`, `investasi`, `lainnya`), saldo awal, flag `include_in_available_balance`, flag `show_balance_on_dashboard` |
| **Categories & Subcategories** | Kategori Pemasukan & Pengeluaran berbahasa Indonesia, mendukung 1 level subkategori (`parent_id`), warna/ikon, arsip kategori (tidak bisa hapus permanen jika sudah dipakai) |
| **Transactions** | Tambah/edit/hapus `income` (Pemasukan), `expense` (Pengeluaran), `transfer` (Transfer antar-akun), dan `adjustment` (via Reconcile) |
| **Multi-item** | Satu transaksi Pengeluaran/Pemasukan dapat memiliki ≥ 1 item dengan kategori masing-masing |
| **Merchants** | Entitas pihak/toko terpisah dari kategori; bisa dipilih atau dibuat cepat saat input |
| **Auto-fill Histori** | Rekomendasi otomatis berdasarkan kemiripan `title` transaksi sebelumnya (tidak auto-submit) |
| **Reconcile Saldo** | Pencocokan saldo aktual rekening/dompet; selisih dicatat sebagai `adjustment` auditable |
| **Piutang / Talangan** | Catat uang yang ditalangi ke orang lain & pelunasan (penuh atau bertahap) tanpa mengotori laporan Pemasukan/Pengeluaran |
| **Utang / Pinjaman** | Catat penerimaan pinjaman (menambah kas & liabilitas) serta pembayaran cicilan (memisahkan pokok utang dan bunga/biaya) |
| **Anggaran (Budgets)** | Target batas pengeluaran bulanan per kategori dengan indikator progres |
| **Transaksi Berulang (Recurring)** | Jadwal pemasukan/pengeluaran rutin dengan pengingat *1-tap confirm* saat jatuh tempo |
| **Investasi (Manual)** | Akun khusus investasi; modal dicatat via Transfer, dividen/bunga via Pemasukan `Hasil Investasi`, dan update nilai pasar manual via Reconcile |
| **Reports (Laporan)** | Ringkasan Pemasukan vs Pengeluaran, Arus Kas Bersih (*Net Cash Flow*), breakdown per kategori/subkategori, tren bulanan |
| **PWA & Backup** | Installable PWA, Smart Debounced Auto-Backup ke Google Drive (`cataty-backup.json`), Restore dari Drive, Export/Import JSON lengkap, Export CSV |

---

## 4. Aturan Bisnis & Invariant Keuangan

### 4.1 Jenis Transaksi
1. **`income` (Pemasukan):** Uang masuk dari luar; menambah saldo 1 akun.
2. **`expense` (Pengeluaran):** Uang keluar konsumsi/biaya; mengurangi saldo 1 akun.
3. **`transfer` (Transfer):** Memindahkan uang antar-akun milik sendiri; mengurangi akun asal dan menambah akun tujuan dengan nominal sama. **Bukan** Pemasukan atau Pengeluaran.
4. **`adjustment` (Penyesuaian Reconcile):** Koreksi selisih saldo melalui modul Reconcile; auditable dan tidak dihitung sebagai Pemasukan/Pengeluaran konsumsi.

### 4.2 Formula Saldo & Ringkasan
- **Saldo Akun:** `opening_balance + income_total - expense_total + transfer_in - transfer_out + adjustment_delta`
- **Available Balance:** Total saldo seluruh akun aktif dengan `include_in_available_balance = true`.
- **Total Tracked Assets:** Total saldo seluruh akun aktif (termasuk tabungan, dana darurat, investasi).
- **Net Worth:** `Total Tracked Assets + Total Sisa Piutang - Total Sisa Utang`.
- **Net Cash Flow (Periode):** `Total Income - Total Expense` (Transfer, Reconcile, Pokok Utang/Piutang tidak memengaruhi metrik ini).

### 4.3 Invariant yang Wajib Selalu Benar (Diuji Otomatis)
1. Semua nominal transaksi & item disimpan sebagai **integer positif (> 0)** dalam Rupiah (kecuali `adjustment_delta` yang dapat positif/negatif).
2. `income` dan `expense` hanya menunjuk tepat ke 1 `account_id`.
3. `transfer` wajib memiliki `from_account_id !== to_account_id`.
4. `sum(transaction_items.amount) === transactions.total_amount` untuk seluruh transaksi `income`/`expense`.
5. Kategori pada item harus bertipe sama (`income` atau `expense`) dengan transaksi induknya.
6. `Belum Dikategorikan` dan `Lainnya` adalah kategori sistem yang terpisah dan tidak boleh digabung.
7. Menghapus/mengedit transaksi memperbarui saldo dan ringkasan secara atomik di dalam satu transaksi database.
8. Operasi piutang dan pokok utang mengubah kas serta saldo piutang/utang tanpa mengubah total Pemasukan/Pengeluaran laporan.

---

## 5. Daftar Kategori Bawaan (Bahasa Indonesia)

### 5.1 Kategori Pengeluaran (`expense`)
| Kategori | Panduan Penggunaan | Contoh |
|---|---|---|
| `Tempat Tinggal` | Hunian & utilitas rumah/kos | Kos, sewa, listrik, air |
| `Makan & Minum` | Konsumsi harian | Makan, sayur, bahan masakan, minuman |
| `Kebutuhan Rumah` | Perlengkapan rumah tangga | Sabun cuci, alat dapur, rak |
| `Transportasi` | Mobilitas & perjalanan | Bensin, ojek, bus, parkir |
| `Komunikasi & Internet` | Layanan koneksi | Paket data, Wi-Fi, pulsa |
| `Kesehatan` | Layanan medis & obat | Obat, dokter, vitamin |
| `Perawatan Diri` | Kebersihan & perawatan tubuh | Alat mandi, cukur, skincare |
| `Pribadi` | Pengeluaran personal lainnya | Barang pribadi |
| `Pendidikan` | Pembelajaran & pengembangan | Buku, kursus |
| `Pekerjaan & Bisnis` | Keperluan kerja/proyek | Domain, tools kerja |
| `Hiburan & Rekreasi` | Aktivitas santai & hiburan | Nonton, kopi santai, wisata |
| `Keluarga` | Kebutuhan/bantuan keluarga | Kirim orang tua, keperluan keluarga |
| `Sosial & Berbagi` | Iuran, hadiah, donasi | Kondangan, donasi, traktiran |
| `Pasangan` | Aktivitas hubungan personal | Kado, kencan |
| `Hewan Peliharaan` | Kebutuhan peliharaan | Pakan, pasir, dokter hewan |
| `Biaya Keuangan` | Biaya layanan keuangan | Admin bank, biaya transfer, bunga utang |
| `Belum Dikategorikan` | Sistem: belum sempat diklasifikasi | Menunggu kategorisasi |
| `Lainnya` | Sistem: diketahui tidak cocok kategori lain | Pengeluaran residual |

### 5.2 Kategori Pemasukan (`income`)
| Kategori | Panduan Penggunaan | Contoh |
|---|---|---|
| `Dukungan Keluarga` | Bantuan dana dari keluarga | Transfer orang tua/keluarga |
| `Gaji` | Upah kerja tetap | Gaji bulanan |
| `Freelance` | Pekerjaan lepas/proyek | Jasa web, desain, les |
| `Usaha & Bisnis` | Pendapatan usaha | Omzet/pembayaran klien |
| `Hadiah & THR` | Pemberian & tunjangan | THR, hadiah uang |
| `Refund & Penggantian` | Pengembalian dana pembelian/reimburse | Cashback refund, reimburse |
| `Hasil Investasi` | Imbal hasil investasi diterima | Dividen, bunga, kupon |
| `Pemasukan Lainnya` | Pemasukan sah di luar kategori khusus | Pemasukan insidental |
| `Belum Dikategorikan` | Sistem: belum sempat diklasifikasi | Menunggu kategorisasi |

---

## 6. Acceptance Criteria Minimum

- **AC-01 s/d AC-05:** Create Income, Expense (Single & Multi-item), Transfer, dan perhitungan Available Balance akurat sesuai invariant.
- **AC-06:** Manajemen kategori (pemisahan tipe, arsip, `Belum Dikategorikan` vs `Lainnya`, subkategori).
- **AC-07:** Edit & hapus transaksi berjalan atomik dan mengembalikan saldo/laporan dengan benar.
- **AC-08:** Auto-fill histori dari `title` menyarankan data tanpa auto-submit.
- **AC-09:** Reconcile Saldo menghitung selisih akurat dan membuat `adjustment` auditable.
- **AC-10:** Piutang/Talangan dan Utang/Cicilan memperbarui kas & saldo hutang/piutang dengan tepat (pokok vs bunga terpisah).
- **AC-11:** Anggaran (*Budget*) dan Transaksi Berulang (*Recurring*) berjalan akurat tanpa duplikasi.
- **AC-12:** Aplikasi berjalan penuh saat offline (PWA), dan Backup/Restore Google Drive serta Export/Import JSON & CSV mengembalikan 100% data tanpa kehilangan relasi.

---

## 7. Tahapan Implementasi

1. **Fase 0 — Scaffold & Foundation:** Setup Vue 3 + Vite + Tailwind v4 + Dexie + Vitest + PWA manifest/SW + layout mobile-first.
2. **Fase 1 — Core Ledger Engine & Unit Tests:** Implementasi `ledgerEngine.js`, skema Dexie lengkap, seeder kategori Indonesia, dan test seluruh invariant keuangan.
3. **Fase 2 — Akun, Kategori, Merchant & Transaksi:** CRUD Akun, Kategori (+Subkategori), Merchant, Input Transaksi (Income, Expense Single/Multi-item, Transfer), Auto-fill, dan Riwayat/Filter.
4. **Fase 3 — Modul Lanjutan:** Reconcile Saldo, Piutang/Talangan, Utang/Pinjaman, Anggaran (*Budget*), dan Transaksi Berulang (*Recurring*).
5. **Fase 4 — Dashboard & Laporan:** Dashboard ringkas (Available Balance, Assets, Net Worth), Laporan per kategori/periode, dan tren bulanan.
6. **Fase 5 — Backup, Restore & Deploy:** Integrasi Google Drive Smart Auto-Backup, Export/Import JSON & CSV, audit PWA offline, dan deployment ke **Cloudflare Pages**.
