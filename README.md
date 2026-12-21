# Cataty

Aplikasi pencatatan keuangan pribadi (*Personal Finance Tracker*) yang **offline-first**, ringan, cepat di ponsel, **zero-cost**, dan dilengkapi pencadangan otomatis ke Google Drive pribadi.

---

## Ringkasan Fitur Utama

- **100% Offline-First PWA:** Berjalan instan tanpa internet menggunakan IndexedDB (`Dexie.js`), dapat di-install ke *home screen* HP/desktop.
- **Ledger-First & Akurat:** Saldo akun tidak pernah diedit manual; seluruh saldo dihitung dari saldo awal + pemasukan - pengeluaran + transfer +/- penyesuaian (*reconcile*).
- **Available Balance vs Total Aset vs Net Worth:** Pisahkan uang siap pakai harian dari tabungan, dana darurat, dan investasi.
- **Single-Item & Multi-Item Expense:** Pecah satu struk belanja dari satu *merchant* ke beberapa kategori berbeda.
- **Kategori & Merchant Terpisah:** Mendukung subkategori dan *auto-fill* pintar berbasis histori judul transaksi.
- **Modul Keuangan Lengkap:** Reconcile Saldo, Piutang/Talangan, Utang/Pinjaman (pisah pokok & bunga), Anggaran (*Budget*), dan Transaksi Berulang (*Recurring*).
- **Pencadangan Zero-Cost:** Smart debounced auto-backup ke **Google Drive** pribadi (`cataty-backup.json`) serta Export/Import **JSON** dan **CSV**.

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| Frontend Framework | Vue 3 (`^3.5`) |
| Build Tool | Vite (`^8.x`) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Icons | `@lucide/vue` |
| Local Database | IndexedDB via `dexie` (`^4.x`) |
| PWA | `vite-plugin-pwa` (Workbox) |
| Cloud Backup | Google Identity Services (GIS) + Google Drive API v3 (`drive.file`) |
| Testing | Vitest + `fake-indexeddb` + `happy-dom` + `@vue/test-utils` |
| Hosting | Cloudflare Pages (Static SPA, Rp0/bulan) |

---

## Struktur Dokumentasi

Seluruh spesifikasi produk dan teknis tersimpan di direktori [`docs/`](./docs/):

1. **[PRD Cataty](./docs/PRD.md)** — Spesifikasi produk (v2.1, sinkron dengan `v1.2.11`), aturan bisnis, panduan klasifikasi, kategori Bahasa Indonesia, *financial invariants*, *acceptance criteria*, dan skenario uji referensi.
2. **[Arsitektur & Skema Database](./docs/ARCHITECTURE_AND_DB.md)** — Arsitektur sistem, skema tabel Dexie/IndexedDB, formula *ledger engine*, strategi PWA offline, dan alur *smart auto-backup* Google Drive.
3. **[Design System](./docs/DESIGN_SYSTEM.md)** — Palet warna, tipografi, token UI, komponen inti, dan prinsip *mobile-first*.
4. **[Sitemap & Alur Pengguna](./docs/SITEMAP_AND_FLOWS.md)** — Peta navigasi, inventaris layar, dan alur interaksi utama.

---

## Panduan Pengembangan & Deployment

```bash
# Install dependencies
npm install

# Jalankan server development
npm run dev

# Jalankan unit & integration tests (financial invariants)
npm test

# Build production untuk Cloudflare Pages
npm run build
```

### Konfigurasi Environment (`.env`)
```env
VITE_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
VITE_SITE_URL=https://cataty.awanbeo.my.id
```
Pastikan origin aplikasi (localhost, `https://cataty.awanbeo.my.id`, dan domain `*.pages.dev`) terdaftar pada **Authorized JavaScript Origins** di Google Cloud Console dengan scope non-sensitive `https://www.googleapis.com/auth/drive.file` dan `https://www.googleapis.com/auth/userinfo.email`.
