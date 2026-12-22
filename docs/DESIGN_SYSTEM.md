# Design System — Cataty by Awanbeo (v1.3.0)

Pedoman resmi identitas visual, token desain, tipografi, komponen antarmuka, dan aset ikon untuk aplikasi web **Cataty by Awanbeo**.

- **Aset sumber merek:** [`docs/brand/`](./brand/)
  - `brand-guidelines.jpeg` — papan panduan visual & warna
  - `brand-mockup.jpeg` — contoh penerapan merek di perangkat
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

### Prinsip Tata Letak Inti: *Info di Atas, Kontrol di Bawah*
1. **Zona Atas (Baca Cepat):** Header bersih + Unified Hero Card untuk melihat kondisi saldo dan ringkasan harian tanpa perlu *scroll*.
2. **Zona Tengah (Ledger):** Daftar transaksi harian yang bersih, padat informasi, dan cepat dipindai.
3. **Zona Bawah (Jangkauan Ibu Jari):** *Floating dock* (slider tanggal sejajar dengan FAB `+`) di atas *Bottom Navigation* 5 tab.

---

## 2. Sistem Warna & Audit Kontras (WCAG 2.1 AA)

Semua warna teks isi dan nominal keuangan wajib memenuhi kontras **>= 4.5:1** terhadap latar putih (`#FFFFFF`) maupun kanvas aplikasi (`#F2F7FB`). Elemen UI/ikon non-teks wajib **>= 3.0:1**.

### 2.1 Palet Inti (Brand Core)

| Token CSS | Nama | HEX | Fungsi Utama | Kontras vs `#FFFFFF` | Kontras vs `#F2F7FB` | Status WCAG AA |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `--color-brand-navy` | Primary Navy | `#0A4D7A` | Hero Card, FAB `+`, tombol utama, ikon PWA full-bleed | `8.92:1` | `8.27:1` | **Lulus AAA** |
| `--color-brand-navy-hover` | Navy Pressed | `#083D61` | State `:active` / `:hover` tombol utama & FAB | `11.35:1` | `10.52:1` | **Lulus AAA** |
| `--color-brand-blue` | Accent Blue | `#2B8CE8` | Aksen grafis, sampul logo, indikator fokus/progress bar | `3.49:1` | `3.24:1` | **UI / Teks Besar (>= 3:1)** |
| `--color-brand-link` | Active Link Blue | `#1565C0` | Teks tautan, label tab aktif, tombol teks di atas terang | `5.75:1` | `5.33:1` | **Lulus AA** |
| `--color-brand-gold` | Coin Gold | `#F5B82E` | Koin `Rp` pada logo, aksen visual di atas Navy, highlight ikon | `1.78:1` | `1.65:1` | **Hanya di atas Navy (`5.00:1`)** |
| `--color-text-primary` | Dark Text | `#0B2545` | Judul, nominal utama, nama transaksi, teks di atas Gold (`8.63:1`) | `15.39:1` | `14.27:1` | **Lulus AAA** |
| `--color-surface-card` | Pure White | `#FFFFFF` | Latar kartu, strip ringkasan, modal/bottom sheet, teks di atas Navy (`8.92:1`) | `1.00:1` | `1.08:1` | **Lulus AAA (on Navy)** |

> **Aturan Khusus Coin Gold (`#F5B82E`):**
> - **BOLEH:** Sebagai ikon/badge/teks di atas `#0A4D7A` (kontras `5.00:1` — Lulus AA), atau sebagai latar badge dengan teks `#0B2545` (kontras `8.63:1` — Lulus AAA).
> - **DILARANG:** Dipakai sebagai warna teks di atas `#FFFFFF` (`1.78:1`) atau `#F2F7FB` (`1.65:1`). Untuk teks peringatan di atas latar terang, selalu gunakan `--color-warning-text` (`#945D00`).

### 2.2 Warna Semantik Keuangan

| Token CSS | Nama | HEX | Fungsi Utama | vs `#FFFFFF` | vs `#F2F7FB` | vs Soft BG | Status WCAG AA |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| `--color-income-text` | Income Green | `#0B7A4B` | Nominal Pemasukan (`Masuk`), selisih positif, status sinkron berhasil | `5.39:1` | `4.99:1` | `4.82:1` | **Lulus AA** |
| `--color-income-bg` | Income Soft BG | `#E6F6EE` | Latar chip/badge/ikon kategori pemasukan | — | — | — | Surface |
| `--color-expense-text` | Expense Red | `#C41E3A` | Nominal Pengeluaran (`Keluar`), selisih negatif, aksi hapus, utang jatuh tempo | `5.84:1` | `5.42:1` | `5.08:1` | **Lulus AA** |
| `--color-expense-bg` | Expense Soft BG | `#FCEBEF` | Latar chip/badge/ikon pengeluaran & peringatan bahaya | — | — | — | Surface |
| `--color-warning-text` | Warning Amber | `#945D00` | Peringatan anggaran mendekati batas, sync tertunda, pengingat jatuh tempo | `5.49:1` | `5.09:1` | `5.10:1` | **Lulus AA** |
| `--color-warning-bg` | Warning Soft BG | `#FEF6E4` | Latar banner peringatan / badge status tertunda (berpasangan dengan border `#F5B82E`) | — | — | — | Surface |
| `--color-info-text` | Info Sync Blue | `#0E5A9C` | Label status *Offline Ready* / Google Drive sync, informasi netral | `7.09:1` | `6.58:1` | `6.30:1` | **Lulus AA+** |
| `--color-info-bg` | Info Soft BG | `#E8F3FC` | Latar pill status sinkronisasi & tab aktif *Bottom Nav* | — | — | — | Surface |

### 2.3 Netral, Permukaan & Garis Batas

| Token CSS | Nama | HEX | Fungsi Utama | Kontras vs `#FFFFFF` | Kontras vs `#F2F7FB` | Status WCAG |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `--color-canvas` | Canvas BG | `#F2F7FB` | Latar belakang utama aplikasi (dingin, lembut, selaras Navy) | `1.08:1` | — | Surface |
| `--color-surface-soft` | Soft Tint | `#E6F0F8` | Latar tombol sekunder, chip pasif, hover row | `1.15:1` | `1.07:1` | Surface |
| `--color-border-subtle` | Border Subtle | `#D5E2EE` | Garis pemisah kartu, divider vertikal strip 3 kolom, garis *Bottom Nav* | `1.32:1` | `1.22:1` | Dekoratif |
| `--color-border-input` | Border Control | `#748DA6` | Garis tepi input form, checkbox, radio, dan kontrol interaktif | `3.44:1` | `3.19:1` | **Lulus AA UI (>= 3:1)** |
| `--color-text-muted` | Muted Text | `#4B647D` | Subjudul (`by Awanbeo`), label kolom (`Masuk/Keluar/Selisih`), metadata transaksi | `6.14:1` | `5.70:1` | **Lulus AA** |
| `--color-text-subtle` | Subtle Caption | `#56708A` | Label tab *Bottom Nav* tidak aktif, teks *empty state*, timestamp | `5.15:1` | `4.77:1` | **Lulus AA** |

---

## 3. Tipografi (Self-Hosted & Offline-First)

- **Font Keluarga Tunggal:** `Outfit` (variable font `.woff2`) dibundel lokal melalui `@fontsource-variable/outfit` (diimpor di `src/main.js` dan otomatis di-*precache* oleh Workbox) agar **100% bebas request eksternal**, bekerja penuh saat offline, dan lolos **Content Security Policy (CSP)** ketat (`font-src 'self'`).
- **Aturan Wajib Angka:** Seluruh angka nominal Rupiah, saldo, persentase anggaran, dan tanggal wajib memakai `font-variant-numeric: tabular-nums;` agar kolom angka sejajar vertikal dan tidak "melompat" saat berganti tanggal.

```css
body {
  font-family: 'Outfit Variable', 'Outfit', system-ui, -apple-system, 'Segoe UI', sans-serif;
  color: var(--color-text-primary);
  background-color: var(--color-canvas);
  -webkit-font-smoothing: antialiased;
}
```

### Skala Tipografi (Patokan Mobile `375px`)

| Peran | Ukuran | Bobot | Line-Height | Tracking | Contoh Penggunaan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Hero Balance** | `28px` | `700` (Bold) | `1.15` | `-0.02em` | Nominal `Available Balance` (`Rp 12.450.000`) |
| **Brand Title** | `18px` | `700` (Bold) | `1.1` | `-0.02em` | Teks `Cataty` di Header |
| **Section / Sheet Title** | `16px` | `600` (SemiBold) | `1.3` | `-0.01em` | Judul halaman, judul *Bottom Sheet*, empty state |
| **Body / Ledger Primary** | `14px` | `500`–`600` | `1.35` | `0` | Nama kategori/merchant, nominal baris transaksi, slider tanggal |
| **Strip Value (3-Col)** | `14px` | `700` (Bold) | `1.2` | `-0.01em` | Nominal `Masuk`, `Keluar`, `Selisih` di Hero Card |
| **Secondary / Meta** | `12px` | `400`–`500` | `1.4` | `0` | `by Awanbeo`, catatan transaksi, akun asal, pill Google Drive |
| **Micro Label / Tab** | `11px` | `600` (SemiBold) | `1.2` | `+0.04em` (caps) / `0` | `AVAILABLE BALANCE`, label 5 tab *Bottom Nav* |

### Aturan Format Nominal IDR
- Gunakan pemisah ribuan titik (`.`), tanpa desimal (`,00` dilarang).
- Spasi non-breaking (`\u00A0`) antara `Rp` dan angka: `Rp 50.000`, `-Rp 15.000`, `+Rp 250.000`.

---

## 4. Spacing, Radius, Shadow & Z-Index

- **Grid Dasar:** Kelipatan `4px` (`4, 8, 12, 16, 20, 24`).
- **Padding Horizontal Layar (`375px`):** `16px` kiri-kanan (lebar konten efektif `343px`).
- **Target Sentuh Minimum:** `44px × 44px` untuk semua tombol interaktif (panah slider tanggal `<` `>`, ikon mata, FAB, tab navigasi, tombol aksi).

| Layer | Z-Index | Penggunaan |
| :--- | :---: | :--- |
| Base Content | `1` | Header, Hero Card, daftar transaksi |
| Bottom Navigation | `30` | 5 tab navigasi tetap di bawah (`height: 64px` + `env(safe-area-inset-bottom)`) |
| Floating Dock & FAB | `30` | Pill slider tanggal & FAB `+` melayang di atas Bottom Nav |
| Backdrop / Scrim | `40` | Lapisan gelap `rgba(11, 37, 69, 0.45)` saat Bottom Sheet terbuka |
| Bottom Sheet / Modal | `50` | Form transaksi, aksi akun, konfirmasi ekspor/hapus |
| Toast / Offline Banner | `60` | Notifikasi cepat (`Tersimpan offline`, `Sinkronisasi selesai`) |

---

## 5. Spesifikasi Komponen Inti

### 5.1 Header Aplikasi
- **Tinggi:** `56px`, latar putih transparan halus (`bg-white/90 backdrop-blur-md`), *sticky* di atas dengan border `#D5E2EE`.
- **Kiri:** Ikon buku ledger transparan `src/assets/brand-mark.svg` (`40px × 40px`, *viewBox* rapat `96 100 320 310` agar proporsional di samping tipografi, tanpa kotak awan agar tidak tertukar dengan status sinkronisasi Google Drive) + blok teks `Cataty` (`18px Bold #0B2545`) dan `by Awanbeo` (`11px Medium #4B647D`). **Tanpa badge versi.**
- **Kanan:** Pill Status Sinkronisasi Google Drive **kontekstual** — hanya muncul saat sedang menyinkronkan (`Menyinkronkan...`) atau membutuhkan tindakan/perhatian (`Offline` saat terhubung Drive, `Pending Sync`, `Perlu Sinkron`, `Perlu Konfirmasi`). Saat kondisi aman/normal (`Tersinkron` atau belum terhubung Drive), header kanan tampil bersih.

### 5.2 Unified Hero Card (Halaman Transaksi)
- **Wadah Utama:** Gradien Navy (`160deg, #0C588B 0%, #0A4D7A 65%, #083D61 100%`), radius `16px–20px`, padding `16px`, shadow `--shadow-hero`.
- **Baris Atas:** Label `SALDO TERSEDIA` (`11px Medium #CBE2F4`, uppercase, tracking `+0.06em`) di kiri + tombol ikon mata (`44px × 44px`, ikon `#FFFFFF`) di kanan.
- **Nominal Utama:** `Saldo Tersedia` (`2xl–3xl Bold #FFFFFF`, `tabular-nums`).
- **Lipatan Ekspansi (`Total Aset` & `Net Worth` — Default Terlipat):** Ikon mata melipat/membuka panel `Total Aset` dan `Net Worth` secara bersih (tanpa teks sensor `Rp ••••••`) dengan panel transparan gelap (`bg-black/15`) sehingga ruang layar utama tetap lega dan privat secara bawaan.
- **Strip Transparan 3 Kolom (Hari Terpilih):** Wadah `bg-black/15` serasi dengan lipatan `Total Aset` & `Net Worth`, radius `12px–14px`, grid `repeat(3, 1fr)` dengan divider vertikal `white/15`:
  - `Masuk`: label `#CBE2F4`, nominal `emerald-300` (kontras tinggi di atas Navy).
  - `Keluar`: label `#CBE2F4`, nominal `rose-200`.
  - `Selisih`: label `#CBE2F4`, nominal putih (nol/positif) atau `rose-200` (negatif).

### 5.3 Floating Dock (Date Slider + FAB `+`)
- **Posisi:** Fixed di atas Bottom Nav (`bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))]`), memberi jarak napas yang jelas agar tampak melayang.
- **Pill Slider Tanggal:** Tinggi `56px` (`h-14`), latar `#FFFFFF/95`, radius penuh, border `#D5E2EE`, shadow `--shadow-dock`.
- **FAB `+`:** Lingkaran `56px × 56px` (`w-14 h-14`), latar `#0A4D7A` (`:hover` / `:active` `#083D61`), ikon `+` putih `24px`, shadow `--shadow-fab`.

### 5.4 Bottom Navigation (5 Tab)
- **Tab:** `Transaksi | Akun | Laporan | Utang | Lainnya`.
- **Tab Aktif:** Pill kapsul lembut `#E8F3FC`, ikon & label `#0A4D7A` (`font-semibold`).
- **Tab Pasif:** Ikon & label `#56708A` (`font-medium`, kontras `5.15:1` — Lulus AA).

### 5.5 Halaman Lain
- **Akun:** Baris kompak 1 baris per akun + ringkasan saldo aktif/available/non-available; tap baris membuka bottom sheet aksi cepat.
- **Utang & Piutang:** Baris kompak untuk catatan aktif + bagian `Sudah Lunas (N)` terlipat default.
- **Lainnya:** Menu pengaturan & data master + **Footer** aplikasi (versi, tautan Awanbeo, Kebijakan Privasi, Syarat & Ketentuan) hanya tampil di menu utama `Lainnya`.

---

## 6. Spesifikasi Aset Ikon & Social Preview

| File | Dimensi | Latar | Catatan Teknis |
| :--- | :---: | :--- | :--- |
| `src/assets/brand-mark.svg` | vektor `512×512` | Transparan | Ikon merek di header aplikasi (tidak memakai ikon awan) |
| `public/favicon.svg` | vektor `512×512` | `#0A4D7A` (`rx="112"`) | Ikon buku `Rp` jalur vektor murni |
| `public/apple-touch-icon.png` | `180×180` | Full-bleed `#0A4D7A` | Tanpa border radius (iOS memotong otomatis) |
| `public/pwa-192x192.png` | `192×192` | Full-bleed `#0A4D7A` | `purpose: "any"` di `manifest.webmanifest` |
| `public/pwa-512x512.png` | `512×512` | Full-bleed `#0A4D7A` | Didaftarkan **terpisah** sebagai `purpose: "any"` dan `purpose: "maskable"` di `vite.config.js` |
| `public/oauth-logo-120x120.png` | `120×120` | Full-bleed `#0A4D7A` | Untuk verifikasi layar izin Google Drive OAuth |
| `public/og-image.png` | `1200×630` | `#0A4D7A` gradien Navy | Logo ledger `Rp` + `Cataty by Awanbeo` + tagline singkat |

> **Catatan Build Workbox:** `vite.config.js` menjaga `includeManifestIcons: false` agar ikon manifest tidak tercatat ganda di `dist/sw.js`.

---

## 7. Do's & Don'ts

### Do's
- **Selalu** pakai `Outfit` lokal (`@fontsource-variable/outfit`) dan `tabular-nums` pada setiap angka.
- **Selalu** uji kontras teks baru minimal `4.5:1` di atas `#FFFFFF` dan `#F2F7FB`.
- **Selalu** jaga margin aman 80% untuk aset ikon PWA *maskable*.
- **Selalu** gunakan Bahasa Indonesia yang singkat, langsung ke aksi, dan konsisten.

### Don'ts
- **Jangan** memakai `#F5B82E` (Coin Gold) sebagai warna teks di atas latar putih/terang.
- **Jangan** memakai `#2B8CE8` (Accent Blue) untuk teks paragraf atau label kecil di atas putih; gunakan `#1565C0` atau `#0A4D7A`.
- **Jangan** menampilkan badge versi (`v1.3.0`) di header utama — tempatkan hanya di Footer halaman `Lainnya`.
- **Jangan** memakai ikon awan polos sebagai logo merek agar tidak tertukar dengan pill status sinkronisasi Google Drive.
- **Jangan** menampilkan desimal `,00` pada mata uang IDR atau memuat font dari CDN eksternal yang melanggar prinsip *Offline-First* & CSP.
