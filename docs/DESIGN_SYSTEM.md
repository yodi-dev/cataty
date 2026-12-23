# Design System — Cataty by Awanbeo (v1.5.0)

Pedoman resmi identitas visual, token desain, tipografi, komponen antarmuka, dan aset ikon untuk aplikasi web **Cataty by Awanbeo**.

- **Aset sumber merek:** [`docs/brand/`](./brand/)
  - `brand-guidelines.jpeg` — papan panduan visual & warna
  - `brand-mockup.jpeg` — acuan *splash screen* dan tampilan perangkat
  - `logo-navy.svg` — ikon buku ledger isometrik + koin `Rp` di atas latar penuh `#0A4D7A` (`512×512`)
  - `logo-mark.svg` — ikon buku ledger isometrik + koin `Rp` berlatar transparan untuk header aplikasi (`512×512`)

---

## 1. Identitas & Prinsip Produk

| Atribut | Spesifikasi |
| :--- | :--- |
| **Nama Produk** | Cataty by Awanbeo |
| **Kategori** | Aplikasi pencatatan keuangan pribadi (*personal finance tracker*), *single-user* |
| **Arsitektur** | 100% **Offline-First PWA**, **Ledger-First**, **Zero-Cost (Rp0)**, bebas iklan |
| **Bahasa & Mata Uang** | 100% Bahasa Indonesia, IDR integer tanpa desimal (contoh: `Rp 150.000`, `-Rp 25.000`, `Rp 0`) |
| **Target Layar Utama** | Mobile-first (`375px` / iPhone 8 sebagai patokan kepadatan utama) |
| **Domain Resmi** | `cataty.awanbeo.my.id` & `cataty.pages.dev` |
| **Pencadangan** | Opsional ke Google Drive pribadi pengguna (tanpa server perantara) |

### Prinsip Tata Letak Inti: *Info di Atas, Semua Kontrol Floating di Bawah*
1. **Zona Atas (Baca Cepat):** Header bersih + judul/subjudul murni informasi. **Hero Card Navy** dipakai **eksklusif** di halaman utama **`Transaksi`**; seluruh tab lain memakai kartu ringkasan putih `card-elevated`.
2. **Zona Tengah (Ledger & List):** Baris/kartu bersih, padat informasi, *tap-to-expand* untuk rincian & aksi (`Transaksi`, riwayat `Akun`, `Kategori`).
3. **Zona Bawah (Jangkauan Ibu Jari):** *Floating dock* (slider tanggal/periode, tab pill 2–3 kolom, dan **FAB `+`**) melayang di atas *Bottom Navigation* 5 tab.
4. **Form & Picker Seragam:** Seluruh form tambah/edit berada di dalam **Bottom Sheet** dengan *fixed bottom dock* (`Batal | Simpan` atau tab 3 kolom `Keluar | Masuk | Transfer` + `Simpan`) dan pemilih akun **`AccountPickerSheet`**.

---

## 2. Sistem Warna & Audit Kontras (WCAG 2.1 AA)

Semua warna teks isi dan nominal keuangan wajib memenuhi kontras **>= 4.5:1** terhadap latar putih (`#FFFFFF`) maupun kanvas aplikasi (`#F2F7FB`). Elemen UI/ikon non-teks wajib **>= 3.0:1**.

### 2.1 Palet Inti (Brand Core)

| Token CSS | Nama | HEX | Fungsi Utama | Kontras vs `#FFFFFF` | Kontras vs `#F2F7FB` | Status WCAG AA |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `--color-brand-navy` | Primary Navy | `#0A4D7A` | Hero Card, Splash Screen, FAB `+`, tombol utama, ikon PWA | `8.92:1` | `8.27:1` | **Lulus AAA** |
| `--color-brand-navy-hover` | Navy Pressed | `#083D61` | State `:active` / `:hover` tombol utama & FAB | `11.35:1` | `10.52:1` | **Lulus AAA** |
| `--color-brand-blue` | Accent Blue | `#2B8CE8` | Aksen grafis, progress bar, fokus input, glow Hero Card | `3.49:1` | `3.24:1` | **UI / Teks Besar (>= 3:1)** |
| `--color-brand-link` | Active Link Blue | `#1565C0` | Teks tautan, label tab aktif | `5.75:1` | `5.33:1` | **Lulus AA** |
| `--color-brand-gold` | Coin Gold | `#F5B82E` | Koin `Rp`, titik `SALDO TERSEDIA`/`Hari ini`, tombol `Perbarui` di banner Navy | `1.78:1` | `1.65:1` | **Hanya di atas Navy (`5.00:1`) / bg dengan teks `#0B2545` (`8.63:1`)** |
| `--color-text-primary` | Dark Text | `#0B2545` | Judul, nominal utama, nama transaksi, teks di atas Gold | `15.39:1` | `14.27:1` | **Lulus AAA** |
| `--color-surface-card` | Pure White | `#FFFFFF` | Latar kartu (`card-elevated`), Bottom Sheet, teks di atas Navy | `1.00:1` | `1.08:1` | **Lulus AAA (on Navy)** |

> **Aturan Khusus Coin Gold (`#F5B82E`):** Dilarang dipakai sebagai warna teks di atas `#FFFFFF` atau `#F2F7FB`. Untuk teks peringatan di latar terang, selalu gunakan `--color-warning-text` (`#945D00`).

### 2.2 Warna Semantik Keuangan

| Token CSS | Nama | HEX | Fungsi Utama | vs `#FFFFFF` | Status WCAG AA |
| :--- | :--- | :--- | :--- | :---: | :--- |
| `--color-income-text` | Income Green | `#0B7A4B` | Pemasukan (`Masuk`), tab aktif `Masuk`/`Orang Berutang`, status unik/lunas | `5.39:1` | **Lulus AA** |
| `--color-income-bg` | Income Soft BG | `#E6F6EE` | Latar chip/badge/ikon pemasukan | — | Surface |
| `--color-expense-text` | Expense Red | `#C41E3A` | Pengeluaran (`Keluar`), tab aktif `Keluar`/`Utang Saya`, hapus, saldo kurang | `5.84:1` | **Lulus AA** |
| `--color-expense-bg` | Expense Soft BG | `#FCEBEF` | Latar chip/badge/ikon pengeluaran & peringatan bahaya | — | Surface |
| `--color-warning-text` | Warning Amber | `#945D00` | Peringatan anggaran, warna kategori duplikat, jatuh tempo, pending sync | `5.49:1` | **Lulus AA** |
| `--color-warning-bg` | Warning Soft BG | `#FEF6E4` | Latar banner peringatan / badge tertunda (border `#F5B82E`) | — | Surface |
| `--color-info-text` | Info Sync Blue | `#0E5A9C` | Label status Google Drive sync, transfer, informasi netral | `7.09:1` | **Lulus AA+** |
| `--color-info-bg` | Info Soft BG | `#E8F3FC` | Latar chip histori, pill status, tab aktif *Bottom Nav* | — | Surface |

### 2.3 Netral, Permukaan & Garis Batas

| Token CSS | Nama | HEX | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `--color-canvas` | Canvas BG | `#F2F7FB` | Latar belakang utama aplikasi & input field |
| `--color-surface-soft` | Soft Tint | `#E6F0F8` | Divider, latar tombol sekunder (`Batal`), track progress bar |
| `--color-border-subtle` | Border Subtle | `#D5E2EE` | Garis pemisah kartu, border floating dock & Bottom Nav |
| `--color-border-input` | Border Control | `#748DA6` | Garis tepi input/tombol kustom |
| `--color-text-muted` | Muted Text | `#4B647D` | Subjudul (`by Awanbeo`), label kolom, metadata |
| `--color-text-subtle` | Subtle Caption | `#56708A` | Caption, label tab pasif, *empty state*, timestamp |

### 2.4 Palet Warna Kategori (15 Swatch Kurasi + `Kustom`)
Pada `CategoriesView.vue`, pemilihan warna menggunakan grid 4 kolom berisi **15 warna kontras tinggi** (`#0A4D7A`, `#2B8CE8`, `#0E7490`, `#0D9488`, `#0B7A4B`, `#16A34A`, `#65A30D`, `#CA8A04`, `#EA580C`, `#C41E3A`, `#E11D48`, `#BE185D`, `#9333EA`, `#6366F1`, `#475569`) ditambah tombol **`Kustom`** (`<input type="color">`). Sistem otomatis memilih warna yang belum dipakai saat menambah kategori baru, menandai warna terpakai dengan badge **`Pakai`**, dan mencegah duplikat dengan tombol 1-tap **`Warna Lain`**.

### 2.5 Sistem 6 Tema Warna (`data-theme`)
Sejak **`v1.5.0`**, Cataty mendukung **6 tema warna** (`Samudra`, `Sakura`, `Rimba`, `Lavender`, `Grafit`, dan mode gelap **`Malam`**) yang dipilih melalui **`Lainnya → Preferensi Tampilan`** dan disimpan di `localStorage` (`cataty_theme`). Skrip sinkron CSP-safe [`public/theme-init.js`](../public/theme-init.js) mengaktifkan tema sebelum render pertama agar bebas FOUC; seluruh token semantik & spesifikasi palet lengkap tersedia di [`spesifikasi_sistem_tema_warna_cataty.md`](./spesifikasi_sistem_tema_warna_cataty.md).

---

## 3. Tipografi (Self-Hosted & Offline-First)

- **Font Tunggal:** `Outfit` (variable font `.woff2`) dibundel lokal via `@fontsource-variable/outfit` (zero CDN eksternal, lolos CSP `font-src 'self'`).
- **Angka Wajib Sejajar:** Semua nominal Rupiah, saldo, persentase, dan tanggal memakai `tabular-nums`.
- **Format Nominal IDR:** Pemisah ribuan titik (`.`), tanpa desimal (`,00` dilarang), spasi non-breaking antara `Rp` dan angka (`Rp 50.000`, `-Rp 15.000`, `+Rp 250.000`).

---

## 4. Layer Z-Index & Target Sentuh

- **Target Sentuh Minimum:** `44px × 44px` (`min-h-11` / `h-12` / `w-14 h-14`).
- **Anti Auto-Zoom iOS:** Input/select menggunakan `font-size: 1rem` (`16px`) pada `@media (pointer: coarse)`.

| Layer | Z-Index | Penggunaan |
| :--- | :---: | :--- |
| Base Content | `1` | Header, Hero Card, kartu `card-elevated` |
| Bottom Navigation | `30` | 5 tab navigasi tetap di bawah (`height: 64px` + `env(safe-area-inset-bottom)`) |
| Floating Dock & FAB | `30`–`35` | Pill slider/tab melayang & FAB `+` (`bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))]`; `z-[35]` pada `Laporan` & menu `Lainnya`) |
| Bottom Sheet / Modal | `50` | Form transaksi, modal akun, `AccountPickerSheet`, dialog konfirmasi |
| Toast Notification | `60` | Notifikasi cepat di atas dialog |
| Brand Splash Screen | Inline | `#cataty-splash` di `index.html`, *fade-out* setelah boot (`min 700ms`, `max 2500ms`) |

---

## 5. Spesifikasi Komponen Inti

### 5.1 Header Aplikasi & Brand Splash Screen
- **Header:** Tinggi `56px`, `bg-white/90 backdrop-blur-md`, *sticky*. Kiri: `src/assets/brand-mark.svg` (`40×40px`, `viewBox="96 100 320 310"`) + `Cataty` + `by Awanbeo`. **Tanpa badge versi.** Kanan: pill status Google Drive **kontekstual** (hanya muncul saat `Menyinkronkan...`, `Offline` dengan antrean, `Pending Sync`, `Perlu Sinkron` saat ada antrean, atau `Perlu Konfirmasi`).
- **Splash Screen:** Layar penuh `#0A4D7A` dengan logo buku ledger `Rp` vektor murni inline di `index.html`, mendukung *tap-to-skip* dan `prefers-reduced-motion`.

### 5.2 Unified Hero Card (Eksklusif Halaman `Transaksi`)
- Gradien Navy (`160deg, #0C588B 0%, #0A4D7A 62%, #083D61 100%`) dengan radial glow halus `#2B8CE8` (kanan atas) & `#F5B82E` (kiri bawah).
- Titik emas `#F5B82E` di samping `SALDO TERSEDIA` + tombol ikon mata (melipat/membuka `Total Aset` & `Net Worth` berlatar `bg-black/15`).
- Strip 3 kolom transparan `bg-black/15`: `Masuk` (`emerald-300`), `Keluar` (`rose-200`), `Selisih` (putih/`rose-200`).

### 5.3 Floating Docks per Tab
- **`Transaksi`:** Pill Slider Tanggal `< ... >` (`h-12`, titik `#F5B82E` bila `Hari ini`) + FAB `+` (`w-12 h-12`).
- **`Akun`:** FAB `+` (`w-12 h-12`, kanan bawah).
- **`Laporan`:** Dock 1 baris (`h-12`) — Slider Periode ramping `< Des 2026 >` sejajar dengan tombol teks bersih **`Bulanan`** (saat di `Bulanan`, tombol kanan menjadi **`Ringkasan`**). Tab `Anggaran` dipusatkan hanya di `Lainnya → Anggaran`.
- **`Utang`:** 2 tab pill **`Utang Saya | Orang Berutang`** (`h-12`, `#C41E3A` / `#0B7A4B`) + FAB `+` (`w-12 h-12`).
- **`Lainnya`:**
  - `Kategori`: 2 tab pill **`Pengeluaran | Pemasukan`** (`h-12`, `#C41E3A` / `#0B7A4B`) + FAB `+` (`w-12 h-12`).
  - `Merchant`, `Anggaran` *(di luar `<Transition>` pada `App.vue`)*, `Transaksi Berulang`: FAB `+` (`w-12 h-12`, kanan bawah).

### 5.4 Komponen Visual & Modal Bersama
- **`AccountPickerSheet.vue`:** Bottom Sheet pemilih akun di atas dock form — **Grid 3 kolom** default + tombol toggle **Grid ↔ Daftar bersaldo** + badge step (`1/2` / `2/2` untuk Transfer) + opsi `Tidak masuk kas` untuk Utang.
- **Donut Chart SVG (`ReportsView.vue`):** Lingkaran SVG murni (`stroke-dasharray`/`stroke-dashoffset`), **seluruh area grafik dapat ditap** untuk berganti `Pengeluaran ↔ Pemasukan` dengan teks panduan tipis di bawahnya (tanpa pill toggle).
- **Modal Akun Terpadu (`AccountsView.vue`):** Setengah layar (`h-[62dvh]`/`h-[64dvh]`), 3 zona: Info & Saldo → 3 tombol sejajar **`Sesuaikan | Edit | Arsipkan`** → Riwayat Transaksi *scrollable lazy load* dengan *tap-to-expand* `Edit`/`Hapus`.
- **Footer:** Hanya muncul di menu utama **`Lainnya`** (versi, tombol **`Cek pembaruan`**, Awanbeo, Kebijakan Privasi, Syarat & Ketentuan).

---

## 6. Spesifikasi Aset Ikon & Social Preview

| File | Dimensi | Latar | Catatan Teknis |
| :--- | :---: | :--- | :--- |
| `src/assets/brand-mark.svg` | vektor `512×512` | Transparan | Ikon merek di header aplikasi (ES-imported) |
| `public/favicon.svg` | vektor `512×512` | `#0A4D7A` (`rx="112"`) | Ikon tab browser |
| `public/apple-touch-icon.png` | `180×180` | Full-bleed `#0A4D7A` | Tanpa border radius |
| `public/pwa-192x192.png` | `192×192` | Full-bleed `#0A4D7A` | `purpose: "any"` |
| `public/pwa-512x512.png` | `512×512` | Full-bleed `#0A4D7A` | Terpisah `any` dan `maskable` di `vite.config.js` |
| `public/oauth-logo-120x120.png` | `120×120` | Full-bleed `#0A4D7A` | Verifikasi layar izin Google OAuth |
| `public/og-image.png` | `1200×630` | Gradien Navy | Pratinjau tautan sosial |
