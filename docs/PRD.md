# Product Requirements Document (PRD) — Cataty

**Nama Produk:** Cataty by Awanbeo  
**Versi Aplikasi Saat Ini:** `1.4.3` (lihat [CHANGELOG.md](../CHANGELOG.md))  
**Versi Dokumen:** `2.2` (disinkronkan dengan kondisi aplikasi terkini `v1.4.2`)  
**Bahasa Aplikasi & Kategori:** Bahasa Indonesia (100%)  
**Mata Uang Default:** IDR (Rupiah, integer tanpa desimal)  
**Zona Waktu:** `Asia/Jakarta`  
**Target Pengguna:** Penggunaan pribadi (*single-user*, fokus mobile/PWA `375px`)  
**Domain Produksi:** `https://cataty.awanbeo.my.id` & `https://cataty.pages.dev`  
**Target Biaya Infrastruktur:** Rp0 (*Zero Cost* — Cloudflare Pages + Local IndexedDB + Google Drive pribadi)

---

## 1. Visi & Masalah yang Diselesaikan

**Cataty** adalah aplikasi pencatatan keuangan pribadi sehari-hari yang cepat dipakai satu tangan di ponsel, tetap berfungsi penuh saat tidak ada sinyal (*offline-first*), akurat secara pembukuan (*ledger-first*), dan aman datanya melalui pencadangan otomatis ke Google Drive pribadi.

Masalah utama yang diselesaikan:
1. Pencatatan sering terhambat sinyal atau aplikasi lambat — diselesaikan dengan penyimpanan lokal **IndexedDB (Dexie.js)**, font *self-hosted*, dan **PWA**.
2. Pemindahan uang ke tabungan/dana darurat keliru terbaca sebagai pengeluaran — diselesaikan dengan tipe transaksi **`transfer`** antar-akun.
3. Saldo uang siap pakai tercampur dengan tabungan/dana darurat — diselesaikan dengan pemisahan **`Saldo Tersedia`**, **`Total Aset`**, dan **`Net Worth`**.
4. Satu struk belanja berisi bermacam-macam kategori — diselesaikan dengan **Multi-item Transaction** dan pemisahan **Merchant vs Category**.
5. Uang talangan (piutang), cicilan utang, dan selisih saldo riil sulit dilacak — diselesaikan dengan modul **Utang & Pinjaman Terpadu** serta **Sesuaikan Saldo (*reconcile*)**.

---

## 2. Prinsip Produk & UX

1. **Accurate over fancy:** Akurasi ledger dan saldo lebih utama daripada efek visual berlebihan.
2. **Info di Atas, Semua Kontrol Floating di Bawah:** Header tiap halaman bersifat murni informasi (judul + subjudul). Seluruh tab switcher, slider periode/tanggal, dan tombol tambah (`FAB +`) diletakkan melayang di zona ibu jari di bagian bawah layar. Hero Card Navy dikhususkan **hanya** untuk halaman utama **`Transaksi`**.
3. **Offline-first & Instant:** Semua baca/tulis terjadi di perangkat lokal; internet hanya dibutuhkan untuk sinkronisasi cadangan ke Google Drive dan cek pembaruan PWA.
4. **Fast entry & Konsistensi Form:** Seluruh alur tambah/edit berada di dalam **Bottom Sheet** dengan *fixed bottom dock* (`Batal | Simpan` atau tab 3 kolom `Keluar | Masuk | Transfer` + `Simpan`), **`AccountPickerSheet`** bersama (Grid 3 kolom ↔ Daftar bersaldo, terurut dari akun paling sering dipakai), dan autofocus ke kolom Nominal.
5. **Ledger-first:** Saldo akun tidak boleh diedit langsung; semua perubahan berasal dari transaksi atau proses *Sesuaikan Saldo* yang tercatat.
6. **Zero-cost & Data Ownership:** Tidak ada biaya server/database bulanan; data 100% milik pengguna di perangkat dan Google Drive pribadinya.

---

## 3. Scope Fitur Terkini (`v1.4.2`)

Seluruh fitur berikut telah terimplementasi pada basis kode Cataty saat ini:

| Area | Kemampuan Aktual |
|---|---|
| **Navigasi & Splash** | 5 tab langsung (**`Transaksi | Akun | Laporan | Utang | Lainnya`**), **swipe horizontal antar tab** dengan animasi arah & guard (mengabaikan tepi iOS `<=28px`, scroll vertikal, modal terbuka, sub-view `Lainnya`, dan *drill-down*), serta **Brand Splash Screen** Navy instan (`#cataty-splash`, min `700ms`, maks `2500ms`, tap-to-skip). |
| **Transaksi (Layar Awal)** | **Hero Card Navy** (`Saldo Tersedia`, lipatan privasi ikon mata untuk `Total Aset` & `Net Worth` di `localStorage`, strip transparan `Masuk | Keluar | Selisih` hari terpilih), pengingat **Transaksi Berulang** jatuh tempo (dengan peringatan *"Saldo akun tidak cukup"*), daftar transaksi kompak 1 baris (*tap* untuk rincian + `Edit`/`Hapus`), *empty state* ilustratif, tombol dev-only `Muat Data Contoh`, serta **floating dock Slider Tanggal `< ... >` + FAB `+`**. |
| **Form Transaksi (`TransactionFormModal`)** | Bottom Sheet dengan **tab 3 kolom floating (`Keluar | Masuk | Transfer`)** di samping **`Simpan`**, **otomatis membuka `AccountPickerSheet`** (1 langkah Keluar/Masuk, 2 langkah `1/2 → 2/2` Transfer, urut `sortAccountsByUsage`), autofocus Nominal, urutan *speed-first* (`Tanggal → Akun → Nominal → Judul + chip histori → Kategori`), dropdown kategori terkelompok (`Induk → ↳ Subkategori`), validasi inline Transfer akun kembar, serta `+ Opsi Lainnya` terlipat (`Merchant`, `Multi-Item`, `Catatan`). |
| **Akun (`Accounts`)** | Header info murni + ringkasan **`Total Saldo Tersedia` & `Total Non-Tersedia`**, pengurutan otomatis **`Saldo Tersedia` di atas `Non-Tersedia` → paling sering dipakai**, **FAB `+`** untuk `Akun Baru` di Bottom Sheet, serta **modal akun setengah layar terpadu**: Info & Saldo → 3 tombol (`Sesuaikan | Edit | Arsipkan`) → Riwayat Transaksi *scrollable lazy load* (`+15`/batch, arah `Ke`/`Dari`, mendukung *tap* untuk **Edit** via `TransactionFormModal` & **Hapus** inline). |
| **Laporan (`Reports`)** | Header info murni + **floating dock 1 baris (`h-12`)** berisi Slider Periode ramping (`Des 2026`, popover `Bulan Ini | Tahun Ini | Kustom`) dan tombol teks bersih **`Bulanan` / `Ringkasan`**. `Ringkasan`: strip putih 3 kolom (`Masuk | Keluar | Selisih`), **Donut Chart SVG ringan** (*zero library*, **ketuk seluruh area grafik** untuk berganti `Pengeluaran ↔ Pemasukan`), **Bottom Sheet rincian kategori** setengah layar (*lazy load* `+15`), dan grafik tren 6 bulan interaktif. `Bulanan`: kartu **Rekap Arus Saldo Bulanan** (`Saldo Awal`, `Pemasukan`, `Pengeluaran`, `Selisih`, `Penyesuaian Saldo`, `Saldo Akhir`). *(Tab `Anggaran` dipusatkan di `Lainnya → Anggaran`.)* |
| **Utang & Pinjaman (`Debts`)** | Header info murni + ringkasan putih 2 kolom (`Utang Saya | Utang Orang ke Saya`), **tab pill 2 kolom floating (`Utang Saya | Orang Berutang`)** tepat di samping **FAB `+`**, section `Sudah Lunas (N)` terlipat, serta seluruh 4 form (**`Catat Utang Saya`**, **`Bayar Cicilan`**, **`Catat Utang Orang`**, **`Terima Bayar`**) dalam Bottom Sheet seragam dengan `AccountPickerSheet`, urutan *speed-first*, autofocus Nominal, dan *fixed bottom dock* (`Batal | Simpan`). |
| **Kategori & Subkategori** | Header info murni + tab 2 kolom floating (`Pengeluaran | Pemasukan`) di samping **FAB `+`**. **Tap baris** membuka drawer aksi **`Edit` / `Hapus`** (semua kategori bawaan non-kunci dapat diedit penuh; 3 kategori sistem terkunci — `Belum Dikategorikan`, `Lainnya`, `Biaya Keuangan` — tetap bisa ganti warna). Bottom Sheet dilengkapi **palet 15 warna visual + `Kustom`**, otomatis memilih warna unik, badge **`Pakai`**, blokir warna duplikat + tombol 1-tap **`Warna Lain`**. |
| **Merchant** | Header info murni + **FAB `+`**, Bottom Sheet tambah/edit (autofocus nama merchant, *fixed bottom dock* `Batal | Simpan`), arsip & aktifkan kembali. |
| **Anggaran (`Budgets`)** | Header info murni, **FAB `+`** (di luar `<Transition>` di `App.vue` saat dibuka dari `Lainnya → Anggaran`, atau di dock `Laporan → Anggaran`), Bottom Sheet `Atur Anggaran` dengan *fixed bottom dock* (`Batal | Simpan`), menjumlahkan subkategori ke induk, status `Aman`/`Hampir habis`/`Melebihi`, `progressbar` aksesibel. |
| **Transaksi Berulang (`Recurring`)** | Frekuensi **`Harian`**, **`Mingguan`**, **`Bulanan`**, **`Tahunan`** (aman akhir bulan/kabisat via `anchor_day`), validasi saldo cukup, badge `Jatuh Tempo` / `Saldo kurang` / `Dijeda`. Header info murni + **FAB `+`**, Bottom Sheet **seragam penuh dengan `TransactionFormModal`** (tab 3 kolom floating `Keluar | Masuk | Transfer` samping `Simpan`, auto-open `AccountPickerSheet` 1/2 langkah, autofocus Nominal, urutan *speed-first*). |
| **Backup, Sinkronisasi & Ekspor** | Smart Debounced Auto-Backup (20 detik) ke Google Drive (`cataty-backup.json`) dengan tombol tunggal **Sinkronkan Sekarang**, **OAuth 2.0 Redirect Mode** (CSRF `state` di `sessionStorage`, token hanya di memori) untuk PWA *standalone*, pill header kontekstual (hanya tampil saat butuh perhatian/sync), penjaga konflik `lastKnownRemoteMtime`, panel **Opsi Lanjutan** (Pulihkan Data Terbaru & **Riwayat Versi Google Drive**), Export/Import JSON (12 tabel), serta Export CSV aman dari *formula injection*. |
| **PWA, Update In-App & Legal** | Installable PWA (ikon full-bleed `180/192/512`, `Outfit` lokal), **`registerType: 'prompt'`** dengan banner **`Versi baru tersedia`** (`Perbarui` Coin Gold) + tombol **`Cek pembaruan`** di footer menu `Lainnya`, header `Cache-Control` anti-HTML-stale di `public/_headers`, `useModalBehavior` (`Escape`/backdrop), logo OAuth `120×120`, serta [privacy.html](../public/privacy.html) dan [terms.html](../public/terms.html). |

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
3. **`transfer` (Transfer):** Memindahkan uang antar-akun milik sendiri; mengurangi akun asal dan menambah akun tujuan dengan nominal sama. **Bukan** Pemasukan atau Pengeluaran. Setoran tabungan/dana darurat/investasi wajib memakai `transfer`.
4. **`adjustment` (Penyesuaian Saldo / Reconcile):** Koreksi selisih saldo melalui modul Sesuaikan Saldo; auditable dan tidak dihitung sebagai Pemasukan/Pengeluaran konsumsi.

### 4.2 Formula Saldo & Ringkasan
- **Saldo Akun:** `opening_balance + income_total - expense_total + transfer_in - transfer_out + adjustment_delta + dampak_kas_piutang_dan_pokok_utang`
- **Saldo Tersedia (*Available Balance*):** Total saldo seluruh akun aktif dengan `include_in_available_balance = true`.
- **Total Aset (*Total Tracked Assets*):** Total saldo seluruh akun aktif (termasuk tabungan, dana darurat, investasi).
- **Net Worth:** `Total Aset + Total Utang Orang ke Saya - Total Utang Saya`.
- **Selisih / Net Cash Flow (Periode):** `Total Masuk - Total Keluar`.
- **Saldo Akhir Bulanan:** `Saldo Awal + Pemasukan - Pengeluaran + Penyesuaian Saldo` (dihitung kronologis per bulan oleh `computeMonthlyBalanceStatement()`).

### 4.3 Aturan Invariant yang Wajib Selalu Benar
1. Semua nominal transaksi & item disimpan sebagai **integer positif (> 0)** dalam Rupiah (kecuali `adjustment_delta` yang dapat positif/negatif, dan saldo awal/sesuaikan saldo yang boleh `0`).
2. `income`, `expense`, dan `adjustment` hanya menunjuk tepat ke 1 `account_id`.
3. `transfer` wajib memiliki `from_account_id !== to_account_id`.
4. `sum(transaction_items.amount) === transactions.total_amount` untuk seluruh transaksi `income`/`expense`.
5. Kategori pada item harus bertipe sama (`income` atau `expense`) dengan transaksi induknya.
6. `Belum Dikategorikan` dan `Lainnya` adalah kategori sistem yang terpisah dan tidak boleh digabung; `Biaya Keuangan` bawaan juga dikunci dari perubahan nama/arsip.
7. Saldo akun tidak boleh berubah hanya karena mengedit nama Merchant atau Category.
8. Menghapus/mengedit transaksi memperbarui saldo dan ringkasan secara atomik di dalam satu transaksi IndexedDB (`db.transaction('rw', ...)`).
9. Operasi piutang dan pokok utang mengubah kas serta saldo piutang/utang tanpa mengubah total Pemasukan/Pengeluaran laporan (hanya bunga/biaya utang yang masuk `expense` kategori `Biaya Keuangan`).
10. Konfirmasi transaksi berulang bertipe `expense` atau `transfer` wajib diblokir jika saldo akun sumber tidak mencukupi.

### 4.4 Aturan Auto-Fill Berbasis Histori
1. Cari kesamaan `title` setelah normalisasi sederhana (`trim` spasi + `lowercase`).
2. Prioritaskan transaksi terbaru dengan judul tersebut; tampilkan hingga 6 *quick chips* proaktif di bawah input judul.
3. Sarankan `type`, `account`, `merchant`, dan `category`/item terakhir yang digunakan.
4. Untuk transaksi multi-item, tawarkan rincian item terakhir sebagai template yang dapat diedit pengguna.
5. Jika akun/kategori/merchant pada histori sudah diarsipkan, tangani secara aman agar tidak merusak form.
6. Sistem **tidak boleh** melakukan *auto-save* atau *auto-submit*.

### 4.5 Panduan Kasus Tepi Klasifikasi
- **Kafe / kopi:** gunakan `Makan & Minum` bila konsumsi harian biasa, atau `Hiburan & Rekreasi` bila konteks utamanya rekreasi/nongkrong (atau gunakan subkategori).
- **Biaya admin transfer / bunga utang / biaya transaksi investasi:** catat sebagai `expense` kategori `Biaya Keuangan`.
- **Tabungan / dana darurat / beli investasi:** catat sebagai `transfer` antar-akun, bukan `expense`.
- **Penarikan tabungan / pinjaman diterima / salah transfer kembali:** **bukan** `income`.
- **Uang talangan ke teman:** catat lewat tab *Orang Berutang* (Piutang), bukan `expense`/`income` biasa.
- **`Belum Dikategorikan` vs `Lainnya`:** `Belum Dikategorikan` = belum sempat diklasifikasi; `Lainnya` = diketahui tidak cocok kategori lain.

---

## 5. Daftar Kategori Bawaan (Bahasa Indonesia)

Sesuai seeder aktual di [src/db/seedData.js](../src/db/seedData.js):

- **Pengeluaran (`expense` — 18 kategori):** `Tempat Tinggal`, `Makan & Minum`, `Kebutuhan Rumah`, `Transportasi`, `Komunikasi & Internet`, `Kesehatan`, `Perawatan Diri`, `Pribadi`, `Pendidikan`, `Pekerjaan & Bisnis`, `Hiburan & Rekreasi`, `Keluarga`, `Sosial & Berbagi`, `Pasangan`, `Hewan Peliharaan`, `Biaya Keuangan` *(nama terkunci sistem)*, `Belum Dikategorikan` *(system_key: `uncategorized`)*, `Lainnya` *(system_key: `other`)*.
- **Pemasukan (`income` — 9 kategori):** `Dukungan Keluarga`, `Gaji`, `Freelance`, `Usaha & Bisnis`, `Hadiah & THR`, `Refund & Penggantian`, `Hasil Investasi`, `Pemasukan Lainnya`, `Belum Dikategorikan` *(system_key: `uncategorized`)*.

> Seluruh kategori bawaan selain 3 kategori terkunci (`Belum Dikategorikan`, `Lainnya`, `Biaya Keuangan`) dapat diubah nama, induk, dan warnanya lewat tap baris → `Edit`. 3 kategori terkunci tetap dapat diubah warnanya.

---

## 6. Acceptance Criteria & Skenario Uji

Seluruh acceptance criteria **AC-01 s/d AC-12** diverifikasi otomatis melalui **`npm test`** (`5` file, **`71` test** di Vitest + `fake-indexeddb` + `@vue/test-utils`), mencakup:
- **Ledger Invariants:** Income, Expense (Single & Multi-item), Transfer, Saldo Tersedia, `computeMonthlyBalanceStatement()`, `sortAccountsByUsage()`, validasi nominal/kategori/reconcile/utang/piutang.
- **Database & Backup:** Integritas Dexie `CatatyDB`, Export/Import 12 tabel dengan validasi ketat, CSV anti *formula injection*, OAuth Popup & Redirect Mode (CSRF `state`), conflict guard, dan revisi Google Drive.
- **UI & UX Flows:** `TransactionFormModal`, `AccountsView` (sorting + lazy load + inline edit/delete), `ReportsView` (Donut SVG tap-toggle, floating slider, Bottom Sheet kategori, Rekap Bulanan, Anggaran), `CategoriesView` (palet warna unik + tap-to-expand Edit), `RecurringView` (tab 3 kolom floating + `daily` + saldo kurang + sinkronisasi subkategori), `BudgetsView` (FAB luar `<Transition>`), `BackupSettingsView`, dan *tab swipe* horizontal.

---

## 7. Status Rilis & Roadmap Singkat

- **Fase 0–5 (`0.1.0` – `1.0.0`)** — Fondasi, Ledger Engine, Transaksi, Reconcile, Utang/Piutang, Anggaran, Recurring, Laporan, Google Drive Backup *(Selesai)*
- **`v1.0.1` – `v1.2.11`** — Audit ledger & keamanan, CRUD lengkap, UX mobile/iOS, proteksi konflik & revisi Drive, halaman legal OAuth *(Selesai)*
- **`v1.3.0` – `v1.3.10`** — Brand Kit `Cataty by Awanbeo`, font `Outfit` lokal, redesign `Transaksi` & `TransactionFormModal`, OAuth Redirect Mode PWA, `AccountsView` terpadu + lazy load + inline edit/delete, update PWA *in-app* anti-CSS-stale, Navy Splash Screen instan, dan *tab swipe* horizontal *(Selesai)*
- **`v1.4.0` – `v1.4.2`** — Donut SVG + Rekap Arus Saldo Bulanan (`Laporan`), `AccountPickerSheet` bersama + penyeragaman penuh `Utang` & seluruh menu **`Lainnya`** (palet 15 warna kategori anti-duplikat, tap-to-expand Edit kategori, FAB `Anggaran` luar `<Transition>`, mekanisme tambah `Recurring` seragam dengan `TransactionFormModal`) *(Selesai)*
- **Backlog Berikutnya:** `Reset / Hapus Semua Data` (di `Lainnya → Pencadangan`), riset pengingat lokal, dan opsi tema warna.
