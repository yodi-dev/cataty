# Changelog

Semua perubahan penting pada proyek **Cataty** dicatat di file ini mengikuti standar [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/).

## Konvensi Versioning
- **MAJOR (`X.0.0`):** Perubahan arsitektur besar atau perubahan skema database yang tidak kompatibel mundur.
- **MINOR (`0.X.0`):** Penambahan fitur baru per fase (Ledger, Multi-item, Reconcile, Piutang/Utang, Budget, Google Drive Backup).
- **PATCH (`0.0.X`):** Perbaikan bug, penyempurnaan UI/UX, atau pembaruan dokumentasi.

---

## [0.1.0] - 2026-12-08

### Added
- **Fase 0 — Scaffold & Foundation:**
  - Konfigurasi proyek Vue 3 (`^3.5.42`), Vite (`^8.x`), Tailwind CSS v4 (`@tailwindcss/vite`), Dexie (`^4.4.6`), `@lucide/vue`, `vite-plugin-pwa`, dan Vitest (`happy-dom`, `fake-indexeddb`, `@vue/test-utils`).
  - App Shell *mobile-first* dengan tema **"Biru Langit & Awan"** di [src/style.css](src/style.css) dan [src/App.vue](src/App.vue) (Top Bar, kartu hero *Available Balance*, Quick Actions, dan Bottom Navigation + FAB `+ Catat`).
  - Konfigurasi PWA (`manifest.webmanifest` & Service Worker Workbox) serta ikon SVG [public/favicon.svg](public/favicon.svg).
  - Baseline unit test [src/__tests__/app.test.js](src/__tests__/app.test.js).
- Dokumentasi awal: [README.md](README.md), [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE_AND_DB.md](docs/ARCHITECTURE_AND_DB.md), [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), dan [docs/SITEMAP_AND_FLOWS.md](docs/SITEMAP_AND_FLOWS.md).
