# Changelog

Semua perubahan penting pada proyek **Cataty** dicatat di file ini mengikuti standar [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan [Semantic Versioning](https://semver.org/).

## Konvensi Versioning
- **MAJOR (`X.0.0`):** Perubahan arsitektur besar atau perubahan skema database yang tidak kompatibel mundur.
- **MINOR (`0.X.0`):** Penambahan fitur baru per fase (Ledger, Multi-item, Reconcile, Piutang/Utang, Budget, Google Drive Backup).
- **PATCH (`0.0.X`):** Perbaikan bug, penyempurnaan UI/UX, atau pembaruan dokumentasi.

---

## [Unreleased]

### Added
- [README.md](README.md): Ringkasan proyek, *tech stack* (Vue 3 + Vite + Tailwind v4 + Dexie + PWA + Cloudflare Pages), dan panduan pengembangan.
- [docs/PRD.md](docs/PRD.md): Spesifikasi produk **Cataty v2.0** (full Bahasa Indonesia, offline-first, modul keuangan lengkap).
- [docs/ARCHITECTURE_AND_DB.md](docs/ARCHITECTURE_AND_DB.md): Arsitektur Local-First PWA, skema 12 tabel IndexedDB (`Dexie.js`), formula ledger, dan strategi *Smart Debounced Auto-Backup* Google Drive.
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md): Sistem desain tema **"Biru Langit & Awan"** (*Sky & Cloud Minimalism*) berbasis standar `ui-ux-pro-max`.
- [docs/SITEMAP_AND_FLOWS.md](docs/SITEMAP_AND_FLOWS.md): Peta navigasi dan alur pengguna utama.
- `.gitignore` dan `CHANGELOG.md` untuk manajemen versi (*SemVer*) serta repositori Git (`main`).
