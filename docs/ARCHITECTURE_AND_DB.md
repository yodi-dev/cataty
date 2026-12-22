# Arsitektur Sistem & Skema Database — Cataty

Dokumen ini mendefinisikan arsitektur teknis **Cataty v1.4.2** berbasis **Local-First PWA** (Vue 3 + Vite + Dexie/IndexedDB + Google Drive Backup + Cloudflare Pages) dengan biaya infrastruktur **Rp0**.

---

## 1. Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart TB
  subgraph Client["Perangkat Pengguna (Mobile-First Offline-First PWA)"]
    Splash["Brand Splash Inline\n(index.html #cataty-splash)"]
    UI["Vue 3 + Tailwind CSS v4\n(Bottom Sheets, Floating Docks, Tab Swipe)"]
    SW["Service Worker (Workbox)\nregisterType: 'prompt' + In-App Update"]
    Engine["Ledger Engine\n(Pure JS Functions & Invariants)"]
    DB[("IndexedDB via Dexie.js\nSingle Source of Truth")]
    Splash -.-> UI
    UI --> Engine
    Engine <--> DB
    UI -.-> SW
  end

  subgraph Cloud["Layanan Gratis (Rp0)"]
    CF["Cloudflare Pages\n(Static Hosting + _headers CSP/Cache-Control)"]
    GIS["Google Identity Services\n(OAuth2 Popup & Redirect Mode)"]
    GDrive[("Google Drive Pribadi\ncataty-backup.json")]
  end

  CF -- "Load App Shell" --> SW
  UI -- "Login Backup (Opsional)" --> GIS
  UI -- "Smart Debounced Auto-Backup\n& Manual Sync/Restore" --> GDrive
```

---

## 2. Prinsip Arsitektur

1. **Local-First, Zero-Latency:** Seluruh operasi baca/tulis terjadi langsung di **IndexedDB** melalui **Dexie.js**. Font `Outfit` di-*self-host* lewat `@fontsource-variable/outfit` (zero external CDN).
2. **Atomic Ledger Operations:** Setiap pembuatan, pengubahan, atau penghapusan transaksi (termasuk *multi-item*, pembayaran piutang, cicilan utang, dan *Sesuaikan Saldo*) dibungkus dalam `db.transaction('rw', [...tables], async () => { ... })`.
3. **Pure Ledger Engine (`src/utils/ledgerEngine.js`):** Seluruh perhitungan saldo akun, `Saldo Tersedia`, `Total Aset`, `Net Worth`, `computeMonthlyBalanceStatement()`, `sortAccountsByUsage()`, dan validasi *invariant* dipisahkan dari komponen Vue agar 100% dapat diuji dengan **Vitest + `fake-indexeddb`**.
4. **Composable Terfokus (`src/composables/`):**
   - `useCatatyDB.js` — operasi atomik IndexedDB & reaktivitas state.
   - `useGoogleDrive.js` — OAuth 2.0 (Popup + Redirect Mode), debounced auto-backup, conflict guard, dan riwayat versi.
   - `useClock.js` — tanggal/bulan `Asia/Jakarta` dengan rollover otomatis tengah malam.
   - `useModalBehavior.js` — tutup modal/Bottom Sheet via `Escape` dan backdrop click.
   - `usePwaUpdate.js` — deteksi & penerapan pembaruan Service Worker *in-app* anti-stale.
   - `useTabSwipe.js` — navigasi *swipe* horizontal antar 5 tab utama dengan guard tepi layar iOS (`<=28px`), rasio sudut, dan status modal/sub-view.
5. **Komponen Bersama (`src/components/`):**
   - `AccountPickerSheet.vue` — Bottom Sheet pemilih akun (**Grid 3 kolom** default + toggle **Daftar bersaldo**, mendukung `allowEmpty` dan `stepLabel` `1/2` → `2/2`).
   - `CurrencyInput.vue` — input nominal integer IDR dengan format ribuan real-time (`inputmode="numeric"`).
   - `TransactionFormModal.vue` — form transaksi bersama (dipakai di `Transaksi` dan edit inline riwayat `Akun`).
6. **Nominal Integer IDR:** Semua uang disimpan sebagai integer Rupiah (tanpa koma/floating point).

---

## 3. Skema Database Lokal (`CatatyDB` — Dexie.js)

### 3.1 Daftar Tabel & Index Dexie

```js
db.version(1).stores({
  accounts: 'id, name, type, include_in_available_balance, show_balance_on_dashboard, is_active, created_at',
  categories: 'id, name, type, parent_id, is_system, is_active',
  merchants: 'id, name, is_active',
  transactions: 'id, type, title, transaction_date, account_id, from_account_id, to_account_id, merchant_id, source_type, source_id, deleted_at, created_at',
  transaction_items: 'id, transaction_id, category_id',
  reconciliations: 'id, account_id, transaction_id, reconciled_at',
  receivables: 'id, person_name, account_id, status, due_date, created_at',
  receivable_payments: 'id, receivable_id, account_id, transaction_id, paid_at',
  debts: 'id, lender_name, account_id, status, due_date, created_at',
  debt_payments: 'id, debt_id, account_id, transaction_id, paid_at',
  budgets: 'id, category_id, month_key, &[category_id+month_key]',
  recurring_transactions: 'id, type, next_due_date, is_active'
})
```

### 3.2 Detail Struktur Tiap Tabel

#### 1. `accounts`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `name` | string | Nama akun (unik case-insensitive) |
| `type` | enum | `cash`, `bank`, `e_wallet`, `savings`, `investment`, `other` |
| `opening_balance` | integer | Saldo awal (≥ 0) |
| `include_in_available_balance` | boolean | Masuk hitungan **`Saldo Tersedia`** |
| `show_balance_on_dashboard` | boolean | Kolom historis dipertahankan demi kompatibilitas snapshot JSON; opsi UI sudah dihapus sejak `v1.2.8` |
| `is_active` | boolean | `false` = diarsipkan (saldo akun arsip tidak dihitung di ringkasan) |
| `created_at`, `updated_at` | ISO string | Timestamp mutasi memakai `Asia/Jakarta` (`+07:00`) |

#### 2. `categories`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `name` | string | Nama kategori Bahasa Indonesia |
| `type` | enum | `income` atau `expense` |
| `parent_id` | string \| null | Null = kategori utama; terisi = subkategori (maks 1 level, tervalidasi dua arah) |
| `color` | string | Kode warna hex unik untuk badge/Donut Chart |
| `icon` | string | Nama ikon Lucide |
| `system_key` | string \| null | `'uncategorized'`, `'other'`, atau `null`. `'Biaya Keuangan'` bawaan juga dilindungi dari rename/arsip |
| `is_system` | boolean | `true` untuk kategori bawaan (hanya 3 kategori terkunci yang nama/induknya dikunci; seluruh kategori bawaan non-kunci bisa diedit penuh di UI) |
| `is_active` | boolean | `false` = diarsipkan |

#### 3. `merchants`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `name` | string | Nama toko/pihak |
| `note` | string \| null | Catatan opsional |
| `is_active` | boolean | `false` = diarsipkan |

#### 4. `transactions`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `type` | enum | `income`, `expense`, `transfer`, `adjustment` |
| `title` | string | Judul ringkas transaksi (dipakai auto-fill) |
| `transaction_date` | string | ISO datetime / `YYYY-MM-DDTHH:mm` (`Asia/Jakarta`) |
| `total_amount` | integer | Positif (> 0) untuk income/expense/transfer; untuk `adjustment` bisa positif/negatif (delta) |
| `account_id` | string \| null | Wajib untuk `income`, `expense`, `adjustment` |
| `from_account_id` | string \| null | Wajib untuk `transfer` |
| `to_account_id` | string \| null | Wajib untuk `transfer` |
| `merchant_id` | string \| null | Opsional (umumnya `income`/`expense`) |
| `source_type` | string \| null | `manual`, `reconcile`, `receivable`, `debt`, `recurring` |
| `source_id` | string \| null | Referensi ID entitas asal |
| `note` | string \| null | Catatan tambahan |
| `deleted_at` | string \| null | Soft delete timestamp |
| `created_at`, `updated_at` | ISO string | Audit timestamp |

#### 5. `transaction_items`
- `id`, `transaction_id`, `description`, `category_id` (harus cocok `type`-nya), `amount` (integer > 0).

#### 6. `reconciliations`
- `id`, `account_id`, `system_balance`, `actual_balance`, `delta_amount`, `transaction_id` (FK ke `adjustment`), `reason`, `reconciled_at`.

#### 7. `receivables` & `receivable_payments` (Orang Berutang / Piutang)
- `receivables`: `id`, `person_name`, `title`, `account_id`, `principal_amount`, `paid_amount`, `status` (`open`, `partial`, `settled`), `due_date`, `note`, `created_at`.
- `receivable_payments`: `id`, `receivable_id`, `account_id`, `amount`, `paid_at`, `note`.

#### 8. `debts` & `debt_payments` (Utang Saya)
- `debts`: `id`, `lender_name`, `title`, `account_id` (opsional jika utang barang), `principal_amount`, `paid_principal`, `status` (`open`, `partial`, `settled`), `due_date`, `note`, `created_at`.
- `debt_payments`: `id`, `debt_id`, `account_id`, `principal_paid`, `interest_paid`, `expense_transaction_id` (bunga otomatis tercatat sebagai `expense` kategori `Biaya Keuangan`), `paid_at`, `note`.

#### 9. `budgets`
- `id`, `category_id` (expense category; tampilan progres turut menjumlahkan subkategori), `month_key` (`YYYY-MM`), `limit_amount` (integer > 0).

#### 10. `recurring_transactions`
- `id`, `title`, `type` (`income`/`expense`/`transfer`), `amount`, `account_id`, `from_account_id`, `to_account_id`, `category_id`, `merchant_id`, `frequency` (`daily`, `weekly`, `monthly`, `yearly`), `next_due_date` (`YYYY-MM-DD`), `anchor_day` (opsional, menjaga tanggal akhir bulan/kabisat), `is_active`.

---

## 4. Fungsi Utama `ledgerEngine.js`

- `computeAccountBalances()` — menghitung saldo seluruh akun aktif dan arsip secara akurat.
- `computeSummaryMetrics()` — menghitung `availableBalance`, `totalTrackedAssets`, `netWorth`, `periodIncome`, `periodExpense`, `netCashFlow`.
- `computeCategoryBreakdown()` — mengelompokkan total per kategori untuk Donut Chart SVG dan daftar laporan.
- `computeMonthlyTrend()` — menghitung pemasukan & pengeluaran 6 bulan terakhir.
- `computeMonthlyBalanceStatement()` — menghitung rekap arus saldo bulanan kronologis (`startBalance`, `income`, `expense`, `netCashFlow`, `correction` dari `adjustment`/transfer ke akun arsip, dan `endBalance`).
- `sortAccountsByUsage(accounts, transactions)` — mengurutkan `Saldo Tersedia` di atas `Non-Tersedia`, dan di dalam tiap grup urut dari akun yang paling sering dipakai (tie-break: tipe akun → nama).

---

## 5. Strategi Backup & Sinkronisasi Google Drive

1. **OAuth2 Client-Side — Popup & Redirect Mode (`useGoogleDrive.js`):**
   - Scope minimal *non-sensitive*: `https://www.googleapis.com/auth/drive.file` dan `https://www.googleapis.com/auth/userinfo.email`.
   - **Redirect Mode untuk PWA *standalone*:** dilindungi token `state` acak sekali pakai di `sessionStorage` (kedaluwarsa 10 menit), langsung membersihkan hash URL via `history.replaceState`, dan mengembalikan `{ status: 'redirecting' }` agar toast sukses prematur tidak muncul sebelum kembali dari Google.
   - Token akses hanya disimpan di **memori tab browser** (bukan `localStorage`); saat reload, metadata tetap aman di `localStorage` (`cataty_gdrive_user`, `cataty_gdrive_last_backup`, `cataty_gdrive_remote_mtime`, `cataty_pending_backup`, `cataty_auto_backup`).
   - Pill status di header **kontekstual**: hanya tampil saat menyinkronkan, konflik, offline dengan pending backup, atau butuh sinkronisasi (`hasPendingBackup === true` — tidak memunculkan *false positive* saat aman).
2. **Smart Debounced Auto-Backup & Anti-Clobber:**
   - Mutasi di `useCatatyDB.js` memanggil `scheduleAutoBackup()` (`mutationEpoch`, debounce **20 detik**).
   - `fetchWithTimeout()` (`AbortController`, `20s`) saat `online` / `visibilitychange`.
   - `findBackupFiles()` mendeteksi konflik `modifiedTime`, file hilang (`remoteDeleted`), dan duplikat (`duplicateFileCount`).
   - `restoreFromRevision()` menjaga `hasPendingBackup = false` agar revisi lama tidak pernah diam-diam menimpa cadangan terbaru di Drive.
   - `validateBackupSnapshot()` memvalidasi `app === 'cataty'`, `schemaVersion === 1`, 12 tabel, penolakan properti terlarang (`__proto__`, `constructor`, `prototype`), integer aman, *foreign key*, dan kecocokan item/rekonsiliasi sebelum restore atomik Dexie `'rw'`.

---

## 6. Strategi PWA, Update In-App & Security Headers

- **`vite-plugin-pwa` (`registerType: 'prompt'`):**
  - Service worker baru menunggu konfirmasi pengguna lewat banner **`Versi baru tersedia`** (`Perbarui` Coin Gold `#F5B82E`) atau tombol **`Cek pembaruan`** di footer `Lainnya`.
  - `usePwaUpdate.js` (`applyUpdate()`) mengirim `SKIP_WAITING`, menunggu `controllerchange` (fallback `1.5s`), lalu memuat ulang dengan parameter cache-busting `?_r=<timestamp>` yang otomatis dibersihkan saat boot — mencegah iOS WebKit menyajikan `index.html` lama yang mereferensikan hash CSS lama.
  - Precache mencakup seluruh aset JS, CSS, font `Outfit` lokal, HTML (`privacy.html`, `terms.html`), dan ikon SVG/PNG (`includeManifestIcons: false`; `og-image.png` & `oauth-logo-120x120.png` dikecualikan).
- **HTTP Headers (`public/_headers`):**
  - `Cache-Control: no-cache, no-store, must-revalidate` untuk `/index.html` dan `/sw.js`.
  - `Cache-Control: public, max-age=31536000, immutable` untuk `/assets/*`.
  - `Content-Security-Policy` ketat (`default-src 'self'`, `font-src 'self'`, whitelist `accounts.google.com` & `www.googleapis.com`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`.
- **Cloudflare Pages:**
  - Build command: `npm run build` | Output: `dist`
  - Domain produksi: `https://cataty.awanbeo.my.id` & `https://cataty.pages.dev` (Rp0/bulan).
- **Data Contoh Development (`src/utils/devSeed.js`):**
  - Dimuat secara dinamis hanya saat `import.meta.env.DEV` dan ter-*tree-shake* penuh dari bundle produksi `dist/`.
