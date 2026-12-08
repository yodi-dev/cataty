# Sitemap & Alur Pengguna — Cataty

Dokumen ini memetakan seluruh halaman/tampilan aplikasi **Cataty** serta alur interaksi utama pengguna di perangkat mobile maupun desktop.

---

## 1. Sitemap & Hierarki Navigasi

```mermaid
flowchart TD
  App["Cataty PWA Shell"] --> Nav["Bottom Navigation / Sidebar"]
  Nav --> Home["1. Beranda (Dashboard)"]
  Nav --> History["2. Riwayat Transaksi"]
  Nav --> Add["3. + Catat Transaksi (Modal/Sheet)"]
  Nav --> Reports["4. Laporan & Anggaran"]
  Nav --> More["5. Menu Lainnya & Pengaturan"]

  Home --> QuickActions["Quick Actions: Pemasukan / Pengeluaran / Transfer"]
  Home --> DueRecurring["Pengingat Transaksi Berulang"]
  Home --> AccountCards["Ringkasan Saldo Akun"]

  History --> FilterSheet["Filter: Tanggal, Tipe, Akun, Kategori, Merchant"]
  History --> TxDetail["Detail / Edit / Hapus Transaksi"]

  Reports --> ReportSummary["Arus Kas & Breakdown Kategori"]
  Reports --> BudgetTab["Anggaran (Budget) Bulanan"]

  More --> AccountsPage["Kelola Akun & Reconcile Saldo"]
  More --> CategoriesPage["Kelola Kategori & Subkategori"]
  More --> MerchantsPage["Kelola Merchant"]
  More --> ReceivablesPage["Piutang / Talangan"]
  More --> DebtsPage["Utang / Pinjaman"]
  More --> RecurringPage["Jadwal Transaksi Berulang"]
  More --> BackupPage["Cadangan Google Drive & Export/Import"]
```

---

## 2. Inventaris Halaman / Tampilan

1. **Beranda (`/`):**
   - Kartu utama **Available Balance** (uang siap pakai), disertai sub-baris **Total Aset** dan **Net Worth**.
   - Ringkasan **Pemasukan**, **Pengeluaran**, dan **Arus Kas Bersih** bulan berjalan.
   - Banner pengingat jika ada **Transaksi Berulang** yang jatuh tempo hari ini/lewat.
   - Daftar akun yang ditandai `show_balance_on_dashboard = true`.
   - 5–10 transaksi terbaru.
2. **Riwayat Transaksi (`/transactions`):**
   - Search bar (`judul`, `deskripsi item`, `merchant`).
   - Filter rentang tanggal, tipe (`income`, `expense`, `transfer`, `adjustment`), akun, kategori, merchant.
   - Daftar terkelompok per tanggal + pagination / *load more*.
3. **Form Catat / Edit Transaksi (Modal/Bottom Sheet):**
   - Mendukung mode `Pengeluaran`, `Pemasukan`, `Transfer`.
   - Mendukung mode `Single Item` dan `Multi-Item`.
   - Rekomendasi *Auto-fill* saat mengetik judul yang pernah ada.
4. **Laporan & Anggaran (`/reports`):**
   - Tab **Laporan:** Pemilih periode (Bulan ini, Bulan lalu, Tahun ini, Custom), Total Pemasukan, Total Pengeluaran, Net Cash Flow, Breakdown Pengeluaran/Pemasukan per Kategori (klik kategori -> filter ke transaksi pembentuknya).
   - Tab **Anggaran:** Daftar limit budget per kategori bulan ini, progress bar terpakai vs sisa.
5. **Menu Lainnya (`/more`):**
   - **Akun & Reconcile:** CRUD Akun, flag Available Balance & Dashboard, tombol **Cocokkan Saldo (Reconcile)** per akun.
   - **Kategori:** Tab Pengeluaran/Pemasukan, tambah kategori & subkategori, arsip kategori.
   - **Merchant:** Daftar merchant, tambah/edit/arsip.
   - **Piutang / Talangan:** Daftar piutang aktif & lunas, catat talangan baru, catat pembayaran/cicilan masuk.
   - **Utang / Pinjaman:** Daftar utang aktif & lunas, catat pinjaman baru, catat cicilan (pisahkan pokok & bunga).
   - **Transaksi Berulang:** Daftar jadwal rutin, konfirmasi jatuh tempo, pause/nonaktifkan.
   - **Pencadangan & Data:** Hubungkan akun Google Drive, status auto-backup, tombol Backup Sekarang & Restore dari Drive, Export/Import JSON, Export CSV.

---

## 3. Alur Pengguna Utama (Key Flows)

### 3.1 Catat Pengeluaran Harian (Fast Entry + Auto-fill)
1. Pengguna tap tombol **`+ Catat`** di Bottom Navigation.
2. Default tab terbuka pada **Pengeluaran** (`Single Item`).
3. Pengguna mengetik Judul (misal `"Makan siang"`). Aplikasi menampilkan saran histori terbaru (akun, kategori `Makan & Minum`, merchant).
4. Pengguna tap saran (atau isi manual), masukkan nominal, lalu tap **Simpan**.
5. *Ledger Engine* memvalidasi input, menyimpan transaksi + item secara atomik ke IndexedDB, saldo akun langsung terbarui, dan *Smart Auto-Backup* menjadwalkan upload ke Google Drive.

### 3.2 Belanja Multi-Item di Satu Merchant
1. Pada form **Pengeluaran**, pengguna aktifkan mode **Multi-Item**.
2. Pilih Merchant (misal `"Mirota"`), lalu tambahkan baris item:
   - Item 1: `"Beras"` — Kategori `Makan & Minum` — `Rp65.000`
   - Item 2: `"Sabun cuci"` — Kategori `Kebutuhan Rumah` — `Rp25.000`
3. Total otomatis terhitung `Rp90.000`. Saat disimpan, laporan akan memecah `Rp65.000` ke `Makan & Minum` dan `Rp25.000` ke `Kebutuhan Rumah`, sementara mutasi akun tercatat satu kali sebesar `Rp90.000`.

### 3.3 Reconcile Saldo (Mencocokkan Saldo Aktual)
1. Pengguna membuka menu **Akun** -> pilih akun (misal `Dompet Tunai`, saldo sistem `Rp150.000`) -> tap **Cocokkan Saldo**.
2. Pengguna memasukkan saldo riil di dompet (`Rp145.000`) dan alasan (`"Selisih uang kecil"`).
3. Sistem menghitung selisih (`-Rp5.000`), membuat record `reconciliations` dan 1 transaksi `adjustment` (`-Rp5.000`) secara atomik. Saldo akun menjadi `Rp145.000` tanpa mengubah total Pengeluaran laporan.

### 3.4 Talangan / Piutang & Pelunasan
1. Pengguna tap **Tambah Piutang**, isi nama (`"Danu"`), nominal `Rp100.000`, akun sumber (`BCA`).
2. Saldo `BCA` berkurang `Rp100.000`, saldo piutang `Danu` bertambah `Rp100.000`, `Net Worth` tetap sama, dan laporan Pengeluaran tidak berubah.
3. Saat Danu membayar `Rp50.000` ke `GoPay`: saldo `GoPay` naik `Rp50.000`, sisa piutang `Danu` turun menjadi `Rp50.000` (status `partial`).

### 3.5 Auto-Backup & Restore Google Drive
1. Pengguna masuk ke **Pengaturan -> Pencadangan**, tap **Hubungkan Google Drive**, dan memilih akun Google.
2. Setelah terhubung, setiap transaksi baru memicu *debounced auto-backup* (20 detik setelah perubahan terakhir) jika online, atau ditandai *pending* jika offline dan otomatis terkirim saat online kembali.
3. Saat pindah ke HP baru: pengguna install PWA Cataty, buka **Pencadangan**, login Google yang sama, lalu tap **Pulihkan dari Google Drive** untuk mengunduh `cataty-backup.json` dan memulihkan seluruh database lokal.
