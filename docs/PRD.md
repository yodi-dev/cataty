# Product Requirements Document (PRD) — Cataty

**Nama Produk:** Cataty  
**Versi Aplikasi Saat Ini:** `1.2.11` (lihat [CHANGELOG.md](../CHANGELOG.md))  
**Versi Dokumen:** `2.1` (disinkronkan dengan kondisi aplikasi terkini; poin relevan dari *PRD v1.0* telah digabungkan dan file historis v1.0 dihapus)  
**Bahasa Aplikasi & Kategori:** Bahasa Indonesia (100%)  
**Mata Uang Default:** IDR (Rupiah, integer tanpa desimal)  
**Zona Waktu:** `Asia/Jakarta`  
**Target Pengguna:** Penggunaan pribadi (*single-user*, fokus mobile/PWA)  
**Domain Produksi:** `https://cataty.awanbeo.my.id` & `https://cataty.pages.dev`  
**Target Biaya Infrastruktur:** Rp0 (*Zero Cost* — Cloudflare Pages + Local IndexedDB + Google Drive pribadi)

---

## 1. Visi & Masalah yang Diselesaikan

**Cataty** adalah aplikasi pencatatan keuangan pribadi sehari-hari yang cepat dipakai di ponsel, tetap berfungsi penuh saat tidak ada sinyal (*offline-first*), akurat secara pembukuan (*ledger-first*), dan aman datanya melalui pencadangan otomatis ke Google Drive pribadi.

Masalah utama yang diselesaikan:
1. Pencatatan sering terhambat sinyal atau aplikasi lambat — diselesaikan dengan penyimpanan lokal **IndexedDB (Dexie.js)** dan **PWA**.
2. Pemindahan uang ke tabungan/dana darurat keliru terbaca sebagai pengeluaran — diselesaikan dengan tipe transaksi **`transfer`** antar-akun.
3. Saldo uang siap pakai tercampur dengan tabungan/dana darurat — diselesaikan dengan pemisahan **`Available Balance`**, **`Total Tracked Assets`**, dan **`Net Worth`**.
4. Satu struk belanja berisi bermacam-macam kategori — diselesaikan dengan **Multi-item Transaction** dan pemisahan **Merchant vs Category**.
5. Uang talangan (piutang), cicilan utang, dan selisih saldo riil sulit dilacak — diselesaikan dengan modul **Utang & Piutang Terpadu** serta **Reconcile Saldo**.

---

## 2. Prinsip Produk

1. **Accurate over fancy:** Akurasi ledger dan saldo lebih utama daripada animasi atau grafik berlebihan.
2. **Offline-first & Instant:** Semua baca/tulis terjadi di perangkat lokal; internet hanya dibutuhkan untuk sinkronisasi cadangan ke Google Drive.
3. **Fast entry:** Input transaksi harian harus nyaman dengan satu tangan di ponsel (`>=44px` touch target, iOS-friendly controls).
4. **Ledger-first:** Saldo akun tidak boleh diedit langsung; semua perubahan berasal dari transaksi atau proses *reconcile* yang tercatat.
5. **Zero-cost & Data Ownership:** Tidak ada biaya server/database bulanan; data 100% milik pengguna di perangkat dan Google Drive pribadinya.
6. **Build for real use:** Setiap fitur baru harus menjawab kebutuhan nyata tanpa menambah kompleksitas yang tidak perlu.

---

## 3. Scope Fitur Terkini (v1.2.11)

Seluruh fitur berikut telah terimplementasi pada basis kode Cataty saat ini:

| Area | Kemampuan Aktual |
|---|---|
| **Beranda (Dashboard)** | Hero Card **`Available Balance`**, sub-metrik **`Total Aset`** & **`Net Worth`** dengan **toggle privasi (ikon mata)** yang tersimpan di `localStorage` (`cataty_hide_asset_metrics`), kartu ringkasan **Pemasukan Hari Ini** & **Pengeluaran Hari Ini** berbasis tanggal `Asia/Jakarta` (`useClock()`), pengingat **Transaksi Berulang** jatuh tempo (termasuk peringatan *"Saldo akun tidak cukup"*), 6 transaksi terbaru, dan Quick Actions. *(Section Akun Aktif telah dihapus dari Beranda sejak `v1.2.8`.)* |
| **Akun (`Accounts`)** | Buat/edit/arsip akun (`cash`, `bank`, `e_wallet`, `savings`, `investment`, `other`), saldo awal, ringkasan **Total Available** & **Total Non-Available**, flag `include_in_available_balance`, pengurutan otomatis berdasarkan tipe akun (`Tunai` → `Bank` → `E-Wallet` → `Tabungan` → `Investasi` → `Lainnya`). *(Field `show_balance_on_dashboard` tetap dipertahankan di skema DB demi kompatibilitas snapshot JSON, namun opsi checkbox-nya dihapus dari UI sejak `v1.2.8`.)* |
| **Kategori & Subkategori** | Kategori Pemasukan & Pengeluaran Bahasa Indonesia, 1 level subkategori (`parent_id`) dikelompokkan hierarkis di bawah induknya, warna/ikon, edit & arsip aman (tidak dapat dihapus permanen jika sudah dipakai), daftar arsip (*Aktifkan* kembali). |
| **Transaksi** | Tambah/edit/hapus `income` (Pemasukan), `expense` (Pengeluaran), `transfer` (Transfer antar-akun), dan `adjustment` (khusus via Reconcile). Edit/hapus langsung transaksi `adjustment` dan transaksi bunga `debt` diblokir demi integritas ledger. |
| **Multi-item** | Satu transaksi Pengeluaran/Pemasukan dapat memiliki ≥ 1 item dengan kategori masing-masing, dengan rincian *expandable* pada halaman Riwayat. |
| **Merchant** | Entitas pihak/toko terpisah dari kategori; bisa dipilih, dibuat cepat saat input, diedit, atau diarsipkan/diaktifkan kembali. |
| **Auto-fill Histori** | Rekomendasi otomatis berbasis histori `title` (normalisasi `trim` + `lowercase`) tanpa *auto-save*/*auto-submit*. |
| **Riwayat Transaksi** | Pencarian (`title`, deskripsi item, `merchant`), filter lengkap (tanggal, tipe, akun, kategori, merchant), layout kartu mobile 2 baris, rincian multi-item/transfer/catatan *expandable*, dan pagination. |
| **Reconcile Saldo** | Pencocokan saldo aktual rekening/dompet (mendukung input `Rp0`); selisih dicatat sebagai transaksi `adjustment` auditable. |
| **Utang & Pinjaman (Terpadu)** | Satu halaman **Utang & Pinjaman** dengan 2 tab (*Utang Saya* & *Orang Berutang*), kartu ringkasan total masing-masing, pembayaran penuh/bertahap, riwayat cicilan *expandable*, pemisahan pokok utang & bunga (bunga otomatis tercatat sebagai `expense` kategori `Biaya Keuangan`), dan hapus catatan atomik. |
| **Anggaran (`Budgets`)** | Target batas pengeluaran bulanan per kategori dengan indikator progres, serta dukungan edit & hapus. |
| **Transaksi Berulang (`Recurring`)** | Frekuensi **Harian (`daily`)**, **Mingguan (`weekly`)**, **Bulanan (`monthly`)**, dan **Tahunan (`yearly`)**; pengingat *1-tap confirm* di Beranda; validasi saldo cukup untuk `expense`/`transfer` (diblokir jika saldo akun sumber kurang); dropdown kategori sinkron dengan hierarki subkategori; edit/hapus/pause jadwal. |
| **Investasi (Manual)** | Akun khusus investasi; modal dicatat via Transfer, dividen/bunga via Pemasukan `Hasil Investasi`, dan update nilai pasar manual via Reconcile. |
| **Laporan (`Reports`)** | Pemilih periode (*Bulan Ini*, *Bulan Lalu*, *Tahun Ini*, *Custom*), Pemasukan/Pengeluaran/Arus Kas Bersih, breakdown kategori interaktif (*drill-down* ke Riwayat), grafik tren 6 bulan yang bisa di-tap, serta tab Anggaran. Kategori tanpa transaksi pada periode terpilih disembunyikan. |
| **Backup, Sinkronisasi & Ekspor** | Smart Debounced Auto-Backup (20 detik) ke Google Drive (`cataty-backup.json`) dengan tombol tunggal **Sinkronkan Sekarang**, penjaga konflik `lastKnownRemoteMtime` agar perangkat baru tidak menimpa cadangan Drive, panel **Opsi Lanjutan** (Pulihkan Data Terbaru & **Riwayat Versi Google Drive**), timeout OAuth/fetch anti-stuck & retry `401`, lanjut antrean saat online/`visibilityState === 'visible'`, Export/Import JSON (12 tabel dengan validasi `schemaVersion`), serta Export CSV aman dari *formula injection*. |
| **PWA, UX & Legal** | Installable PWA (ikon PNG full-bleed `180/192/512`), transisi halus GPU (`prefers-reduced-motion`), styling `<select>` & input tanggal iOS-friendly (`16px` pada `pointer: coarse`, `min-h-11`), modal close via `Escape`/backdrop (`useModalBehavior`), tag versi otomatis (`__APP_VERSION__`) di Top Bar & footer Awanbeo, logo OAuth 120×120, serta halaman publik [privacy.html](../public/privacy.html) dan [terms.html](../public/terms.html). |

### Di Luar Scope Saat Ini (*Non-Goals*)
- Integrasi otomatis bank, e-wallet, atau Open Banking.
- Multi-user, shared wallet, dan household account.
- Kategorisasi otomatis berbasis AI.
- Multi-currency (selain IDR).
- Server backend / database cloud berbayar.
- Pelacakan harga pasar saham/emas *real-time* dan *unrealized gain/loss*.

---

## 4. Aturan Bisnis, Klasifikasi & Invariant Keuangan

### 4.1 Jenis Transaksi
1. **`income` (Pemasukan):** Uang masuk dari luar; menambah saldo 1 akun.
2. **`expense` (Pengeluaran):** Uang keluar konsumsi/biaya; mengurangi saldo 1 akun.
3. **`transfer` (Transfer):** Memindahkan uang antar-akun milik sendiri; mengurangi akun asal dan menambah akun tujuan dengan nominal sama. **Bukan** Pemasukan atau Pengeluaran. Setoran tabungan/dana darurat/investasi wajib memakai `transfer`, bukan tipe transaksi `saving` atau `expense`.
4. **`adjustment` (Penyesuaian Reconcile):** Koreksi selisih saldo melalui modul Reconcile; auditable dan tidak dihitung sebagai Pemasukan/Pengeluaran konsumsi.

### 4.2 Formula Saldo & Ringkasan
- **Saldo Akun:** `opening_balance + income_total - expense_total + transfer_in - transfer_out + adjustment_delta + dampak_kas_piutang_dan_pokok_utang`
- **Available Balance:** Total saldo seluruh akun aktif dengan `include_in_available_balance = true`.
- **Total Tracked Assets:** Total saldo seluruh akun aktif (termasuk tabungan, dana darurat, investasi).
- **Net Worth:** `Total Tracked Assets + Total Sisa Piutang - Total Sisa Utang`.
- **Net Cash Flow (Periode):** `Total Income - Total Expense` (Transfer, Reconcile, Pokok Utang/Piutang tidak memengaruhi metrik ini).

### 4.3 Aturan Invariant yang Wajib Selalu Benar
1. Semua nominal transaksi & item disimpan sebagai **integer positif (> 0)** dalam Rupiah (kecuali `adjustment_delta` yang dapat positif/negatif, dan saldo awal/reconcile yang boleh `0`).
2. `income`, `expense`, dan `adjustment` hanya menunjuk tepat ke 1 `account_id`.
3. `transfer` wajib memiliki `from_account_id !== to_account_id`.
4. `sum(transaction_items.amount) === transactions.total_amount` untuk seluruh transaksi `income`/`expense`.
5. Kategori pada item harus bertipe sama (`income` atau `expense`) dengan transaksi induknya.
6. `Belum Dikategorikan` dan `Lainnya` adalah kategori sistem yang terpisah dan tidak boleh digabung.
7. Saldo akun tidak boleh berubah hanya karena mengedit nama Merchant atau Category.
8. Menghapus/mengedit transaksi memperbarui saldo dan ringkasan secara atomik di dalam satu transaksi IndexedDB (`db.transaction('rw', ...)`).
9. Operasi piutang dan pokok utang mengubah kas serta saldo piutang/utang tanpa mengubah total Pemasukan/Pengeluaran laporan (hanya bunga/biaya utang yang masuk `expense` kategori `Biaya Keuangan`).
10. Konfirmasi transaksi berulang bertipe `expense` atau `transfer` wajib diblokir jika saldo akun sumber tidak mencukupi.

### 4.4 Aturan Auto-Fill Berbasis Histori
1. Cari kesamaan `title` setelah normalisasi sederhana (`trim` spasi + `lowercase`; jangan menghapus kata yang mengubah makna).
2. Prioritaskan transaksi terbaru dengan judul tersebut.
3. Sarankan `type`, `account`, `merchant`, dan `category`/item terakhir yang digunakan.
4. Untuk transaksi multi-item, tawarkan rincian item terakhir sebagai template yang dapat diedit pengguna.
5. Jika akun/kategori/merchant pada histori sudah diarsipkan, tangani secara aman agar tidak merusak form.
6. Pengguna selalu dapat mengubah seluruh field; sistem **tidak boleh** melakukan *auto-save* atau *auto-submit*.

### 4.5 Panduan Kasus Tepi Klasifikasi
- **Kafe / kopi:** gunakan `Makan & Minum` bila konsumsi harian biasa, atau `Hiburan & Rekreasi` bila konteks utamanya rekreasi/nongkrong (atau gunakan subkategori).
- **Rokok:** sementara dikelompokkan ke `Pribadi` (aturan klasifikasi, bukan anjuran konsumsi).
- **Biaya admin transfer / bunga utang / biaya transaksi investasi:** catat sebagai `expense` kategori `Biaya Keuangan`.
- **Tabungan / dana darurat / beli investasi:** catat sebagai `transfer` antar-akun, bukan `expense`.
- **Penarikan tabungan / pinjaman diterima / salah transfer kembali:** **bukan** `income`.
- **Uang talangan ke teman:** catat lewat tab *Orang Berutang* (Piutang), bukan `expense`/`income` biasa.
- **`Belum Dikategorikan` vs `Lainnya`:** `Belum Dikategorikan` = belum sempat diklasifikasi; `Lainnya` = diketahui tidak cocok kategori lain. Keduanya disembunyikan dari laporan bila tidak memiliki transaksi pada periode terpilih.

---

## 5. Daftar Kategori Bawaan (Bahasa Indonesia)

Sesuai seeder aktual di [src/db/seedData.js](../src/db/seedData.js):

### 5.1 Kategori Pengeluaran (`expense`) — 18 Kategori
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

### 5.2 Kategori Pemasukan (`income`) — 9 Kategori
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

## 6. Acceptance Criteria & Skenario Uji Referensi

### 6.1 Acceptance Criteria Minimum
- **AC-01 s/d AC-05:** Create Income, Expense (Single & Multi-item), Transfer, dan perhitungan Available Balance akurat sesuai invariant.
- **AC-06:** Manajemen kategori (pemisahan tipe, arsip, `Belum Dikategorikan` vs `Lainnya`, subkategori).
- **AC-07:** Edit & hapus transaksi berjalan atomik dan mengembalikan saldo/laporan dengan benar.
- **AC-08:** Auto-fill histori dari `title` menyarankan data tanpa *auto-submit*.
- **AC-09:** Reconcile Saldo menghitung selisih akurat (termasuk target `Rp0`) dan membuat `adjustment` auditable.
- **AC-10:** Utang & Piutang memperbarui kas & saldo utang/piutang secara tepat (pokok vs bunga terpisah).
- **AC-11:** Anggaran (`Budget`) dan Transaksi Berulang (`Recurring` termasuk `daily` + validasi saldo cukup) berjalan akurat tanpa duplikasi.
- **AC-12:** Aplikasi berjalan penuh saat offline (PWA), dan Backup/Restore Google Drive (dengan *conflict guard* & *revisions*) serta Export/Import JSON & CSV aman tanpa kehilangan data/relasi.

### 6.2 Skenario Uji Konkret (Referensi QA)
| ID | Skenario | Hasil yang Diharapkan |
|---|---|---|
| T-01 | Tambah Expense `Rp25.000` | Saldo akun turun `Rp25.000`; Expense naik `Rp25.000` |
| T-02 | Tambah Income `Rp100.000` | Saldo akun naik `Rp100.000`; Income naik `Rp100.000` |
| T-03 | Transfer `Rp10.000` Rekening Utama → Tabungan | Utama turun, Tabungan naik; Income/Expense tidak berubah |
| T-04 | Tabungan dikecualikan dari Available Balance | Transfer Utama → Tabungan menurunkan Available Balance |
| T-05 | Transfer kembali `Rp4.000` dari Tabungan | Available Balance naik `Rp4.000`; bukan Income |
| T-06 | Multi-item `Rp50.000`: `Rp30.000` Makan & Minum, `Rp20.000` Kebutuhan Rumah | Total Expense `Rp50.000`; breakdown kategori sesuai item |
| T-07 | Total item tidak cocok dengan `total_amount` | Validasi ledger menolak transaksi agar data tetap konsisten |
| T-08 | Kategori bertipe `expense` dipakai pada `income` | Ditolak validasi ledger |
| T-09 | Transfer dengan akun asal = tujuan | Ditolak |
| T-10 | Kategori tanpa transaksi pada periode terpilih | Tidak tampil di Laporan |
| T-11 | Menghapus Expense | Saldo dan agregasi kembali benar secara atomik |
| T-12 | Mengetik judul yang pernah dipakai | Rekomendasi *auto-fill* muncul, tidak tersimpan otomatis |
| T-13 | Konfirmasi Recurring `expense`/`transfer` saat saldo akun kurang | Diblokir dengan pesan error; jadwal tidak maju dan saldo tidak berubah |
| T-14 | Perangkat baru terhubung ke akun Google dengan backup lebih baru | `Sinkronkan Sekarang` / conflict guard menahan timpa otomatis & menawarkan Pulihkan/Timpa/Revisions |
| T-15 | Ekspor CSV berisi judul berawalan `=`, `+`, `-`, `@` | Karakter dinetralkan untuk mencegah *CSV formula injection* |

---

## 7. Status Fase & Definition of Done (DoD)

Seluruh fase pembangunan inti telah **selesai** (aplikasi aktif di versi `1.2.11`):
- **Fase 0 (`0.1.0`)** — Scaffold & Foundation *(Selesai)*
- **Fase 1 (`0.2.0`)** — Core Ledger Engine, Skema Dexie & Invariant Tests *(Selesai)*
- **Fase 2 (`0.3.0`)** — Akun, Kategori/Subkategori, Merchant, Transaksi & Riwayat *(Selesai)*
- **Fase 3 (`0.4.0`)** — Reconcile Saldo, Piutang, Utang, Anggaran & Recurring *(Selesai)*
- **Fase 4 (`0.5.0`)** — Laporan Keuangan, Drill-Down Kategori & Tren 6 Bulan *(Selesai)*
- **Fase 5 (`1.0.0`)** — Google Drive Auto-Backup, Export/Import JSON & CSV, Cloudflare Pages *(Selesai)*
- **Iterasi Lanjutan (`1.0.1` – `1.2.11`)** — Audit ledger & keamanan, CRUD lengkap, UX mobile/iOS, ikon PWA full-bleed, proteksi konflik & riwayat versi Drive, privasi aset Beranda, recurring harian + guard saldo cukup, dan halaman legal OAuth *(Selesai)*

### Definition of Done untuk Iterasi Selanjutnya
1. Sesuai ruang lingkup yang disepakati; tampilan nyaman di mobile (`>=375px`) maupun desktop.
2. Validasi input dan operasi database multi-record berjalan atomik (`db.transaction('rw', ...)`).
3. Unit/integration test terkait invariant dan edge case utama lulus (`npm test`) tanpa error baru.
4. State loading, empty, error, dan success tertangani jelas (termasuk mode offline).
5. Perubahan dicatat di [CHANGELOG.md](../CHANGELOG.md) dengan kenaikan versi SemVer sesuai konvensi.
