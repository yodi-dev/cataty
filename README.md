# Cataty

Aplikasi pencatatan keuangan pribadi (*Personal Finance Tracker*) oleh **Awanbeo** yang **offline-first**, ringan, cepat di ponsel, **zero-cost**, dan dilengkapi pencadangan otomatis ke Google Drive pribadi.

> **Versi Terkini:** `v1.6.0` — lihat [CHANGELOG.md](./CHANGELOG.md)

---

## Ringkasan Fitur Utama

- **100% Offline-First PWA, 6 Tema Warna & Preferensi Tampilan:** Berjalan instan tanpa internet menggunakan IndexedDB (`Dexie.js`), dapat di-install ke *home screen* HP/desktop, dilengkapi *splash screen* Navy instan, pembaruan aplikasi *in-app*, **6 tema warna termasuk Dark Mode `Malam`**, serta toggle **Format Ringkas (`k/jt/M`)** & **Sembunyikan `Rp`**.
- **UX Konsisten *Info di Atas, Kontrol Floating di Bawah*:** 5 tab langsung (**`Transaksi | Akun | Laporan | Utang | Lainnya`**) dengan navigasi *swipe* horizontal terproteksi (aman dari *edge gesture* iOS) dan seluruh form/picker di dalam **Bottom Sheet**.
- **Ledger-First & Akurat:** Saldo akun tidak pernah diedit manual; seluruh saldo dihitung dari saldo awal + pemasukan - pengeluaran + transfer +/- penyesuaian (*Sesuaikan Saldo* / reconcile).
- **Saldo Tersedia vs Total Aset vs Net Worth:** Pisahkan uang siap pakai harian dari tabungan, dana darurat, dan investasi — dilengkapi lipatan privasi (ikon mata) pada Hero Card `Transaksi`.
- **Input Transaksi *Speed-First*:** Picker akun bersama **Grid 3 kolom ↔ Daftar bersaldo** terurut otomatis berdasarkan akun paling sering dipakai (`sortAccountsByUsage`), autofocus nominal, tab jenis 3 kolom floating di bawah, rekomendasi histori *auto-fill*, serta dukungan **Single-Item & Multi-Item**.
- **Laporan Visual Ringan (Zero Library):** Donut Chart SVG murni (ketuk area grafik untuk berganti `Pengeluaran ↔ Pemasukan`), Bottom Sheet rincian kategori *lazy load*, tren 6 bulan interaktif, serta **Rekap Arus Saldo Bulanan** (`Saldo Awal` → `Saldo Akhir`).
- **Modul Keuangan Lengkap:** Sesuaikan Saldo (*reconcile*), Utang & Pinjaman terpadu (`Utang Saya` & `Orang Berutang`, pisah pokok & bunga), Anggaran (*Budget* bulanan), Transaksi Berulang (*Recurring* harian/mingguan/bulanan/tahunan), Merchant, serta Kategori dengan **palet 15 warna visual anti-duplikat** + tombol `Kustom`.
- **Pencadangan Zero-Cost:** Smart debounced auto-backup ke **Google Drive** pribadi (`cataty-backup.json`) dengan dukungan **OAuth 2.0 Redirect Mode** (untuk PWA *standalone*), penjaga konflik, riwayat versi, serta Export/Import **JSON** dan **CSV**.

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| Frontend Framework | Vue 3 (`^3.5`) |
| Build Tool | Vite (`^8.x`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) + `@fontsource-variable/outfit` (self-hosted `.woff2`) |
| Icons | `@lucide/vue` |
| Local Database | IndexedDB via `dexie` (`^4.x`) |
| PWA | `vite-plugin-pwa` (Workbox, `registerType: 'prompt'`) |
| Cloud Backup | Google Identity Services (GIS, Popup + Redirect Mode) + Google Drive API v3 (`drive.file`) |
| Testing | Vitest + `fake-indexeddb` + `happy-dom` + `@vue/test-utils` (`92` test) |
| Hosting | Cloudflare Pages (Static SPA, Rp0/bulan) |

---

## Struktur Dokumentasi

Seluruh spesifikasi produk, arsitektur, dan identitas visual tersimpan di direktori [`docs/`](./docs/):

1. **[PRD Cataty](./docs/PRD.md)** — Spesifikasi produk (v2.2, sinkron dengan `v1.4.2`), aturan bisnis, panduan klasifikasi, kategori Bahasa Indonesia, *financial invariants*, *acceptance criteria*, dan skenario uji referensi.
2. **[Arsitektur & Skema Database](./docs/ARCHITECTURE_AND_DB.md)** — Arsitektur sistem, skema tabel Dexie/IndexedDB, formula *ledger engine*, navigasi *swipe*, strategi PWA update *in-app*, dan alur OAuth/sync Google Drive.
3. **[Design System](./docs/DESIGN_SYSTEM.md)** — Brand Kit `Cataty by Awanbeo`, palet warna & audit kontras WCAG AA, tipografi `Outfit` lokal, *floating bottom dock*, palet warna kategori, komponen inti, dan spesifikasi aset ikon.
4. **[Sitemap & Alur Pengguna](./docs/SITEMAP_AND_FLOWS.md)** — Peta navigasi 5 tab, inventaris layar terkini, dan alur interaksi utama.

---

## Panduan Pengembangan & Deployment

```bash
# Install dependencies
npm install

# Jalankan server development
npm run dev

# Jalankan unit & integration tests (92 tests: ledger invariants, DB, sync, theme, format, keypad, onboarding, UI flows)
npm test

# Build production untuk Cloudflare Pages
npm run build
```

### Konfigurasi Environment (`.env`)
```env
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
VITE_SITE_URL=https://cataty.awanbeo.my.id
```
Pastikan origin aplikasi (localhost, `https://cataty.awanbeo.my.id`, dan domain `*.pages.dev`) terdaftar pada **Authorized JavaScript Origins** *dan* **Authorized Redirect URIs** (untuk mode redirect PWA *standalone*) di Google Cloud Console dengan scope non-sensitive `https://www.googleapis.com/auth/drive.file` dan `https://www.googleapis.com/auth/userinfo.email`.
