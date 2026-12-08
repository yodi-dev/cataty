# Arsitektur Sistem & Skema Database — Cataty

Dokumen ini mendefinisikan arsitektur teknis **Cataty** berbasis **Local-First PWA** (Vue 3 + Vite + Dexie/IndexedDB + Google Drive Backup + Cloudflare Pages) dengan biaya infrastruktur **Rp0**.

---

## 1. Diagram Arsitektur Tingkat Tinggi

```mermaid
flowchart TB
  subgraph Client["Perangkat Pengguna (HP Utama - Offline-First PWA)"]
    UI["Vue 3 + Tailwind CSS v4\n(Mobile-First Components)"]
    SW["Service Worker (Workbox)\nCache App Shell & Static Assets"]
    Engine["Ledger Engine\n(Pure JS Functions & Invariants)"]
    DB[("IndexedDB via Dexie.js\nSingle Source of Truth")]
    UI --> Engine
    Engine <--> DB
    UI -.-> SW
  end

  subgraph Cloud["Layanan Gratis (Rp0)"]
    CF["Cloudflare Pages\n(Static Hosting + HTTPS)"]
    GIS["Google Identity Services\n(OAuth2 Token - Non-Sensitive)"]
    GDrive[("Google Drive Pribadi\ncataty-backup.json")]
  end

  CF -- "Load App Shell" --> SW
  UI -- "Login Backup (Opsional)" --> GIS
  UI -- "Smart Debounced Auto-Backup\n& Manual Restore" --> GDrive
```

---

## 2. Prinsip Arsitektur

1. **Local-First, Zero-Latency:** Seluruh operasi baca/tulis terjadi langsung di **IndexedDB** melalui **Dexie.js**. Koneksi internet tidak pernah menghalangi pencatatan transaksi.
2. **Atomic Ledger Operations:** Setiap pembuatan, pengubahan, atau penghapusan transaksi (termasuk *multi-item*, pembayaran piutang, cicilan utang, dan *reconcile*) dibungkus dalam `db.transaction('rw', [...tables], async () => { ... })`.
3. **Pure Ledger Engine (`src/utils/ledgerEngine.js`):** Seluruh perhitungan saldo akun, *Available Balance*, *Total Tracked Assets*, *Net Worth*, dan validasi *invariant* dipisahkan dari komponen Vue agar 100% dapat diuji dengan **Vitest + `fake-indexeddb`**.
4. **UUID / String Primary Key atau Auto-Increment Konsisten:** Menggunakan UUID (`crypto.randomUUID()`) atau ID terstruktur agar aman saat export/import JSON dan restore lintas waktu tanpa bentrok ID.
5. **Nominal Integer IDR:** Semua uang disimpan sebagai integer Rupiah (tanpa koma/floating point).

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
| `include_in_available_balance` | boolean | Masuk hitungan uang siap pakai |
| `show_balance_on_dashboard` | boolean | Tampil di kartu akun dashboard |
| `is_active` | boolean | `false` = diarsipkan |
| `created_at`, `updated_at` | ISO string | Timestamp `Asia/Jakarta` |

#### 2. `categories`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `name` | string | Nama kategori Bahasa Indonesia |
| `type` | enum | `income` atau `expense` |
| `parent_id` | string \| null | Null = kategori utama; terisi = subkategori (maks 1 level) |
| `color` | string | Kode warna hex untuk badge/grafik |
| `icon` | string | Nama ikon Lucide |
| `is_system` | boolean | `true` untuk kategori bawaan (termasuk `Belum Dikategorikan` & `Lainnya`) |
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
| `source_id` | string \| null | Referensi ID entitas asal (jika dari modul lanjutan) |
| `note` | string \| null | Catatan tambahan |
| `deleted_at` | string \| null | Soft delete timestamp |
| `created_at`, `updated_at` | ISO string | Audit timestamp |

#### 5. `transaction_items`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `transaction_id` | string | FK ke `transactions.id` |
| `description` | string | Nama barang/rincian |
| `category_id` | string | FK ke `categories.id` (harus cocok `type`-nya) |
| `amount` | integer | Nominal positif (> 0) |

#### 6. `reconciliations`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `account_id` | string | Akun yang dicocokkan |
| `system_balance` | integer | Saldo menurut ledger sebelum reconcile |
| `actual_balance` | integer | Saldo riil input pengguna |
| `delta_amount` | integer | `actual_balance - system_balance` |
| `transaction_id` | string | FK ke transaksi `adjustment` yang dibuat |
| `reason` | string | Alasan penyesuaian |
| `reconciled_at` | ISO string | Waktu reconcile |

#### 7. `receivables` & `receivable_payments` (Piutang / Talangan)
- `receivables`: `id`, `person_name`, `title`, `account_id` (sumber dana talangan), `principal_amount`, `paid_amount`, `status` (`open`, `partial`, `settled`), `due_date`, `note`, `created_at`.
- `receivable_payments`: `id`, `receivable_id`, `account_id` (akun penerima pengembalian), `amount`, `paid_at`, `note`.
- *Aturan Ledger:* Talangan & pelunasan piutang memengaruhi saldo `account_id` melalui mekanisme cashflow non-konsumsi (tidak masuk laporan `income`/`expense` konsumsi).

#### 8. `debts` & `debt_payments` (Utang / Pinjaman)
- `debts`: `id`, `lender_name`, `title`, `account_id` (akun penerima dana pinjaman, opsional jika utang barang), `principal_amount`, `paid_principal`, `status` (`open`, `partial`, `settled`), `due_date`, `note`, `created_at`.
- `debt_payments`: `id`, `debt_id`, `account_id`, `principal_paid`, `interest_paid`, `expense_transaction_id` (jika `interest_paid > 0`, otomatis tercatat sebagai `expense` kategori `Biaya Keuangan`), `paid_at`, `note`.

#### 9. `budgets`
- `id`, `category_id` (expense category), `month_key` (`YYYY-MM`), `limit_amount` (integer > 0).

#### 10. `recurring_transactions`
- `id`, `title`, `type` (`income`/`expense`/`transfer`), `amount`, `account_id`, `from_account_id`, `to_account_id`, `category_id`, `merchant_id`, `frequency` (`weekly`, `monthly`, `yearly`), `next_due_date` (`YYYY-MM-DD`), `is_active`.

---

## 4. Strategi Backup & Sinkronisasi Google Drive

Mengikuti pola yang telah teruji pada `kasiryy` (`useGoogleSync.js`) dan `trainyy` (`useGoogleDrive.js`):

1. **OAuth2 Client-Side (GIS):**
   - Scope: `https://www.googleapis.com/auth/drive.file`, `userinfo.profile`, `userinfo.email`.
   - Scope `drive.file` bersifat *non-sensitive* — Cataty hanya bisa membaca/mengedit file `cataty-backup.json` yang dibuat oleh Cataty sendiri.
2. **Smart Debounced Auto-Backup:**
   - Setiap mutasi di `useCatatyDB.js` memanggil `scheduleAutoBackup()` yang menandai `localStorage.setItem('cataty_pending_backup', 'true')`.
   - Jika online & token aktif: tunggu **20 detik** (debounce) sejak perubahan terakhir, lalu upload JSON snapshot seluruh tabel ke Google Drive.
   - Jika halaman ditutup/pindah aplikasi (`visibilitychange === 'hidden'`) dan masih ada pending backup: kirim segera via `fetch(..., { keepalive: true })` atau tandai agar diupload saat aplikasi dibuka kembali.
   - Jika **offline**: tidak ada pop-up error; badge status menampilkan *"Menunggu koneksi untuk backup"* dan otomatis ter-upload saat event `window.addEventListener('online')` aktif.
3. **Format Snapshot JSON (`cataty-backup.json`):**
   ```json
   {
     "app": "cataty",
     "schemaVersion": 1,
     "exportedAt": "2026-12-08T18:30:00+07:00",
     "data": {
       "accounts": [],
       "categories": [],
       "merchants": [],
       "transactions": [],
       "transaction_items": [],
       "reconciliations": [],
       "receivables": [],
       "receivable_payments": [],
       "debts": [],
       "debt_payments": [],
       "budgets": [],
       "recurring_transactions": []
     }
   }
   ```
4. **Restore Safety:** Sebelum menimpa IndexedDB lokal saat *Restore*, aplikasi memvalidasi `app === 'cataty'` dan `schemaVersion`, serta membuat cadangan darurat lokal sementara jika terjadi kegagalan di tengah proses.

---

## 5. Strategi PWA & Deployment Cloudflare Pages

- **`vite-plugin-pwa`**:
  - `registerType: 'autoUpdate'` atau prompt update ringan agar aset selalu segar.
  - Precache seluruh JS, CSS, HTML, font, dan ikon SVG/PNG.
  - Script Google Identity Services (`https://accounts.google.com/gsi/client`) dimuat secara *non-blocking* agar aplikasi tetap terbuka instan saat offline.
- **Cloudflare Pages**:
  - Build command: `npm run build`
  - Output directory: `dist`
  - SPA fallback routing (`_redirects` atau default Cloudflare Pages untuk static tanpa SSR).
  - Biaya: **Rp0** (*unlimited bandwidth* pada paket Free Cloudflare Pages).
