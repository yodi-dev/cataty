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
| `show_balance_on_dashboard` | boolean | Kolom historis dipertahankan demi kompatibilitas snapshot JSON; opsi UI & section Akun Aktif di Beranda sudah dihapus sejak `v1.2.8` |
| `is_active` | boolean | `false` = diarsipkan (saldo akun arsip tidak dihitung di ringkasan) |
| `created_at`, `updated_at` | ISO string | Timestamp mutasi memakai `Asia/Jakarta` (`+07:00`); seed awal memakai `new Date().toISOString()` (UTC) |

#### 2. `categories`
| Field | Tipe | Keterangan |
|---|---|---|
| `id` | string (UUID) | Primary key |
| `name` | string | Nama kategori Bahasa Indonesia |
| `type` | enum | `income` atau `expense` |
| `parent_id` | string \| null | Null = kategori utama; terisi = subkategori (maks 1 level, tervalidasi dua arah) |
| `color` | string | Kode warna hex untuk badge/grafik |
| `icon` | string | Nama ikon Lucide |
| `system_key` | string \| null | Penanda kunci sistem (`'uncategorized'`, `'other'`, atau `null`). `'Biaya Keuangan'` bawaan juga dilindungi dari rename/arsip |
| `is_system` | boolean | `true` untuk kategori bawaan |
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
- `receivable_payments`: `id`, `receivable_id`, `account_id` (akun penerima pengembalian), `amount`, `paid_at`, `note`. *(Catatan skema v1: index `transaction_id` ada di store Dexie, namun field tersebut tidak ditulis oleh aplikasi.)*
- *Aturan Ledger:* Talangan & pelunasan piutang memengaruhi saldo `account_id` melalui mekanisme cashflow non-konsumsi (tidak masuk laporan `income`/`expense` konsumsi).

#### 8. `debts` & `debt_payments` (Utang / Pinjaman)
- `debts`: `id`, `lender_name`, `title`, `account_id` (akun penerima dana pinjaman, opsional jika utang barang), `principal_amount`, `paid_principal`, `status` (`open`, `partial`, `settled`), `due_date`, `note`, `created_at`.
- `debt_payments`: `id`, `debt_id`, `account_id`, `principal_paid`, `interest_paid`, `expense_transaction_id` (jika `interest_paid > 0`, otomatis tercatat sebagai `expense` kategori `Biaya Keuangan`), `paid_at`, `note`. *(Catatan skema v1: index Dexie masih memakai nama `transaction_id`, bukan `expense_transaction_id`.)*

#### 9. `budgets`
- `id`, `category_id` (expense category; tampilan progres turut menjumlahkan subkategori), `month_key` (`YYYY-MM`), `limit_amount` (integer > 0).

#### 10. `recurring_transactions`
- `id`, `title`, `type` (`income`/`expense`/`transfer`), `amount`, `account_id`, `from_account_id`, `to_account_id`, `category_id`, `merchant_id` *(tersedia di skema, belum memiliki UI input)*, `frequency` (`daily`, `weekly`, `monthly`, `yearly`), `next_due_date` (`YYYY-MM-DD`), `anchor_day` *(opsional, menjaga tanggal akhir bulan/kabisat)*, `is_active`.

---

## 4. Strategi Backup & Sinkronisasi Google Drive

1. **OAuth2 Client-Side (GIS):**
   - Scope minimal *non-sensitive*: `https://www.googleapis.com/auth/drive.file` dan `https://www.googleapis.com/auth/userinfo.email`.
   - `drive.file` hanya dapat mengakses file `cataty-backup.json` yang dibuat oleh Cataty sendiri.
   - Token akses hanya disimpan di **memori tab browser** (bukan `localStorage`); saat reload, status menampilkan `needsReauth` (`Perlu Sinkron`) dan meminta konfirmasi ulang via tombol **Sinkronkan Sekarang**.
   - Metadata yang disimpan di `localStorage` (seluruh akses dibungkus `try/catch`): `cataty_gdrive_user` (email), `cataty_gdrive_last_backup`, `cataty_gdrive_remote_mtime`, `cataty_pending_backup`, dan `cataty_auto_backup`.
2. **Smart Debounced Auto-Backup & Anti-Clobber:**
   - Setiap mutasi di `useCatatyDB.js` memanggil `scheduleAutoBackup()` yang menaikkan `mutationEpoch`, menandai `cataty_pending_backup`, lalu menjadwalkan upload **20 detik** setelah perubahan terakhir.
   - Jika terjadi mutasi baru saat upload sedang berjalan, `mutationEpoch` mencegah `markPending(false)` menghapus tanda pending dan otomatis menjadwalkan ulang backup berikutnya.
   - Saat `visibilitychange` (`hidden`/`visible`) atau `online`, aplikasi memanggil `backupNow({ interactive: false })` memakai `fetchWithTimeout()` (`AbortController`, `20s`, tanpa `keepalive: true`). Jika offline, badge status menampilkan **`Offline`** (status lain: `Menyinkronkan...`, `Offline Ready`, `Perlu Konfirmasi`, `Perlu Sinkron`, `Pending Sync`, `Tersinkron`).
3. **Proteksi Konflik, Duplikat & Riwayat Versi (`revisions`):**
   - Snapshot diekspor *sebelum* pengecekan metadata `findBackupFiles()` (`pageSize=10`) agar jendela balapan multi-perangkat (TOCTOU) sempit. *(Catatan: upload media browser Drive API v3 tidak menyediakan precondition `If-Match` standar.)*
   - Jika ditemukan `modifiedTime` berbeda, file remote yang sebelumnya tersinkron hilang (`remoteDeleted`), atau >1 file `cataty-backup.json` (`duplicateFileCount`), auto-backup dijeda dengan status **`Perlu Konfirmasi`**.
   - `restoreFromRevision()` memulihkan versi lama secara lokal, membatalkan timer auto-backup, mengosongkan `lastKnownRemoteMtime`, menyetel `remoteConflictFile`, dan menjaga `hasPendingBackup = false` agar revisi lama tidak pernah diam-diam menimpa cadangan terbaru di Drive.
   - `syncNow()` menyatukan pengecekan konflik & upload ke satu tombol **Sinkronkan Sekarang**.
   - Impor JSON lokal diblokir saat `drive.isSyncing`, lalu memanggil `notifyLocalImport()` agar status Drive tidak tertinggal.
   - `authEpoch` membatalkan callback/upload basi bila pengguna memutus koneksi (`disconnect()`), dan pergantian email akun otomatis mereset metadata remote.
4. **Format Snapshot JSON (`cataty-backup.json`):**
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
5. **Restore Safety:** `validateBackupSnapshot()` memvalidasi `app === 'cataty'`, `schemaVersion === 1`, kelengkapan seluruh 12 tabel, penolakan properti terlarang (`__proto__`, `constructor`, `prototype`), keunikan ID, integer aman, *foreign key*, kecocokan `sum(items) === total_amount`, tipe kategori, serta delta rekonsiliasi. Pemulihan dijalankan secara atomik dalam satu transaksi Dexie `'rw'` (`.clear()` + `.bulkAdd()`).

---

## 5. Strategi PWA, Keamanan & Deployment Cloudflare Pages

- **`vite-plugin-pwa`**:
  - `registerType: 'autoUpdate'` (service worker baru aktif otomatis, tanpa `controllerchange` auto-reload agar form yang terbuka tidak hilang).
  - Precache seluruh aset JS, CSS, HTML (termasuk `privacy.html` & `terms.html`), ikon SVG/PNG (`includeManifestIcons: false` agar tidak ter-precache dua kali). File `og-image.png`, `og-image.svg`, dan `oauth-logo-120x120.png` dikecualikan melalui `globIgnores`, serta `navigateFallbackDenylist` mengecualikan `/privacy` dan `/terms`.
  - Script Google Identity Services (`https://accounts.google.com/gsi/client`) dimuat `async defer` sehingga aplikasi tetap terbuka instan saat offline.
- **Security Headers (`public/_headers`):**
  - Menyertakan `Content-Security-Policy` (`default-src 'self'`, whitelist `accounts.google.com` & `www.googleapis.com`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, dan `Permissions-Policy`.
- **Cloudflare Pages:**
  - Build command: `npm run build`
  - Output directory: `dist`
  - Domain produksi: `https://cataty.awanbeo.my.id` (default `VITE_SITE_URL`) dan `https://cataty.pages.dev`.
  - Biaya: **Rp0** (*unlimited bandwidth* pada paket Free Cloudflare Pages).
