# Sitemap & Alur Pengguna — Cataty

Dokumen ini memetakan seluruh tampilan dan alur interaksi aktual **Cataty** (navigasi berbasis state tab in-memory di `src/App.vue`, tanpa URL router).

---

## 1. Sitemap & Hierarki Navigasi

```mermaid
flowchart TD
  App["Cataty PWA Shell"] --> Nav["Bottom Navigation"]
  Nav --> Home["1. Beranda"]
  Nav --> History["2. Riwayat Transaksi"]
  Nav --> Add["3. + Catat Transaksi (Modal/Sheet)"]
  Nav --> Reports["4. Laporan & Anggaran"]
  Nav --> More["5. Menu Lainnya"]

  Home --> Hero["Hero Card: Available Balance, Total Aset & Net Worth (+ Toggle Privasi)"]
  Home --> Today["Ringkasan Hari Ini: Pemasukan & Pengeluaran"]
  Home --> DueRecurring["Pengingat Transaksi Berulang Jatuh Tempo"]
  Home --> Recent["6 Transaksi Terbaru"]

  History --> FilterSheet["Filter: Tanggal, Tipe, Akun, Kategori, Merchant"]
  History --> TxDetail["Rincian Expandable / Edit / Hapus Transaksi"]

  Reports --> ReportSummary["Arus Kas, Breakdown Kategori & Tren 6 Bulan"]
  Reports --> BudgetTab["Anggaran (Budget) Bulanan"]

  More --> AccountsPage["Kelola Akun & Reconcile Saldo"]
  More --> CategoriesPage["Kelola Kategori & Subkategori"]
  More --> MerchantsPage["Kelola Merchant"]
  More --> DebtsUnified["Utang & Pinjaman (Tab: Utang Saya / Orang Berutang)"]
  More --> BudgetsDirect["Anggaran (Budget) Bulanan"]
  More --> RecurringPage["Jadwal Transaksi Berulang"]
  More --> BackupPage["Cadangan Google Drive & Export/Import"]
```

---

## 2. Inventaris Halaman / Tampilan

1. **Beranda:**
   - Kartu utama **Available Balance** dengan sub-panel **Total Aset** dan **Net Worth** serta **tombol ikon mata** untuk menyembunyikan/menampilkan kedua metrik tersebut (`localStorage`).
   - Kartu ringkasan **Pemasukan Hari Ini** dan **Pengeluaran Hari Ini** berbasis tanggal `Asia/Jakarta` (`useClock()` dengan timer rollover tengah malam).
   - Banner pengingat **Transaksi Berulang** jatuh tempo (dengan badge *"Saldo akun tidak cukup"* dan tombol **Catat** anti double-tap).
   - **6 transaksi terbaru** (termasuk tanda `+`/`-` untuk `adjustment`).
   - *(Section Akun Aktif telah dihapus sejak `v1.2.8`.)*
2. **Riwayat Transaksi:**
   - Search bar ber-debounce (`judul`, `deskripsi item`, `merchant`).
   - Filter rentang tanggal, tipe (`income`, `expense`, `transfer`, `adjustment`), akun, kategori, dan merchant (menandai entitas terarsip dengan `(Diarsipkan)`).
   - Daftar terurut menurun (*flat list*), kartu 2 baris, rincian multi-item/transfer/catatan *expandable*, dan tombol *Muat Lebih Banyak*.
   - Preset filter *drill-down* dari Laporan dibersihkan saat keluar tab `Riwayat` atau menekan **Reset Filter**.
3. **Form Catat / Edit Transaksi (Modal/Bottom Sheet):**
   - Mendukung mode `Pengeluaran`, `Pemasukan`, `Transfer`.
   - Mendukung mode `Single Item` dan `Multi-Item`, tambah merchant cepat (`Enter` langsung menambah merchant), dan rekomendasi *Auto-fill* berbasis histori.
   - Modal terkunci selama proses simpan (`isSaving`).
4. **Laporan & Anggaran:**
   - Tab **Laporan:** Pemilih periode (*Bulan Ini*, *Bulan Lalu*, *Tahun Ini*, *Custom*), Pemasukan/Pengeluaran/Arus Kas Bersih, Breakdown Kategori interaktif (*drill-down* ke Riwayat), dan **Tren 6 Bulan Terakhir** yang dapat di-tap.
   - Tab **Anggaran:** Limit budget bulanan per kategori (menjumlahkan pengeluaran subkategori ke induk), status teks (`Aman` / `Hampir habis` / `Melebihi` + `%`), dan `progressbar` aksesibel.
5. **Menu Lainnya** *(berpindah sub-halaman via tab `Lainnya` di Bottom Nav)*:
   - **Akun & Reconcile:** Tambah/edit/arsip/aktifkan akun (konfirmasi bila masih bersaldo), ringkasan Total Available & Non-Available, serta tombol **Cocokkan Saldo (Reconcile)** yang mendukung saldo `Rp0` maupun negatif (overdraft).
   - **Kategori:** Tab Pengeluaran/Pemasukan (mereset form saat berpindah tab), subkategori 1 level, edit & arsip aman, serta proteksi kategori sistem termasuk `Biaya Keuangan`.
   - **Merchant:** Daftar merchant, tambah/edit/arsip/aktifkan kembali.
   - **Utang & Pinjaman (Terpadu):** 2 tab (*Utang Saya* dan *Orang Berutang*), kartu ringkasan total masing-masing, tombol **Catat Utang Saya** / **Catat Utang Orang**, cicilan *expandable*, pisah pokok & bunga, dan hapus atomik.
   - **Anggaran:** Akses langsung ke tampilan Anggaran yang sama dengan tab di Laporan.
   - **Transaksi Berulang:** Tambah/edit/hapus/jeda jadwal, frekuensi `daily` / `weekly` / `monthly` / `yearly` (aman akhir bulan & kabisat via `anchor_day`), badge `Saldo kurang`, dan info akun sumber/tujuan di tiap kartu.
   - **Pencadangan & Ekspor Data:** Hubungkan akun Google Drive, status sinkronisasi, tombol tunggal **Sinkronkan Sekarang** dengan dialog konflik (`Pulihkan dari Drive` / `Tetap Timpa Drive` / `Buat Ulang Cadangan Drive`), panel lipat **Opsi Lanjutan** (Pulihkan Data Terbaru & **Riwayat Versi Google Drive**), Export/Import JSON (12 tabel tervalidasi ketat), dan Export CSV.

---

## 3. Alur Pengguna Utama (Key Flows)

### 3.1 Catat Pengeluaran Harian (Fast Entry + Auto-fill)
1. Tap **`+ Catat`** di Bottom Navigation.
2. Default terbuka pada **Pengeluaran** (`Single Item`).
3. Ketik judul; aplikasi menampilkan saran histori terbaru (akun, kategori, merchant).
4. Tap saran atau isi manual, masukkan nominal, lalu tap **Simpan**.
5. *Ledger Engine* memvalidasi dan menyimpan transaksi + item secara atomik ke IndexedDB, saldo langsung diperbarui, dan *Smart Auto-Backup* menjadwalkan upload (20 detik) bila terhubung.

### 3.2 Belanja Multi-Item di Satu Merchant
1. Aktifkan mode **Multi-Item** pada form **Pengeluaran**.
2. Pilih Merchant, lalu tambahkan beberapa baris item dengan kategori berbeda.
3. Total dihitung otomatis; laporan memecah nominal per kategori item sementara mutasi akun tetap tercatat satu kali.

### 3.3 Reconcile Saldo (Termasuk `Rp0` & Negatif)
1. Buka **Lainnya → Akun** → tap ikon timbangan (**Cocokkan Saldo**).
2. Masukkan saldo aktual (mendukung `0` maupun nilai negatif/overdraft) dan alasan.
3. Sistem menghitung selisih secara atomik dari saldo DB terbaru, membuat record `reconciliations` dan transaksi `adjustment` tanpa memengaruhi total Pemasukan/Pengeluaran laporan.

### 3.4 Talangan / Piutang & Pelunasan
1. Buka **Lainnya → Utang & Pinjaman → Orang Berutang** → tap **Catat Utang Orang**.
2. Isi nama, nominal, dan akun sumber. Saldo kas berkurang, piutang bertambah, `Net Worth` tetap, dan laporan Pengeluaran tidak berubah.
3. Saat dibayar penuh/bertahap melalui **Terima Bayar**, sisa piutang berkurang secara atomik (dilindungi dari *double-submit* & *overpayment*).

### 3.5 Sinkronisasi, Konflik & Pemulihan Riwayat Google Drive
1. Buka **Lainnya → Pencadangan & Ekspor Data** (atau tap badge status di Top Bar), lalu hubungkan akun Google (scope minimal `drive.file` + `userinfo.email`, token hanya di memori).
2. Tekan **Sinkronkan Sekarang**: jika aman langsung mengunggah `cataty-backup.json`; jika Drive memiliki versi berbeda/lebih baru, file remote hilang, atau ada duplikat, sistem menahan upload dan menampilkan pilihan konfirmasi.
3. Pada **Opsi Lanjutan → Riwayat Versi**, memulihkan revisi lama **tidak** akan diam-diam menimpa cadangan terbaru di Drive — pengguna tetap harus menekan **Sinkronkan Sekarang** dan mengonfirmasi timpa jika memang ingin mengganti cadangan di Drive.
