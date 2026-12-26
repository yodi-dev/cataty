# Changelog

Semua perubahan penting pada proyek **Cataty** dicatat di file ini mengikuti standar [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/).

## Konvensi Versioning
- **MAJOR (`X.0.0`):** Perubahan arsitektur besar atau perubahan skema database yang tidak kompatibel mundur.
- **MINOR (`0.X.0`):** Penambahan fitur baru per fase (Ledger, Multi-item, Reconcile, Piutang/Utang, Budget, Google Drive Backup).
- **PATCH (`0.0.X`):** Perbaikan bug, penyempurnaan UI/UX, atau pembaruan dokumentasi.

---

## [1.6.0] - 2026-12-26

### Added
- **Keypad Rupiah Kustom Seragam (`00`, `0`, `000` & Kalkulator `+ − × ÷ =`):**
  - Menambahkan [keypadMath.js](file:///d:/web/cataty/src/utils/keypadMath.js), [useNumericKeypad.js](file:///d:/web/cataty/src/composables/useNumericKeypad.js), dan [NumericKeypadSheet.vue](file:///d:/web/cataty/src/components/NumericKeypadSheet.vue) yang terintegrasi otomatis ke seluruh [CurrencyInput.vue](file:///d:/web/cataty/src/components/CurrencyInput.vue) (`Transaksi`, `Transfer`, `Berulang`, `Sesuaikan Saldo`, `Utang`, `Anggaran`, `Akun`).
  - Memakai `inputmode="none"` agar keyboard bawaan mobile tidak muncul dobel, tetap mendukung keyboard fisik desktop, dan dilengkapi `restoreFocus: false` di [useModalBehavior.js](file:///d:/web/cataty/src/composables/useModalBehavior.js) agar tombol `✓`, `Tutup`, dan `Escape` menutup keypad dengan mulus.
- **Halaman `Lainnya → Panduan` (`GuideView.vue`):**
  - Menambahkan [GuideView.vue](file:///d:/web/cataty/src/components/GuideView.vue) berisi 6 topik akordeon (*Mulai Pertama Kali*, *Pasang di Layar HP iPhone & Android*, *Beda Saldo Tersedia / Total Aset / Net Worth*, *Transaksi & Keypad 000*, *Utang/Anggaran/Berulang/Laporan*, *Google Drive & Pindah HP Baru*) lengkap dengan tombol pintas `Buka Akun` & `Buka Pencadangan`.
- **Pengenalan Awal 4 Slide (`OnboardingModal.vue`):**
  - Menambahkan [OnboardingModal.vue](file:///d:/web/cataty/src/components/OnboardingModal.vue) yang tampil otomatis 1× untuk pengguna baru tanpa transaksi (`cataty_onboarded`), mendukung swipe horizontal, tombol `Lewati` / `Atur Akun Dulu` / `Mulai Catat`, serta tombol **`Lihat Pengenalan Awal Lagi`** di halaman `Panduan`.

### Changed
- **Chip Cepat Transaksi (`getQuickChipSuggestions`):**
  - Chip cepat di [TransactionFormModal.vue](file:///d:/web/cataty/src/components/TransactionFormModal.vue) kini diurutkan berdasarkan frekuensi pemakaian (tie-breaker terbaru), tersaring *live* saat mengetik judul tanpa dropdown terpisah, tidak menimpa Akun/Nominal yang sudah diisi (hanya mengisi bila masih kosong), serta menyeragamkan warna tema pada `<script>` `TransactionFormModal.vue`, `RecurringView.vue`, dan `AccountsView.vue`.
- **Kelola Kategori Bebas & Visual Subkategori (`CategoriesView.vue` & `useCatatyDB.js`):**
  - Hanya kategori **`Belum Dikategorikan`** yang dikunci sistem (seluruh kategori bawaan lain kini bebas diedit, diarsipkan, dan dihapus permanen bila kosong, dengan fallback bunga utang aman), serta menghapus tag `"Kategori bawaan"`.
  - Memperjelas visual anak kategori bertingkat (`pl-9`, garis cabang L, dot lebih mungil, badge `N sub` pada induk), dan menambahkan **Bottom Sheet Hapus/Arsip Kategori** yang menampilkan transaksi pemakai kategori beserta tombol `Ubah` dan `Arsipkan Saja`.

## [1.5.1] - 2026-12-23

### Changed
- **Optimasi Performa & Responsivitas Ponsel (iPhone 8 / iOS 16):**
  - Menghapus splash screen buatan `#cataty-splash` di [index.html](file:///d:/web/cataty/index.html) beserta timer jeda `700ms` / fade `340ms` / safety `2500ms` di [App.vue](file:///d:/web/cataty/src/App.vue) (`dist/index.html` turun dari `9.06 kB` → **`3.91 kB`**, *launch screen* bawaan iOS tetap aktif).
  - Mempercepat durasi transisi di [src/style.css](file:///d:/web/cataty/src/style.css): `page-fade` & `dock-fade` (`110ms` / `60ms`), `tab-slide-left/right` (`115ms` / `60ms`), `sheet-modal` (`160ms` / `100ms`), `toast-pop` (`150ms` / `100ms`), dan `collapse-fade` (`120ms` / `70ms`).
  - Menghapus seluruh 37 pemakaian `backdrop-blur-md`/`backdrop-blur-xs` di `App.vue` + 12 komponen agar GPU WebKit ringan saat scroll/swipe/buka modal, serta menaikkan opasitas `--color-header-bg` (`0.97`) dan `--color-dock-bg` (`0.98`) di ke-6 tema.

### Fixed
- **Audit Tampilan & Kontras WCAG AA 6 Tema (`114/114` pasangan lulus ≥ 4.5:1):**
  - Menambahkan token `--color-toast-bg` (toast info tidak lagi putih-di-atas-putih di mode `Malam`), `--color-income-solid`, dan `--color-expense-solid` (tab aktif hijau/merah & tombol konfirmasi `Hapus` tajam di mode `Malam`).
  - Memperbaiki ikon mata & nominal `Masuk`/`Keluar`/`Selisih` negatif di Hero Card mode `Malam` (`text-white/85`, `--hero-income`, `--hero-expense`).
  - Memigrasikan `text-primary` → `text-link` di 13 komponen agar teks/ikon di atas kartu gelap mode `Malam` memakai `#60B2FF` (kontras AAA/AA).
  - Membersihkan seluruh sisa class warna *legacy* (`sky-*`/`slate-*`/`emerald-*`/`rose-*`/`amber-*` → **`0`** tersisa) di `App.vue`, `CurrencyInput.vue`, `ReconcileModal.vue`, dan `TransactionHistoryView.vue`.
  - Menambahkan `ring-offset-surface` pada swatch aktif `CategoriesView.vue`, `border-link` pada kartu tema aktif `DisplaySettingsView.vue`, chevron `<select>` terang di mode `Malam`, menggelapkan `--color-text-subtle` tema `Grafit` ke `#5f6773` (≥ 4.5:1), dan menyeragamkan FAB `ReceivablesView.vue` ke `w-12 h-12` (`48px`).

## [1.5.0] - 2026-12-23

### Added
- **6 Tema Warna (`Samudra`, `Sakura`, `Rimba`, `Lavender`, `Grafit`, `Malam` / Dark Mode):**
  - Menambahkan [src/utils/theme.js](file:///d:/web/cataty/src/utils/theme.js) (`THEMES`, `THEME_COLOR_MAP`, `currentTheme`, `getSavedTheme`, `applyTheme`, `getThemeOption`) yang menyimpan pilihan ke `localStorage` (`cataty_theme`), memperbarui atribut `<html data-theme="...">`, serta menyinkronkan `<meta name="theme-color">`.
  - Menambahkan [public/theme-init.js](file:///d:/web/cataty/public/theme-init.js) (dimuat sinkron di [index.html](file:///d:/web/cataty/index.html)) agar tema langsung aktif sebelum render pertama tanpa FOUC dan tetap patuh CSP `script-src 'self'`.
  - Menambahkan grid pemilih **2×3 Tema Warna** dengan pratinjau *dual-tone* di dalam **`Lainnya → Preferensi Tampilan`** ([DisplaySettingsView.vue](file:///d:/web/cataty/src/components/DisplaySettingsView.vue)) beserta unit test di [src/__tests__/theme.test.js](file:///d:/web/cataty/src/__tests__/theme.test.js) (5 test).
- **Preferensi Tampilan (`Format Ringkas k/jt/M` & `Sembunyikan "Rp"`):**
  - Menambahkan halaman **`Lainnya → Preferensi Tampilan`** ([DisplaySettingsView.vue](file:///d:/web/cataty/src/components/DisplaySettingsView.vue)) dengan sakelar reaktif `Format Ringkas (k / jt / M)` dan `Sembunyikan "Rp"` (tersimpan lokal di `localStorage`) serta pratinjau langsung. *(Di-commit pada `a0e3097`.)*
  - Seluruh nominal tampilan dan Hero `Saldo Tersedia` mengikuti kedua preferensi secara instan, sementara input (`CurrencyInput.vue`), total transaksi/reconcile (`noCompact`), pesan error saldo kurang (`noCompact`, `showRp`), dan ekspor CSV/JSON tetap menampilkan nominal penuh.

### Changed
- **Migrasi Token Warna Semantik (15 Komponen Vue + `src/style.css`):**
  - Mendefinisikan 6 blok `[data-theme="..."]` dan `@theme inline` semantic tokens (`bg-surface`, `bg-canvas`, `bg-soft`, `bg-dock`, `bg-header`, `bg-scrim`, `text-ink`, `text-muted`, `text-subtle`, `border-line`, `divide-soft`, `bg-primary`, `bg-info-soft`, dll.) di [src/style.css](file:///d:/web/cataty/src/style.css), lengkap dengan penyesuaian kontras gelap mode `Malam` dan invert ikon *date picker*.
  - Memigrasikan seluruh warna *hardcoded* di template `App.vue` dan 14 komponen di `src/components/` ke token semantik agar semua kartu, floating dock, modal, input, dan scrim berubah selaras di ke-6 tema.

## [1.4.10] - 2026-12-23

### Fixed
- **Error Safari `"Response served by service worker has redirections"`:**
  - Memetakan precache `index.html` → **`/`** melalui `manifestTransforms` dan mengatur `navigateFallback: '/'` serta `ignoreURLParametersMatching: [/^_r$/]` di [vite.config.js](file:///d:/web/cataty/vite.config.js) sehingga Workbox menyimpan respons `200 OK` non-redirected dari Cloudflare Pages (bukan `308` dari `/index.html`).
  - Mengecualikan `privacy.html` dan `terms.html` dari precache (mengurangi precache menjadi `14 entries / 644.05 KiB`).
  - Menambahkan header `Cache-Control: no-cache, no-store, must-revalidate` untuk path **`/`** di [public/_headers](file:///d:/web/cataty/public/_headers).

## [1.4.9] - 2026-12-23

### Fixed
- **Floating Dock Tidak Lagi Muncul dari Atas (`FloatingDockPortal.vue`):**
  - Menambahkan [FloatingDockPortal.vue](file:///d:/web/cataty/src/components/FloatingDockPortal.vue) (`<Teleport to="#cataty-dock-portal">`) di luar `<main>`/`<Transition>` [App.vue](file:///d:/web/cataty/src/App.vue) sehingga seluruh **8 floating dock & FAB** (`Transaksi`, `Akun`, `Laporan`, `Utang`, `Kategori`, `Merchant`, `Anggaran`, `Transaksi Berulang`) tidak lagi terpengaruh `transform` *containing block* selama transisi halaman.
  - Menyeragamkan animasi seluruh dock dengan `dock-fade` (muncul lembut dari bawah, `opacity` + `translateY(10px) → 0`) serta menaikkan `DebtsView` ke **`z-[35]`**.
- **Penguatan Aktivasi Update PWA In-App (`usePwaUpdate.js`):**
  - Menambahkan listener `waiting.statechange` (`activated`), memperpanjang fallback pengaman menjadi `4000ms` (menghindari reload prematur di iPhone 8 sebelum SW baru selesai aktif), dan mereset `isApplyingUpdate` bila terjadi error.

## [1.4.8] - 2026-12-23

### Changed
- **Penyeragaman Animasi & Layer Floating Dock (`App.vue`):**
  - Membungkus dock **`Transaksi`** (`key="dock-transaksi"`) dan FAB **`Lainnya → Anggaran`** (`key="dock-budgets"`) dalam `<Transition :name="pageTransitionName" mode="out-in">` agar animasi perpindahan tab/sub-menu seragam dengan seluruh tab lainnya (`Akun`, `Laporan`, `Utang`, `Kategori`, `Merchant`, `Transaksi Berulang`).
  - Menaikkan `z-index` dock **`Transaksi`** dari `z-30` menjadi **`z-[35]`** agar konsisten di seluruh aplikasi.

## [1.4.7] - 2026-12-23

### Added
- **iOS Launch Screen (`apple-touch-startup-image`) Navy Instan:**
  - Menambahkan aset launch screen Navy (`#0A4D7A`, dirender presisi dengan font **`Outfit Variable`** asli & logo buku `Rp` di tengah) untuk iPhone 8/SE (`750×1334`), iPhone 12/13/14 (`1170×2532`), dan iPhone 14 Pro/15/16 (`1179×2556`) di [index.html](file:///d:/web/cataty/index.html) untuk menghilangkan layar putih bawaan iOS sebelum `#cataty-splash` dimuat.

### Changed
- **Eliminasi Kilatan Terang saat Startup PWA:**
  - Mengubah `manifest.background_color` di [vite.config.js](file:///d:/web/cataty/vite.config.js) dari `#F2F7FB` menjadi **`#0A4D7A`** dan menambahkan `**/splash-*.png` ke `workbox.globIgnores` agar ukuran precache offline tetap ramping (`656.69 KiB`).
  - Menghapus animasi `opacity: 0` awal pada `.cataty-splash-content` di [index.html](file:///d:/web/cataty/index.html) agar transisi dari launch screen iOS ke `#cataty-splash` langsung mulus.

## [1.4.6] - 2026-12-23

### Changed
- **One-Tap Sync dari Pill *Top Bar* (`App.vue`):**
  - Mengetuk pill status **`Pending Sync` / `Perlu Sinkron`** di *top bar* (saat sudah pernah terhubung Drive, online, dan tanpa konflik) kini langsung menjalankan `drive.syncNow()` dari halaman mana pun dengan ikon `RefreshCw` berputar — tanpa perlu pindah ke halaman Pencadangan dulu.
  - Tetap mengarahkan otomatis ke **`Lainnya → Pencadangan`** bila belum terhubung Drive atau bila terdeteksi konflik, serta menampilkan toast informasi saat sedang offline.

## [1.4.5] - 2026-12-23

### Changed
- **Auto-Sync Setelah OAuth Redirect PWA (`useGoogleDrive.js`):**
  - Menyimpan penanda `postAuthAction: 'sync'` bersama `state` CSRF di `sessionStorage` saat redirect OAuth dipicu dari tombol **`Sinkronkan Sekarang`**.
  - Setelah kembali dari login Google di PWA *standalone*, `handleOAuthRedirectCallback()` langsung menjalankan alur anti-clobber (ekspor snapshot → cek konflik → upload otomatis ke Google Drive) tanpa perlu menekan tombol **`Sinkronkan Sekarang`** untuk kedua kalinya. Jika terdeteksi konflik, upload tetap ditahan dan pengguna diminta memilih **`Pulihkan / Timpa`**.
  - Memperbarui toast callback di [App.vue](file:///d:/web/cataty/src/App.vue) untuk status `'backed_up'` dan `'conflict'`, serta menambah unit test di [googleDrive.test.js](file:///d:/web/cataty/src/__tests__/googleDrive.test.js).

## [1.4.4] - 2026-12-23

### Changed
- **Penyeragaman `AccountPickerSheet` Tanpa Pre-Selected:**
  - Pada seluruh form baru dengan lebih dari 1 akun aktif ([TransactionFormModal.vue](file:///d:/web/cataty/src/components/TransactionFormModal.vue), [RecurringView.vue](file:///d:/web/cataty/src/components/RecurringView.vue), [DebtsView.vue](file:///d:/web/cataty/src/components/DebtsView.vue), dan [ReceivablesView.vue](file:///d:/web/cataty/src/components/ReceivablesView.vue)), tidak ada akun maupun opsi kosong (`Tidak masuk kas`) yang langsung ter-highlight sebelum dipilih pengguna.
  - Tombol simpan otomatis dinonaktifkan sampai akun wajib dipilih; mode 1 akun tetap otomatis terpilih dan mode Edit tetap menampilkan akun tersimpan.
  - Pada langkah **`2/2` Transfer**, kartu berlabel **`Asal`** di [AccountPickerSheet.vue](file:///d:/web/cataty/src/components/AccountPickerSheet.vue) kini benar-benar dinonaktifkan (`disabled`) baik pada tampilan Grid maupun Daftar.

## [1.4.3] - 2026-12-23

### Fixed
- **Sesuaikan Saldo `Rp0` & Catatan (`AccountsView.vue`):** Menambahkan `allow-zero` dan menghapus `required` pada input `#inline-reconcile-actual` agar pengguna dapat menyesuaikan saldo akun menjadi **`0` (`Rp0`)**, mengubah payload `note` → **`reason`** agar catatan penyesuaian benar-benar tersimpan ke `reconciliations`, dan menambahkan guard `reconcileDelta === 0`. *(Di-commit pada `edca5cd`.)*

### Changed
- **Penyederhanaan Floating Dock `Laporan` (1 Baris):** Menghapus tab **`Anggaran`** duplikat dari [ReportsView.vue](file:///d:/web/cataty/src/components/ReportsView.vue) (tetap terpusat di **`Lainnya → Anggaran`**), sehingga dock bawah `Laporan` cukup **1 baris**: Slider Periode ramping (**`Des 2026`**) sejajar dengan tombol teks bersih **`Bulanan` / `Ringkasan`** (tanpa ikon).
- **Penyeragaman Tinggi Floating Dock & FAB (`h-12` / `48px`):** Menyeragamkan seluruh slider, floating dock, dan FAB `+` di `Transaksi`, `Akun`, `Laporan`, `Utang`, `Kategori`, `Merchant`, `Anggaran`, dan `Transaksi Berulang` ke tinggi **`48px` (`h-12` / `w-12 h-12`)** agar proporsional, ramping, dan konsisten di seluruh aplikasi (sekaligus menyelaraskan warna pill slider `Transaksi` ke token `#D5E2EE` & `#0A4D7A`).

## [1.4.2] - 2026-12-23

### Changed
- **Penyeragaman UX & Brand Kit Seluruh Menu `Lainnya`:**
  - **`CategoriesView.vue`:** Header murni info, **tab pill 2 kolom floating (`Pengeluaran | Pemasukan`)** dengan warna semantik (`#C41E3A` / `#0B7A4B`) tepat di samping **FAB `+`**, interaksi **tap baris untuk membuka drawer aksi `Edit`/`Hapus`** (seragam dengan `TransactionHistoryView`, termasuk mendukung edit kategori bawaan non-sistem-terkunci serta edit warna pada kategori sistem), form tambah/edit di **Bottom Sheet** dengan *fixed bottom dock* (`Batal | Simpan`), serta **palet 15 warna visual + tombol `Kustom`** yang otomatis memilih warna unik, menandai warna **`Pakai`** milik kategori lain, dan mencegah simpan warna duplikat (dengan 1-tap **`Warna Lain`**).
  - **`MerchantsView.vue`:** Header murni info, **FAB `+`** floating di kanan bawah (`z-[35]`), form tambah/edit dipindah ke **Bottom Sheet** dengan autofocus nama merchant dan *fixed bottom dock* (`Batal | Simpan`), plus token Brand Kit.
  - **`BudgetsView.vue` & `App.vue`:** Memindahkan **FAB `+`** untuk `Lainnya → Anggaran` ke luar `<Transition>` di `App.vue` (`z-[35]`, via template ref `budgetsViewRef`) agar selalu tampil stabil di iOS Safari, serta menyeragamkan *fixed bottom dock* (`Batal | Simpan`) pada Bottom Sheet **`Atur Anggaran`**.
  - **`RecurringView.vue`:** Header murni info, **FAB `+`** floating di kanan bawah (`z-[35]`), dan mekanisme tambah jadwal **disamakan penuh dengan `TransactionFormModal`**: tab 3 kolom **`Keluar | Masuk | Transfer`** di *floating bottom dock* samping **`Simpan`**, **otomatis membuka `AccountPickerSheet`** (1 langkah Keluar/Masuk, 2 langkah `1/2 → 2/2` Transfer, urut **`sortAccountsByUsage()`**), urutan *speed-first* (**`Akun → Nominal → Judul → Kategori → Frekuensi & Jatuh Tempo`**), tombol tukar akun Transfer, autofocus ke Nominal, validasi inline akun kembar, transisi `sheet-modal` pada dialog hapus, dan token Brand Kit.
  - **`BackupSettingsView.vue` & Menu `Lainnya` (`App.vue`):** Penyeragaman seluruh warna kartu, tombol, border, dan modal ke token Brand Kit `Cataty by Awanbeo` (`card-elevated`, `#0B2545`, `#4B647D`, `#0A4D7A`, `#E6F0F8`, `#D5E2EE`, `#F5B82E`) serta meneruskan prop `transactions` ke `RecurringView`.

## [1.4.1] - 2026-12-23

### Added
- **Komponen Bersama `AccountPickerSheet.vue`:** Mengekstrak Bottom Sheet pemilih akun (**Grid 3 kolom** default + toggle **Grid ↔ Daftar bersaldo**) ke [AccountPickerSheet.vue](file:///d:/web/cataty/src/components/AccountPickerSheet.vue) dengan dukungan opsi kosong (`Tidak masuk kas`).

### Changed
- **Penyeragaman UX Tab `Utang` (`Utang Saya` & `Orang Berutang`):**
  - Menerapkan prinsip **info di atas, semua kontrol floating di bawah** pada [DebtsView.vue](file:///d:/web/cataty/src/components/DebtsView.vue) dan [ReceivablesView.vue](file:///d:/web/cataty/src/components/ReceivablesView.vue): header murni info, ringkasan putih 2 kolom sejajar (`Utang Saya | Utang Orang ke Saya`), **tab pill 2 kolom floating** dengan **FAB `+`** tepat di samping kanan (otomatis membuka Bottom Sheet sesuai tab aktif).
  - Menyeragamkan seluruh 4 modal form (**`Catat Utang Saya`**, **`Bayar Cicilan`**, **`Catat Utang Orang`**, **`Terima Bayar`**) dengan urutan *speed-first* (**Akun → Nominal → Nama/Keterangan → Jatuh Tempo**), **`AccountPickerSheet`** terurut `sortAccountsByUsage()`, **autofocus ke Nominal**, header sheet seragam, transisi `sheet-modal` pada dialog hapus, dan **floating bottom dock (`Batal | Simpan`)**.
- **Polish `TransactionFormModal.vue`:**
  - Menggunakan `AccountPickerSheet` bersama, mengelompokkan dropdown **Kategori** menjadi **`Induk → ↳ Subkategori`**, menampilkan saldo tipis pada kotak akun terpilih, dan menambahkan validasi inline instan bila akun asal & tujuan **Transfer** sama (menonaktifkan tombol `Simpan`).

## [1.4.0] - 2026-12-22

### Added
- **Donut Chart SVG Ringan & Rekap Arus Saldo Bulanan (`Laporan`):**
  - Menambahkan `computeMonthlyBalanceStatement()` di [ledgerEngine.js](file:///d:/web/cataty/src/utils/ledgerEngine.js) untuk menghitung **`Saldo Awal`**, **`Pemasukan`**, **`Pengeluaran`**, **`Selisih`**, **`Penyesuaian Saldo`** (reconcile/transfer ke akun arsip), dan **`Saldo Akhir`** secara kronologis akurat.
  - Merombak [ReportsView.vue](file:///d:/web/cataty/src/components/ReportsView.vue) dengan prinsip **info di atas, semua kontrol floating di bawah**: 3 tab floating (**`Ringkasan | Bulanan | Anggaran`**), **Slider Periode `< Des 2026 >` lebar penuh** di atas tab (plus popover `Bulan Ini`, `Tahun Ini`, `Kustom`), **Donut Chart SVG murni** (zero library, **tap tengah donut** *atau* pill **`Keluar | Masuk`** tepat di bawah donut untuk mengganti tipe!), serta **Bottom Sheet Rincian Kategori** setengah layar (scrollable & lazy load `+15`).
  - Memindahkan tombol tambah di [BudgetsView.vue](file:///d:/web/cataty/src/components/BudgetsView.vue) menjadi **FAB `+`** floating di samping 3 tab `Laporan` (atau pojok kanan bawah saat dibuka dari `Lainnya`) dengan form **`Atur Anggaran`** di dalam Bottom Sheet.
  - Menyeragamkan bahasa (`Kustom`, `Rincian Pengeluaran/Pemasukan`, `Anggaran`) dan tampilan `card-elevated` sesuai Brand Kit `Cataty by Awanbeo`.
  - Menambahkan unit test `computeMonthlyBalanceStatement` di [ledgerEngine.test.js](file:///d:/web/cataty/src/__tests__/ledgerEngine.test.js) dan `ReportsView` di [app.test.js](file:///d:/web/cataty/src/__tests__/app.test.js).

## [1.3.10] - 2026-12-22

### Fixed
- **CSS Hilang Setelah Update In-App di PWA Lama (iOS Safari):**
  - Menambahkan header `Cache-Control` eksplisit di [public/_headers](file:///d:/web/cataty/public/_headers) (`no-cache, no-store, must-revalidate` untuk `/index.html` dan `/sw.js`, serta `immutable` 1 tahun untuk `/assets/*`).
  - Memperbarui `applyUpdate()` di [usePwaUpdate.js](file:///d:/web/cataty/src/composables/usePwaUpdate.js) agar menunggu `controllerchange` lalu memuat ulang dengan cache-busting query (`?_r=...`) yang langsung dibersihkan otomatis saat boot — mencegah iOS WebKit menyajikan `index.html` lama yang mereferensikan hash CSS lama setelah cache lama dibersihkan Service Worker.

## [1.3.9] - 2026-12-22

### Added
- **Navigasi Swipe Horizontal Antar 5 Tab Utama:**
  - Menambahkan composable [useTabSwipe.js](file:///d:/web/cataty/src/composables/useTabSwipe.js) (tanpa library tambahan) untuk berpindah `Transaksi ↔ Akun ↔ Laporan ↔ Utang ↔ Lainnya` dengan animasi geser sesuai arah (`tab-slide-left` / `tab-slide-right`) di [src/style.css](file:///d:/web/cataty/src/style.css) dan [App.vue](file:///d:/web/cataty/src/App.vue).
  - Dilengkapi guard ketat: mengabaikan tepi layar iOS (`<= 28px`), batas jarak `72px` & rasio horizontal `1.8×`, batas durasi `550ms`, serta otomatis nonaktif saat modal/dialog terbuka, di sub-menu `Lainnya`, saat *drill-down* aktif, atau di atas input/area scroll horizontal.
  - Menambahkan unit test gesture swipe & guard di [app.test.js](file:///d:/web/cataty/src/__tests__/app.test.js).

## [1.3.8] - 2026-12-22

### Added
- **Brand Splash Screen Instan (`Cataty by Awanbeo`):**
  - Menambahkan *splash screen* layar penuh Navy (`#0A4D7A`) dengan logo buku ledger isometrik `Rp` vektor murni (inline di [index.html](file:///d:/web/cataty/index.html) agar tampil instan tanpa kilatan putih sebelum JS selesai dimuat, 100% offline-first & sesuai [docs/brand/brand-mockup.jpeg](file:///d:/web/cataty/docs/brand/brand-mockup.jpeg)).
  - Tampil singkat (`~700ms` minimal atau hingga inisialisasi IndexedDB selesai, maksimal pengaman `2500ms`), mendukung **tap untuk melewati**, animasi *fade-out* lembut, dan `prefers-reduced-motion` di [App.vue](file:///d:/web/cataty/src/App.vue).
- **Edit & Hapus Transaksi Langsung dari Riwayat Akun:** Menambahkan interaksi tap baris transaksi di dalam modal [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue) untuk membuka aksi **Edit** (memakai `TransactionFormModal` bersama) dan **Hapus** (konfirmasi inline), sehingga transaksi dapat diperbaiki atau dibersihkan langsung tanpa keluar dari tab `Akun`.

## [1.3.7] - 2026-12-22

### Added
- **Pembaruan PWA In-App Tanpa Tutup Aplikasi:**
  - Mengubah `registerType` di [vite.config.js](file:///d:/web/cataty/vite.config.js) menjadi `'prompt'` dan menambahkan composable [usePwaUpdate.js](file:///d:/web/cataty/src/composables/usePwaUpdate.js) yang otomatis memeriksa pembaruan saat aplikasi kembali aktif (`visibilitychange`).
  - Menambahkan banner **`Versi baru tersedia`** dengan tombol **`Perbarui`** (aksen **Coin Gold `#F5B82E`** dengan teks `#0B2545`) serta tombol **`Cek pembaruan`** di footer menu `Lainnya` di [App.vue](file:///d:/web/cataty/src/App.vue).

### Changed
- **Konsistensi FAB `+` di Halaman `Akun`:** Memindahkan tombol tambah akun dari header atas ke **FAB `+` kanan bawah** (identik dengan tab `Transaksi`) dan menampilkan form **`Akun Baru`** di dalam Bottom Sheet di [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue).

## [1.3.6] - 2026-12-22

### Changed
- **UX Halaman & Modal `Akun` Terpadu:**
  - Menambahkan helper `sortAccountsByUsage()` di [ledgerEngine.js](file:///d:/web/cataty/src/utils/ledgerEngine.js) sehingga baik daftar [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue) maupun picker akun di [TransactionFormModal.vue](file:///d:/web/cataty/src/components/TransactionFormModal.vue) selalu mengurutkan **`Saldo Tersedia`** di atas **`Non-Tersedia`**, dan di dalam tiap grup urut dari **paling sering dipakai**.
  - Mengubah bottom sheet akun di [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue) menjadi modal setengah layar terpadu: zona atas (**Info & Saldo**), zona tengah (3 tombol sejajar **`Sesuaikan | Edit | Arsipkan`**), dan zona bawah (**Riwayat Transaksi** scrollable dengan **lazy load** 15 item awal + muat otomatis saat scroll serta arah perspektif transfer `Ke`/`Dari`).
  - Memindahkan **`Sesuaikan Saldo` (reconcile)**, **`Edit Akun`**, dan konfirmasi **`Arsipkan`** ke dalam modal akun yang sama dengan tombol **`←` Kembali** (tanpa memindahkan user ke modal/tab lain; sub-mode filter ditiadakan agar modal tetap ringan).
  - Menyeragamkan seluruh label halaman `Akun` ke Bahasa Indonesia (**`Total Saldo Tersedia`**, **`Total Non-Tersedia`**, **`Saldo Tersedia`**, **`Non-Tersedia`**, **`Sesuaikan Saldo`**).

## [1.3.5] - 2026-12-22

### Changed
- **Akulturasi UX Form Transaksi (`TransactionFormModal`):**
  - Memindahkan tab jenis transaksi 3 kolom (**`Keluar | Masuk | Transfer`**) menjadi *floating bottom dock* di samping tombol **`Simpan`** (dengan warna semantik `#C41E3A`, `#0B7A4B`, `#0A4D7A`) sehingga nyaman dijangkau satu tangan pada layar `375px` di [TransactionFormModal.vue](file:///d:/web/cataty/src/components/TransactionFormModal.vue).
  - Menerapkan urutan field cepat (**Tanggal & Waktu → Akun → Nominal → Judul + 6 chip rekomendasi histori proaktif → Kategori**) dengan default tanggal mengikuti **`selectedDate`** dari Date Slider di [App.vue](file:///d:/web/cataty/src/App.vue).
  - Menambahkan **Account Picker Bottom Sheet** di atas dock bawah (default **Grid 3 kolom** dengan toggle **Grid ↔ Daftar** bersaldo): otomatis terbuka saat menambah transaksi baru, mendukung **2 langkah (`1/2` Dari → `2/2` Ke)** untuk **Transfer**, otomatis terbuka ulang saat berpindah antara `Keluar/Masuk` ↔ `Transfer` (sementara `Keluar` ↔ `Masuk` mempertahankan akun terpilih), serta **autofocus langsung ke input Nominal** setelah akun dipilih.
  - Melipat **Merchant**, **Mode Multi-Item**, dan **Catatan** ke dalam **`+ Opsi Lainnya`** secara default (otomatis terbuka saat mengedit transaksi yang memakainya), serta menambahkan tombol tukar rute **`⇄`** pada mode Transfer.
  - Menambahkan unit test UX baru di [app.test.js](file:///d:/web/cataty/src/__tests__/app.test.js).

## [1.3.4] - 2026-12-22

### Fixed
- **False Positive Status `Perlu Sinkron`:** Memperbaiki pill header di [App.vue](file:///d:/web/cataty/src/App.vue) yang sebelumnya muncul `Perlu Sinkron` saat token OAuth di memori belum aktif kembali (setelah aplikasi ditutup/dibuka ulang) padahal belum ada perubahan lokal (`hasPendingBackup === false`), serta memperbaiki warna teks status **`Tersinkron`** di [BackupSettingsView.vue](file:///d:/web/cataty/src/components/BackupSettingsView.vue) agar tampil hijau (`text-emerald-700`) bukan kuning/amber.

## [1.3.3] - 2026-12-22

### Fixed
- **Notifikasi OAuth Redirect Google Drive:** Memperbaiki toast palsu `"Berhasil terhubung ke Google Drive."` yang muncul sebelum redirect selesai dengan mengembalikan status `{ status: 'redirecting' }` dari `connect()`, `syncNow()`, `restoreFromDrive()`, `listBackupRevisions()`, dan `restoreFromRevision()` di [useGoogleDrive.js](file:///d:/web/cataty/src/composables/useGoogleDrive.js) serta menanganinya di [BackupSettingsView.vue](file:///d:/web/cataty/src/components/BackupSettingsView.vue).

## [1.3.2] - 2026-12-22

### Fixed
- **Login Google di PWA Standalone (iOS/WebKit Keyboard Bug):**
  - Menambahkan mode **OAuth 2.0 Redirect** di [useGoogleDrive.js](file:///d:/web/cataty/src/composables/useGoogleDrive.js) khusus saat aplikasi berjalan dalam mode `standalone` (`display-mode: standalone` / `navigator.standalone === true`), sehingga halaman login Google terbuka di tab utama dan keyboard selalu muncul normal (desktop browser tetap memakai GIS popup seperti biasa).
  - Dilengkapi validasi **CSRF `state`** satu kali pakai di `sessionStorage` (masa berlaku 10 menit), pembersihan URL hash segera via `history.replaceState`, penyimpanan token **tetap di memori saja**, serta auto-navigasi ke tab **Pencadangan & Ekspor Data** setelah callback di [App.vue](file:///d:/web/cataty/src/App.vue).
  - Menambahkan 2 unit test callback OAuth redirect (state valid & state tidak cocok) di [googleDrive.test.js](file:///d:/web/cataty/src/__tests__/googleDrive.test.js).

## [1.3.1] - 2026-12-22

### Changed
- **Penyempurnaan Layar Awal `Transaksi`:**
  - Mengganti label `Available Balance` menjadi **`Saldo Tersedia`** (100% Bahasa Indonesia) serta menyelaraskan strip harian **`Masuk | Keluar | Selisih`** memakai panel transparan gelap (`bg-black/15`) dengan divider `white/15` dan kontras tinggi di atas Navy (`#CBE2F4`, `emerald-300`, `rose-200`, putih).
  - Menambahkan *radial glow* halus **Accent Blue (`#2B8CE8`)** & **Coin Gold (`#F5B82E`)** di Hero Card, titik aksen emas di samping `SALDO TERSEDIA`, serta titik indikator **`Hari ini`** pada *Floating Date Slider*.
  - Merampingkan kartu transaksi di [TransactionHistoryView.vue](file:///d:/web/cataty/src/components/TransactionHistoryView.vue) menjadi **1 baris kompak** di dalam `card-elevated` (ikon | judul + `Kategori · Akun` | nominal) dengan laci rincian & tombol **Edit/Hapus** saat kartu di-tap.
  - Memperkaya *empty state* dengan ikon `NotebookPen` berlatar `#E8F3FC` dan lencana aksen **Coin Gold `#F5B82E`**.
- **Utilitas Dev:** Menambahkan [src/utils/devSeed.js](file:///d:/web/cataty/src/utils/devSeed.js) dan tombol **`Muat Data Contoh (Dev)`** khusus mode `import.meta.env.DEV` (otomatis nonaktif & *tree-shaken* dari build produksi).

## [1.3.0] - 2026-12-22

### Added
- **Brand Kit Cataty by Awanbeo:**
  - Merapikan seluruh aset sumber merek ke [docs/brand/](file:///d:/web/cataty/docs/brand/) (`brand-guidelines.jpeg`, `brand-mockup.jpeg`, `logo-navy.svg`, `logo-mark.svg`) dan menyinkronkan [docs/DESIGN_SYSTEM.md](file:///d:/web/cataty/docs/DESIGN_SYSTEM.md) dengan palet WCAG 2.1 AA baru (`#0A4D7A` Primary Navy, `#083D61` Navy Pressed, `#2B8CE8` Accent Blue, `#F5B82E` Coin Gold, `#F2F7FB` Canvas, `#0B2545` Primary Text, serta warna semantik `#0B7A4B`, `#C41E3A`, `#945D00`, `#0E5A9C`).
  - Memasang font **`Outfit`** self-hosted melalui `@fontsource-variable/outfit` (100% offline-first & lolos CSP `font-src 'self'`).
  - Mengganti seluruh aset merek di `public/` (`brand-mark.svg`, `favicon.svg` rounded, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `oauth-logo-120x120.png`, dan `og-image.png`) dari ikon buku ledger isometrik `Rp` vektor murni serta menghapus `public/og-image.svg` yang sudah tidak terpakai.

### Changed
- **Akulturasi Navigasi & Layar Awal `Transaksi`:**
  - Mengubah bottom navigation menjadi 5 tab langsung (`Transaksi | Akun | Laporan | Utang | Lainnya`) dan memindahkan FAB `+` melingkar ke pojok kanan bawah di layar `Transaksi` untuk kenyamanan satu tangan di `375px` (iPhone 8) di [App.vue](file:///d:/web/cataty/src/App.vue).
  - Membersihkan header atas (menghapus badge versi & tombol Search, mengganti ikon awan dengan logo transparan `/brand-mark.svg`, subtitle menjadi **`by Awanbeo`**; versi dan footer hanya tampil di menu utama `Lainnya`).
  - Menjadikan layar awal **Transaksi** menerapkan prinsip *info di atas, kontrol di bawah*: satu *Hero Card* Navy berisi **Available Balance**, lipatan default **`Total Aset` & `Net Worth`** (ikon mata), dan strip 3 kolom **`Masuk | Keluar | Selisih`** hari terpilih.
  - Memindahkan slider tanggal **`< Sel, 22 Des 26 >`** menjadi *floating pill* di bawah sejajar di samping FAB **`+`** (tanpa filter `Harian/Bulanan/Semua`; tap tanggal membuka *date picker* + tombol cepat **Hari Ini**). Panel cari/filter muncul otomatis hanya saat *drill-down* dari `Laporan` atau `Lihat Riwayat Akun` dengan tombol **Kembali ke Harian**.
  - Menambahkan helper tanggal `formatTanggalPendekHari`, `formatBulanTahun`, `shiftIsoDate`, dan `shiftMonthKey` di [format.js](file:///d:/web/cataty/src/utils/format.js) serta props mode terintegrasi di [TransactionHistoryView.vue](file:///d:/web/cataty/src/components/TransactionHistoryView.vue).
  - Menyelaraskan `theme-color` (`#0A4D7A`), `background_color` (`#F2F7FB`), dan variabel CSS di [index.html](file:///d:/web/cataty/index.html), [vite.config.js](file:///d:/web/cataty/vite.config.js), [src/style.css](file:///d:/web/cataty/src/style.css), [public/privacy.html](file:///d:/web/cataty/public/privacy.html), dan [public/terms.html](file:///d:/web/cataty/public/terms.html).
- **Daftar Akun Kompak 1 Baris & Sheet Aksi Cepat:**
  - Merombak [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue) menjadi baris kompak 1 baris per akun (`Total Saldo Aktif`, `Total Available`, `Total Non-Available` di atas; `Nama` kiri & `Saldo >` kanan) agar banyak akun/dompet mudah dipindai sekaligus. Tap baris membuka bottom sheet aksi cepat (*Lihat Riwayat Akun*, *Cocokkan Saldo*, *Edit Akun*, *Arsipkan Akun*).
- **Perapihan Utang & Piutang + Lipat Catatan Lunas:**
  - Memadatkan baris aktif di [DebtsView.vue](file:///d:/web/cataty/src/components/DebtsView.vue) dan [ReceivablesView.vue](file:///d:/web/cataty/src/components/ReceivablesView.vue) dengan nominal sisa tegas di kanan serta mengelompokkan/melipat catatan berstatus **Lunas** ke bagian **`Sudah Lunas (N)`** di bawah secara default.

## [1.2.12] - 2026-12-22

### Added
- **Header Keamanan Cloudflare Pages:** Menambahkan [public/_headers](file:///d:/web/cataty/public/_headers) berisi `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, dan `Permissions-Policy`.

### Fixed
- **Integritas Ledger & Anti Double-Submit (P1–P2):**
  - Menyatukan `confirmRecurringTransaction` (beserta `expectedDueDate`, cek `is_active`, dan saldo segar), `recordReceivablePayment`, `recordDebtPayment`, dan `reconcileAccountBalance` masing-masing ke dalam 1 transaksi Dexie atomik di [useCatatyDB.js](file:///d:/web/cataty/src/composables/useCatatyDB.js), lengkap dengan guard `isSaving` / `isPaying` / `confirmingRecurringIds` dan penguncian tutup modal saat menyimpan.
  - Memperbaiki `advanceDueDate()` agar aman akhir bulan & tahun kabisat dengan dukungan `anchor_day` opsional (mis. `2026-01-31` → `2026-02-28` → `2026-03-31`, `2028-02-29` → `2029-02-28`).
  - Memperketat `validateBackupSnapshot` di [exportHelper.js](file:///d:/web/cataty/src/utils/exportHelper.js) (wajib 12 tabel, tolak properti terlarang `__proto__`/`constructor`/`prototype`, cek ID unik, integer aman, *foreign key*, `sum(items) === total_amount`, tipe kategori, dan delta rekonsiliasi) serta menutup bypass CSV formula injection untuk spasi/LF/tab di depan `= + - @` dan salah label transaksi tanpa item.
  - Memperbaiki proteksi kategori bawaan **`Biaya Keuangan`**, nesting subkategori maksimal 1 tingkat dua arah, pengecekan *soft-delete*/referensi di `deleteOrArchiveCategory`, status bunga utang (`open` vs `settled`), larangan `adjustment` manual via `createTransaction`, dukungan saldo rekonsiliasi negatif (overdraft), serta validasi `is_active` pada entri baru dan no-op `deleteBudget`/`deleteRecurring`/`toggleRecurring`.
- **Keamanan & Keandalan Sinkronisasi Google Drive (P1–P2):**
  - Memperbaiki `restoreFromRevision()` di [useGoogleDrive.js](file:///d:/web/cataty/src/composables/useGoogleDrive.js) agar tidak lagi diam-diam memicu auto-overwrite cadangan terbaru di Drive, menambahkan `mutationEpoch` agar mutasi lokal saat upload berlangsung tetap `pending`, menyinkronkan `handleImportJson()` (`notifyLocalImport()`), membungkus seluruh akses `localStorage` dengan `try/catch`, mendeteksi duplikat file Drive (`duplicateFileCount`), serta menahan upload ulang otomatis saat file remote hilang (`remoteDeleted`).
  - Memindahkan token OAuth ke **memori saja** (bukan `localStorage`), meminimalkan scope ke `drive.file` + `userinfo.email`, menambahkan `authEpoch` pada `disconnect()`, mereset metadata remote saat berganti email akun, dan mencegah `access_denied` membuka pop-up kedua.
- **UI/UX, Aksesibilitas, Clock & PWA (P2–P3):**
  - Menyesuaikan gradien `.hero-sky-card` dan sub-panel `bg-black/15` untuk kontras WCAG AA, menghapus `background-attachment: fixed`, menambahkan `safe-top-header`/`safe-bottom-sheet`, focus trap & stack `Escape` dengan ref-count scroll-lock di [useModalBehavior.js](file:///d:/web/cataty/src/composables/useModalBehavior.js), memindahkan toast ke `z-[60]` di atas modal dengan tone `error` yang konsisten, serta meneruskan `aria-label` dan dukungan `allowNegative` di [CurrencyInput.vue](file:///d:/web/cataty/src/components/CurrencyInput.vue).
  - Menjumlahkan pengeluaran subkategori ke anggaran induk + `role="progressbar"` di [BudgetsView.vue](file:///d:/web/cataty/src/components/BudgetsView.vue), konfirmasi arsip akun bersaldo di [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue), reset form saat ganti tab di [CategoriesView.vue](file:///d:/web/cataty/src/components/CategoriesView.vue), tampilkan akun di [RecurringView.vue](file:///d:/web/cataty/src/components/RecurringView.vue), debounce pencarian & reset `presetFilter` di [TransactionHistoryView.vue](file:///d:/web/cataty/src/components/TransactionHistoryView.vue), perbaikan `formatTanggalSingkat` WIB, `computeMonthlyTrend` WIB, timer rollover tengah malam di [useClock.js](file:///d:/web/cataty/src/composables/useClock.js), serta `includeManifestIcons: false` & split ikon manifest `'any'`/`'maskable'` di [vite.config.js](file:///d:/web/cataty/vite.config.js) (precache 13 entries unik).

### Changed
- **Dokumentasi & Privasi:** Menghapus `PRD_Vibe_Coding_Aplikasi_Keuangan.md` (v1.0 historis), memperbarui [docs/PRD.md](file:///d:/web/cataty/docs/PRD.md) ke v2.1, menyinkronkan [docs/ARCHITECTURE_AND_DB.md](file:///d:/web/cataty/docs/ARCHITECTURE_AND_DB.md), [docs/DESIGN_SYSTEM.md](file:///d:/web/cataty/docs/DESIGN_SYSTEM.md), [docs/SITEMAP_AND_FLOWS.md](file:///d:/web/cataty/docs/SITEMAP_AND_FLOWS.md), [README.md](file:///d:/web/cataty/README.md), [.env.example](file:///d:/web/cataty/.env.example) (`VITE_SITE_URL` default `https://cataty.awanbeo.my.id`), dan [public/privacy.html](file:///d:/web/cataty/public/privacy.html).

## [1.2.11] - 2026-12-09

### Fixed
- **Perbaikan Mekanisme Pencadangan Google Drive Anti-Stuck:**
  - Menambahkan `error_callback` (`popup_closed`, `popup_failed_to_open`), `hint` email akun aktif, serta timeout pengaman OAuth (`60` detik) dan `fetchWithTimeout()` (`AbortController`, `20` detik) di [useGoogleDrive.js](file:///d:/web/cataty/src/composables/useGoogleDrive.js) agar jendela login yang ditutup/diblokir atau jaringan lambat tidak lagi mengunci status sinkronisasi.
  - Mencegah auto-backup latar belakang (`interactive: false`) memicu pop-up OAuth saat token kedaluwarsa (`needsReauth`), mengoptimalkan `syncNow()` menjadi 1× lookup file (`orderBy=modifiedTime desc&pageSize=1`) dengan retry otomatis `401`, serta melanjutkan antrean backup saat aplikasi dibuka kembali (`visibilityState === 'visible'`).
  - Memperjelas status sinkronisasi (`Perlu Konfirmasi`, `Perlu Sinkron`, `statusMessage`) serta menampilkan jam pada **Backup terakhir** di [BackupSettingsView.vue](file:///d:/web/cataty/src/components/BackupSettingsView.vue) dan [App.vue](file:///d:/web/cataty/src/App.vue).
- **Perbaikan Sinkronisasi Kategori Transaksi Berulang:**
  - Mengelompokkan subkategori di bawah induknya (`↳ `) dan tetap mempertahankan kategori terarsip saat edit di [RecurringView.vue](file:///d:/web/cataty/src/components/RecurringView.vue), menambahkan `watch([txType, selectableCategories], ..., { immediate: true })` beserta `:key="txType"` pada dropdown `#rec-category` agar selalu sinkron saat berganti Pengeluaran ↔ Pemasukan, serta menampilkan badge jenis & nama kategori pada kartu jadwal.

## [1.2.10] - 2026-12-09

### Added
- **Transaksi Berulang Harian & Validasi Saldo Cukup:**
  - Menambahkan dukungan frekuensi **Harian (`daily`)** pada `validateRecurringPayload` dan `advanceDueDate` di [useCatatyDB.js](file:///d:/web/cataty/src/composables/useCatatyDB.js) serta opsi **Harian** pada formulir dan label di [RecurringView.vue](file:///d:/web/cataty/src/components/RecurringView.vue).
  - Menambahkan validasi ketat pada `confirmRecurringTransaction` di [useCatatyDB.js](file:///d:/web/cataty/src/composables/useCatatyDB.js): transaksi berulang bertipe `expense` atau `transfer` akan diblokir jika saldo akun sumber tidak mencukupi (jadwal tidak maju dan saldo tidak berubah).
  - Menambahkan toast error merah (`role="alert"`, 4,5 detik) dan keterangan *"Saldo akun tidak cukup"* pada pengingat Beranda di [App.vue](file:///d:/web/cataty/src/App.vue), serta badge **Saldo kurang** di [RecurringView.vue](file:///d:/web/cataty/src/components/RecurringView.vue).

## [1.2.9] - 2026-12-09

### Added
- **Aset Branding & Halaman Legal Google OAuth:**
  - Menambahkan logo OAuth PNG 120×120 [public/oauth-logo-120x120.png](file:///d:/web/cataty/public/oauth-logo-120x120.png) untuk verifikasi branding di Google Cloud Console.
  - Menambahkan halaman statis [public/privacy.html](file:///d:/web/cataty/public/privacy.html) (Kebijakan Privasi, penjelasan penyimpanan lokal IndexedDB, ruang lingkup non-sensitive `drive.file` & `userinfo.*`, serta kepatuhan Google API Limited Use) dan [public/terms.html](file:///d:/web/cataty/public/terms.html) (Syarat & Ketentuan) untuk domain `cataty.awanbeo.my.id` dan `cataty.pages.dev`.
  - Menambahkan tautan publik **Kebijakan Privasi** dan **Syarat & Ketentuan** di footer [App.vue](file:///d:/web/cataty/src/App.vue), serta memperbarui konfigurasi Workbox (`globIgnores` dan `navigateFallbackDenylist`) di [vite.config.js](file:///d:/web/cataty/vite.config.js).

## [1.2.8] - 2026-12-09

### Changed
- **Penyesuaian Tampilan & Privasi Dashboard (Beranda):**
  - Menambahkan tombol ikon mata (`Eye` / `EyeOff`) yang aksesibel di Hero Card [App.vue](file:///d:/web/cataty/src/App.vue) untuk menyembunyikan dan menampilkan kembali nominal **Total Aset** dan **Net Worth** (`Rp ••••••`) dengan penyimpanan preferensi di `localStorage` (`cataty_hide_asset_metrics`), sementara **Available Balance** tetap tampil.
  - Mengubah kartu ringkasan arus kas di Beranda menjadi **Pemasukan Hari Ini** dan **Pengeluaran Hari Ini** menggunakan computed baru `todaySummary` berbasis tanggal Jakarta (`useClock()`) di [useCatatyDB.js](file:///d:/web/cataty/src/composables/useCatatyDB.js).
  - Menghapus section **Akun Aktif** dari Beranda di [App.vue](file:///d:/web/cataty/src/App.vue) serta membersihkan opsi checkbox *"Tampilkan saldo akun di Beranda"* dari [AccountsView.vue](file:///d:/web/cataty/src/components/AccountsView.vue) dengan tetap mempertahankan kompatibilitas skema database dan cadangan JSON.

## [1.2.7] - 2026-12-09

### Changed
- **Transisi Halus Ala Native PWA & Feedback Taktil (`110–220ms`):**
  - Menambahkan token motion (`--ease-enter`, `--ease-exit`), *tactile tap feedback* halus pada tombol (`scale(0.98)` saat ditekan dan `-webkit-tap-highlight-color: transparent`), serta kelas transisi GPU (`transform` & `opacity`) di [style.css](file:///d:/web/cataty/src/style.css) dengan dukungan penuh `prefers-reduced-motion`.
  - Menambahkan transisi perpindahan tab/sub-halaman (`page-fade`, `mode="out-in"`) beserta auto scroll-to-top saat berpindah halaman dan animasi toast (`toast-pop`) di [App.vue](file:///d:/web/cataty/src/App.vue).
  - Menambahkan animasi modal/bottom-sheet (`sheet-modal`) pada [TransactionFormModal.vue](file:///d:/web/cataty/src/components/TransactionFormModal.vue), [ReconcileModal.vue](file:///d:/web/cataty/src/components/ReconcileModal.vue), dan dialog konfirmasi di [BackupSettingsView.vue](file:///d:/web/cataty/src/components/BackupSettingsView.vue), serta animasi buka-tutup panel (`collapse-fade`) di panel filter [TransactionHistoryView.vue](file:///d:/web/cataty/src/components/TransactionHistoryView.vue) dan `Opsi Lanjutan`.

## [1.2.6] - 2026-12-09

### Changed
- **Penyempurnaan UI/UX `<select>` & Input Tanggal (Mobile / iOS Friendly):**
  - Menyeragamkan seluruh elemen `<select>` dan input tanggal (`date` / `datetime-local`) secara global di [style.css](file:///d:/web/cataty/src/style.css) menggunakan `appearance: none`, ikon chevron vektor ala Lucide di kanan dengan jarak `padding-inline-end` aman, pemotongan teks `ellipsis`, focus ring kontras, `color-scheme: light`, `accent-color` biru langit, serta `touch-action: manipulation`.
  - Menambahkan aturan `@media (pointer: coarse)` dengan ukuran font `1rem` (16px) untuk input/select di perangkat sentuh agar iOS Safari (seperti iPhone 8) tidak melakukan auto-zoom saat memilih opsi, sambil tetap menjaga *native picker*.
  - Memperbarui kelas kontrol filter di [TransactionHistoryView.vue](file:///d:/web/cataty/src/components/TransactionHistoryView.vue) dan rentang tanggal kustom di [ReportsView.vue](file:///d:/web/cataty/src/components/ReportsView.vue) agar memenuhi lebar grid (`w-full min-w-0`) dan tinggi area sentuh minimum `44px` (`min-h-11`).

## [1.2.5] - 2026-12-09

### Changed
- **Penyatuan Tombol Sinkronisasi Google Drive (`Sinkronkan Sekarang`):**
  - Mengganti dua tombol terpisah (`Backup Sekarang` dan `Pulihkan Drive`) di [BackupSettingsView.vue](file:///d:/web/cataty/src/components/BackupSettingsView.vue) menjadi satu tombol utama **Sinkronkan Sekarang** melalui `syncNow()` di [useGoogleDrive.js](file:///d:/web/cataty/src/composables/useGoogleDrive.js).
  - Saat ditekan, aplikasi otomatis mengecek `cataty-backup.json` di Drive: jika aman langsung mencadangkan data lokal, dan jika mendeteksi cadangan yang lebih baru atau berbeda di Drive, otomatis memunculkan dialog pilihan (**Pulihkan dari Drive** atau **Timpa Drive dengan Data Perangkat Ini**).
- **Pelipatan Opsi Lanjutan:**
  - Memindahkan tombol manual **Pulihkan Data Terbaru dari Drive** dan bagian **Riwayat Versi Google Drive** ke dalam panel lipat **Opsi Lanjutan** (tertutup secara default) agar tampilan lebih ringkas dan aman dari salah tekan.

## [1.2.4] - 2026-12-09

### Added
- **Tag Versi Aplikasi & Footer:**
  - Menampilkan badge versi aplikasi (`v1.2.4`, otomatis mengikuti versi dari `package.json` via `__APP_VERSION__`) di Top App Bar di samping logo/judul **Cataty**.
  - Menambahkan footer minimalis di bagian bawah konten utama bertuliskan `Cataty v1.2.4` dan `Crafted with love by Awanbeo` dengan tautan ke `https://awanbeo.my.id` serta ikon hati Lucide (`<Heart />`) dan teks aksesibilitas `sr-only`.

## [1.2.3] - 2026-12-09

### Fixed
- **Pencadangan Google Drive — Proteksi Timpa Data & Pemulihan Riwayat Versi:**
  - Menambahkan pelacakan `lastKnownRemoteMtime` (`cataty_gdrive_remote_mtime`) dan penjaga konflik di [src/composables/useGoogleDrive.js](src/composables/useGoogleDrive.js) agar perangkat/PWA baru **tidak dapat menimpa** `cataty-backup.json` yang sudah ada di Google Drive secara diam-diam maupun manual sebelum dipulihkan (*Restore*) atau dikonfirmasi paksa (`force: true`).
  - Pengecekan cadangan Drive otomatis saat `connect()` serta banner peringatan konflik (**Pulihkan dari Drive** / **Tetap Timpa Drive**) di [src/components/BackupSettingsView.vue](src/components/BackupSettingsView.vue).
  - Fitur **Riwayat Versi Google Drive (Pemulihan Darurat)** (`listBackupRevisions` & `restoreFromRevision`) untuk memulihkan versi `cataty-backup.json` sebelumnya langsung dari aplikasi jika data sempat tertimpa.
  - Menambahkan 3 unit test Google Drive di [src/__tests__/googleDrive.test.js](src/__tests__/googleDrive.test.js).

## [1.2.2] - 2026-12-09

### Fixed
- Memperbaiki ikon PNG PWA ([public/apple-touch-icon.png](public/apple-touch-icon.png) `180×180`, [public/pwa-192x192.png](public/pwa-192x192.png) `192×192`, dan [public/pwa-512x512.png](public/pwa-512x512.png) `512×512`) yang sebelumnya terpotong oleh *minimum viewport width* headless Chrome di Windows, sekaligus menjadikannya *full-bleed* agar mulus di *squircle/mask* iOS dan Android.

## [1.2.1] - 2026-12-09

### Added
- **Audit Batch 3 — Ikon PNG PWA iOS/Android, Modal UX & Aksesibilitas:**
  - Menghasilkan ikon PNG resolusi tepat [public/apple-touch-icon.png](public/apple-touch-icon.png) (`180×180`), [public/pwa-192x192.png](public/pwa-192x192.png) (`192×192`), dan [public/pwa-512x512.png](public/pwa-512x512.png) (`512×512`) serta mendaftarkannya di [index.html](index.html) dan [vite.config.js](vite.config.js) untuk dukungan Home Screen iOS (iPhone 8) & Android.
  - Composable [src/composables/useModalBehavior.js](src/composables/useModalBehavior.js) untuk menutup seluruh modal/dialog via tombol `Escape`, klik backdrop (`@click.self`), dan mengunci scroll latar belakang saat modal terbuka.
  - Penutupan otomatis dropdown saran *Auto-fill* saat klik di luar input judul pada [src/components/TransactionFormModal.vue](src/components/TransactionFormModal.vue) serta koneksi `for`/`id` dan `aria-label` lengkap pada seluruh form komponen.

## [1.2.0] - 2026-12-09

### Added
- **Audit Batch 2 — Tanggal Dinamis, UX Mobile iPhone 8 & Kelengkapan CRUD:**
  - Composable [src/composables/useClock.js](src/composables/useClock.js) serta helper `getMonthEndDate` dan `formatBulanSingkat` di [src/utils/format.js](src/utils/format.js) agar tanggal aktif & akhir bulan selalu akurat lintas hari/bulan termasuk Februari/tahun kabisat.
  - CRUD lengkap di [src/composables/useCatatyDB.js](src/composables/useCatatyDB.js): `updateCategory`, `updateMerchant`, `deleteBudget`, `updateRecurring`, `deleteRecurring`, `deleteReceivable`, dan `deleteDebt` (menghapus riwayat cicilan & soft-delete transaksi bunga terkait secara atomik).
  - Rincian item yang dapat diperluas (expandable) untuk transaksi multi-item, transfer, dan catatan di [src/components/TransactionHistoryView.vue](src/components/TransactionHistoryView.vue) dengan layout kartu 2 baris.
  - Riwayat cicilan (*expandable*) dan hapus catatan di [src/components/DebtsView.vue](src/components/DebtsView.vue) serta [src/components/ReceivablesView.vue](src/components/ReceivablesView.vue).
  - Pengelompokan hierarkis subkategori di bawah induknya, edit kategori, serta daftar arsip (*Aktifkan*) di [src/components/CategoriesView.vue](src/components/CategoriesView.vue) dan [src/components/MerchantsView.vue](src/components/MerchantsView.vue).
  - Edit & hapus anggaran di [src/components/BudgetsView.vue](src/components/BudgetsView.vue), edit & hapus jadwal di [src/components/RecurringView.vue](src/components/RecurringView.vue), serta kartu ringkasan non-truncate & grafik tren 6 bulan yang bisa di-tap di [src/components/ReportsView.vue](src/components/ReportsView.vue).

## [1.1.0] - 2026-12-09

### Fixed
- **Audit Batch 1 — Integritas Ledger, Backup Safety & Keamanan:**
  - Memperbaiki [useCatatyDB.js](src/composables/useCatatyDB.js): penghapusan `note` (`null`) saat edit transaksi, melarang edit/hapus langsung transaksi `adjustment` & bunga `debt`, validasi duplikasi nama saat rename akun dan tambah kategori, serta validasi penuh pada `createRecurring`.
  - Menghapus `v-memo` usang dan menyembunyikan tombol edit/hapus untuk transaksi bunga utang (`source_type === 'debt'`) di [TransactionHistoryView.vue](src/components/TransactionHistoryView.vue).
  - Menjaga sinkronisasi kategori saat mengganti jenis transaksi di [RecurringView.vue](src/components/RecurringView.vue).
  - Menambahkan `allowZero` pada [CurrencyInput.vue](src/components/CurrencyInput.vue) dan menggunakannya di [ReconcileModal.vue](src/components/ReconcileModal.vue) agar saldo bisa direkonsiliasi hingga `Rp0`.
  - Mendukung referensi akun/kategori/merchant yang sudah diarsipkan saat edit transaksi, mengamankan saran Auto-fill yang terarsip, dan memperbaiki kunci *double-submit* di [TransactionFormModal.vue](src/components/TransactionFormModal.vue).
  - Menetralkan *CSV formula injection* dan memvalidasi `schemaVersion` serta tipe tabel snapshot pada [exportHelper.js](src/utils/exportHelper.js).
  - Menambahkan *in-flight lock* pada `backupNow()`, membersihkan token kadaluarsa saat HTTP `401`, memanggil `oauth2.revoke()` saat `disconnect()`, serta mencegah penimpaan otomatis backup Drive saat baru menghubungkan perangkat baru di [useGoogleDrive.js](src/composables/useGoogleDrive.js).

## [1.0.4] - 2026-12-08

### Changed
- Menggabungkan menu **Piutang & Talangan** dan **Utang & Pinjaman** menjadi satu halaman terpadu **Utang & Pinjaman** di [src/components/DebtsView.vue](src/components/DebtsView.vue) dan [src/components/ReceivablesView.vue](src/components/ReceivablesView.vue) dengan 2 tab (*Utang Saya* dan *Orang Berutang*), kartu ringkasan total masing-masing, serta layout kartu 2 baris yang rapi di layar kecil.

## [1.0.3] - 2026-12-08

### Changed
- Menghilangkan tombol "Kembali ke Menu" di sub-halaman Lainnya pada [src/App.vue](src/App.vue) karena navigasi sudah terpusat di tab **Lainnya**.
- Merapikan kartu akun di [src/components/AccountsView.vue](src/components/AccountsView.vue) agar responsif untuk layar kecil (seperti iPhone 8 / `375px`) dengan layout 2 baris (nama & tag di atas, saldo & tombol aksi di bawah).
- Menambahkan ringkasan **Total Available** dan **Total Non-Available** serta pengurutan akun otomatis berdasarkan tipe akun (`Tunai` → `Bank` → `E-Wallet` → `Tabungan` → `Investasi` → `Lainnya`).

## [1.0.2] - 2026-12-08

### Fixed
- Mengubah `og:image` dan `twitter:image` menjadi file PNG [public/og-image.png](public/og-image.png) (`1200×630`) dengan URL absolut HTTPS agar *link preview* muncul di WhatsApp, Telegram, dan media sosial (WhatsApp tidak mendukung SVG untuk `og:image`).

## [1.0.1] - 2026-12-08

### Added
- Tag Open Graph (`og:*`) & Twitter Card (`twitter:*`) di [index.html](index.html) beserta banner [public/og-image.svg](public/og-image.svg).

## [1.0.0] - 2026-12-08

### Added
- **Fase 5 — Pencadangan Google Drive, Ekspor/Impor & Cloudflare Pages Ready:**
  - Helper snapshot & ekspor [src/utils/exportHelper.js](src/utils/exportHelper.js) (ekspor/pulihkan seluruh 12 tabel JSON secara atomik + ekspor CSV transaksi).
  - Composable [src/composables/useGoogleDrive.js](src/composables/useGoogleDrive.js) dengan Google Identity Services (`drive.file`), *Smart Debounced Auto-Backup* (20 detik), antrean *pending* otomatis saat offline, dan pemulihan dari `cataty-backup.json`.
  - Halaman [src/components/BackupSettingsView.vue](src/components/BackupSettingsView.vue) serta indikator status sinkronisasi langsung di Top Bar [src/App.vue](src/App.vue).
  - Konfigurasi deployment Cloudflare Pages: [public/_redirects](public/_redirects) dan [.env.example](.env.example).
  - Unit test snapshot & CSV di [src/__tests__/exportHelper.test.js](src/__tests__/exportHelper.test.js) (total 19 test di 4 file lulus).

## [0.5.0] - 2026-12-08

### Added
- **Fase 4 — Laporan Keuangan & Tren Bulanan:**
  - Halaman Laporan [src/components/ReportsView.vue](src/components/ReportsView.vue) dengan pemilih periode (*Bulan Ini*, *Bulan Lalu*, *Tahun Ini*, *Custom*), ringkasan Pemasukan/Pengeluaran/Arus Kas Bersih, breakdown kategori interaktif (klik kategori langsung memfilter Riwayat), tren 6 bulan terakhir, dan tab Anggaran.
  - Fungsi `computeMonthlyTrend` di [src/utils/ledgerEngine.js](src/utils/ledgerEngine.js) beserta unit test di [src/__tests__/ledgerEngine.test.js](src/__tests__/ledgerEngine.test.js).
  - Dukungan `presetFilter` pada [src/components/TransactionHistoryView.vue](src/components/TransactionHistoryView.vue) untuk *drill-down* dari laporan kategori.

## [0.4.0] - 2026-12-08

### Added
- **Fase 3 — Modul Keuangan Lanjutan:**
  - Modal pencocokan saldo aktual [src/components/ReconcileModal.vue](src/components/ReconcileModal.vue) yang menghasilkan transaksi `adjustment` auditable.
  - Modul Piutang / Talangan [src/components/ReceivablesView.vue](src/components/ReceivablesView.vue) dan Utang / Pinjaman [src/components/DebtsView.vue](src/components/DebtsView.vue) (memisahkan pokok utang dan bunga ke kategori `Biaya Keuangan`).
  - Modul Anggaran bulanan [src/components/BudgetsView.vue](src/components/BudgetsView.vue) dan Transaksi Berulang [src/components/RecurringView.vue](src/components/RecurringView.vue) dengan konfirmasi 1-tap serta pengingat jatuh tempo di Beranda.

### Fixed
- Perbaikan perhitungan tanggal jatuh tempo berikutnya (`advanceDueDate`) menggunakan UTC agar tidak bergeser 1 hari pada zona waktu `Asia/Jakarta`.

## [0.3.0] - 2026-12-08

### Added
- **Fase 2 — UI Transaksi, Riwayat, Akun, Kategori & Merchant:**
  - Komponen input nominal Rupiah [src/components/CurrencyInput.vue](src/components/CurrencyInput.vue) (`inputmode="numeric"`, pemisah ribuan, output integer).
  - Modal/Sheet input & edit transaksi [src/components/TransactionFormModal.vue](src/components/TransactionFormModal.vue) mendukung Pengeluaran, Pemasukan, Transfer, mode Single-Item & Multi-Item, tambah Merchant cepat, dan rekomendasi *Auto-fill* berbasis histori.
  - Halaman Riwayat Transaksi [src/components/TransactionHistoryView.vue](src/components/TransactionHistoryView.vue) dengan pencarian (`title`, item, `merchant`), filter lengkap (tipe, akun, kategori, merchant, rentang tanggal), pagination, edit, dan konfirmasi hapus.
  - Halaman manajemen data master: [src/components/AccountsView.vue](src/components/AccountsView.vue), [src/components/CategoriesView.vue](src/components/CategoriesView.vue) (mendukung subkategori & arsip aman), dan [src/components/MerchantsView.vue](src/components/MerchantsView.vue).
  - Integrasi live data ke Beranda & navigasi di [src/App.vue](src/App.vue).

## [0.2.0] - 2026-12-08

### Added
- **Fase 1 — Core Ledger Engine, Skema Dexie & Invariant Tests:**
  - Skema IndexedDB 12 tabel di [src/db/index.js](src/db/index.js) (`accounts`, `categories`, `merchants`, `transactions`, `transaction_items`, `reconciliations`, `receivables`, `receivable_payments`, `debts`, `debt_payments`, `budgets`, `recurring_transactions`).
  - Seeder kategori Bahasa Indonesia & akun default di [src/db/seedData.js](src/db/seedData.js).
  - *Pure Ledger Engine* & formatter `Asia/Jakarta` di [src/utils/ledgerEngine.js](src/utils/ledgerEngine.js) dan [src/utils/format.js](src/utils/format.js) (validasi integer IDR, multi-item, breakdown kategori, auto-fill histori, serta perhitungan *Available Balance*, *Total Aset*, dan *Net Worth*).
  - Store reaktif dengan operasi atomik (`db.transaction('rw', ...)`) di [src/composables/useCatatyDB.js](src/composables/useCatatyDB.js) mencakup Akun, Kategori/Subkategori, Merchant, Transaksi, Reconcile Saldo, Piutang/Talangan, Utang/Pinjaman (pokok vs bunga), Budget, dan Recurring.
  - 12 unit & integration test baru di [src/__tests__/ledgerEngine.test.js](src/__tests__/ledgerEngine.test.js) dan [src/__tests__/catatyDB.test.js](src/__tests__/catatyDB.test.js) (total 14 test lulus).

## [0.1.0] - 2026-12-08

### Added
- **Fase 0 — Scaffold & Foundation:**
  - Konfigurasi proyek Vue 3 (`^3.5.42`), Vite (`^8.x`), Tailwind CSS v4 (`@tailwindcss/vite`), Dexie (`^4.4.6`), `@lucide/vue`, `vite-plugin-pwa`, dan Vitest (`happy-dom`, `fake-indexeddb`, `@vue/test-utils`).
  - App Shell *mobile-first* dengan tema **"Biru Langit & Awan"** di [src/style.css](src/style.css) dan [src/App.vue](src/App.vue) (Top Bar, kartu hero *Available Balance*, Quick Actions, dan Bottom Navigation + FAB `+ Catat`).
  - Konfigurasi PWA (`manifest.webmanifest` & Service Worker Workbox) serta ikon SVG [public/favicon.svg](public/favicon.svg).
  - Baseline unit test [src/__tests__/app.test.js](src/__tests__/app.test.js).
- Dokumentasi awal: [README.md](README.md), [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE_AND_DB.md](docs/ARCHITECTURE_AND_DB.md), [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), dan [docs/SITEMAP_AND_FLOWS.md](docs/SITEMAP_AND_FLOWS.md).
