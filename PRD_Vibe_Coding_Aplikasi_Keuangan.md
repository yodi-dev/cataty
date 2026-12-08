# PRODUCT & BUILD SPECIFICATION
## Personal Finance Tracker

**Dokumen kerja untuk AI coding assistant / vibe coding**  
Versi: 1.0  
Status: Draft implementable - keputusan inti telah dirangkum, beberapa keputusan lanjutan ditandai TBD.  
Bahasa UI: Bahasa Indonesia (default)  
Bahasa kategori: Inggris  
Mata uang awal: IDR (Rupiah)  
Zona waktu: Asia/Jakarta

---

## 0. Cara menggunakan dokumen ini

Dokumen ini adalah *single source of truth* untuk membangun aplikasi. Berikan dokumen ini kepada AI coding assistant bersama isi repository. Jangan meminta AI membuat seluruh aplikasi sekaligus. Implementasikan per fase, tinjau hasil setiap fase, jalankan test, lalu lanjutkan.

### Instruksi utama untuk AI coding assistant

1. **Baca repository sebelum mengubah kode.** Periksa framework, versi dependency, struktur folder, konvensi, dan fitur yang sudah ada. Jangan mengasumsikan project masih kosong.
2. **Ikuti keputusan dan aturan bisnis di dokumen ini.** Jangan mengubah `Transfer` menjadi `Income` atau `Expense`, dan jangan menghitung transfer sebagai pendapatan/pengeluaran.
3. **Jangan menambahkan fitur di luar scope fase aktif.** Hindari overengineering, integrasi bank, AI categorization, multi-user/household, dan sinkronisasi offline sebelum diminta.
4. **Kerjakan secara vertikal dan bertahap.** Selesaikan migration, model, validation, action/service, UI, dan test untuk satu fitur sebelum berpindah ke fitur lain.
5. **Jangan menebak keputusan produk yang berdampak besar.** Gunakan default yang tertulis. Catat keputusan yang belum final sebagai TBD dan minta keputusan saat implementasi benar-benar membutuhkannya.
6. **Jaga konsistensi data keuangan.** Nominal disimpan sebagai integer Rupiah, validasi dilakukan di server, dan saldo dihitung dari opening balance serta transaksi aktif.
7. **Jangan membuat saldo menjadi sumber data utama.** Saldo akun harus diturunkan dari ledger transaksi, bukan diedit langsung dari form akun.
8. **Tulis dan jalankan test.** Minimal feature test untuk setiap aturan bisnis penting. Jangan menyatakan selesai jika test gagal.
9. **Jangan merombak file yang tidak terkait.** Sebelum perubahan besar, jelaskan file yang akan disentuh dan alasannya.
10. **Setelah implementasi, laporkan:** ringkasan perubahan, file utama yang dibuat/diubah, migration/command yang perlu dijalankan, hasil test, serta keterbatasan yang tersisa.

### Prompt pembuka untuk AI coding assistant

> Baca seluruh dokumen spesifikasi ini dan inspeksi repository terlebih dahulu. Jangan langsung menulis kode. Laporkan kondisi project saat ini, arsitektur yang ditemukan, potensi konflik dengan spesifikasi, dan rencana implementasi fase pertama. Jangan mengubah file sebelum rencana disepakati.

---

## 1. Ringkasan produk

**Personal Finance Tracker** adalah aplikasi pencatatan keuangan pribadi untuk mencatat pemasukan, pengeluaran, transfer antar-akun, dan memantau uang yang tersedia untuk digunakan. Aplikasi dibuat untuk penggunaan pribadi terlebih dahulu, dengan pengalaman input yang cepat, kategori yang konsisten, dan laporan yang mudah dipahami.

Masalah utama yang ingin diselesaikan:

- Pencatatan transaksi sering tidak konsisten karena kategori terlalu banyak atau tidak jelas.
- Pemindahan uang ke tabungan/dana darurat sering keliru terbaca sebagai pengeluaran atau pemasukan.
- Pengeluaran dalam satu pembayaran dapat terdiri dari beberapa jenis barang dengan kategori berbeda.
- Saldo yang terlihat untuk dibelanjakan perlu dibedakan dari seluruh uang/aset yang dimiliki.
- Pengguna ingin transaksi berulang dapat diisi lebih cepat berdasarkan histori, tetapi tetap dapat diedit.

### Prinsip produk

1. **Accurate over fancy.** Akurasi transaksi dan saldo lebih penting daripada animasi atau dashboard yang ramai.
2. **Fast entry.** Input transaksi harus sederhana dan nyaman digunakan di ponsel.
3. **Flexible but consistent.** Pengguna dapat membuat kategori sendiri, tetapi aplikasi membantu menggunakan pola kategori yang konsisten.
4. **Ledger-first.** Semua perubahan saldo berasal dari transaksi atau proses rekonsiliasi yang tercatat.
5. **Available balance matters.** Uang yang disimpan dan tidak ingin dianggap sebagai uang siap pakai dapat dikecualikan dari Available Balance.
6. **Build for real use.** MVP dibuat kecil, dipakai sehari-hari, lalu dikembangkan berdasarkan kebutuhan nyata.

### Sasaran pengguna dan batasan awal

- Satu pengguna utama (personal use).
- Bahasa antarmuka Indonesia; nama kategori default berbahasa Inggris.
- Mata uang awal IDR tanpa pecahan desimal.
- Responsif untuk desktop dan mobile.
- Tidak terhubung ke rekening bank secara otomatis pada MVP.

---

## 2. Scope dan prioritas

### MVP - wajib dibangun

| Area | Kemampuan |
|---|---|
| Dashboard | Available Balance, ringkasan Income/Expense periode berjalan, transaksi terbaru |
| Accounts | Buat/edit/arsip akun, saldo awal, jenis akun, pengaturan Available Balance |
| Categories | Kategori Income dan Expense, kategori bawaan, kategori custom, arsip kategori |
| Transactions | Tambah/edit/hapus Income, Expense, dan Transfer |
| Multi-item | Satu transaksi Expense dapat memiliki beberapa item dan kategori |
| Merchant | Simpan merchant terpisah dari kategori; bisa dipilih atau dibuat saat input |
| History | Daftar transaksi, pencarian, filter tanggal/jenis/akun/kategori/merchant |
| Reports | Ringkasan Income vs Expense dan breakdown kategori berdasarkan transaksi aktual |
| Auto-fill | Rekomendasi data berdasarkan judul transaksi yang pernah digunakan |
| PWA dasar | Installability dan cache asset statis; aplikasi tetap online-first |
| Data safety | Validasi server-side, konfirmasi hapus, ekspor CSV sederhana sebelum rilis publik/pribadi jangka panjang |

### Tidak termasuk MVP

- Integrasi otomatis dengan bank, e-wallet, atau Open Banking.
- Sinkronisasi multi-device/offline transaction queue.
- AI untuk menentukan kategori.
- Budgeting kompleks, target tabungan, recurring transactions, notifikasi, multi-currency.
- Multi-user, shared wallet, dan household.
- Modul utang/pinjaman lengkap.
- Modul piutang/talangan lengkap.
- Rekonsiliasi saldo tingkat lanjut.
- Investment portfolio, harga pasar saham/emas, unrealized gain/loss.

### Prioritas pengembangan

- **P0:** fondasi, accounts, categories, transaksi dasar, transfer, perhitungan saldo.
- **P1:** multi-item, merchant, filter/history, dashboard, reports.
- **P2:** auto-fill histori, ekspor data, PWA polish, rekonsiliasi saldo.
- **P3:** piutang/talangan, utang, recurring transaction, subcategory, budgeting.

---

## 3. Teknologi dan arsitektur

### Stack yang direkomendasikan

| Layer | Pilihan |
|---|---|
| Backend | Laravel (gunakan versi stable yang kompatibel dengan environment saat project dibuat) |
| UI interaction | Livewire |
| Styling | Tailwind CSS |
| Database awal | SQLite untuk prototipe/local personal use; PostgreSQL dapat dipilih saat deployment atau kebutuhan berkembang |
| Frontend behavior | Alpine.js hanya untuk interaksi kecil yang memang diperlukan |
| PWA | Web App Manifest + Service Worker |
| Testing | Pest atau PHPUnit sesuai konvensi repository |

Gunakan satu aplikasi Laravel dengan Livewire; jangan memisahkan Vue SPA dan Laravel API pada MVP kecuali ada alasan teknis yang kuat. Stack ini dipilih agar proses pengembangan tetap sederhana dan memanfaatkan kompetensi Laravel/Livewire yang sudah dikenal.

### Prinsip arsitektur

- Gunakan pola Laravel standar: Models, Form Requests atau Livewire validation, Actions/Services untuk operasi transaksi, Policies bila diperlukan, dan Feature Tests.
- Operasi create/update/delete transaksi wajib menggunakan database transaction agar item, transaksi, dan dampak saldo tidak terpisah.
- Perhitungan total item dan saldo dilakukan di server. Jangan percaya total yang dikirim browser.
- Gunakan eager loading untuk daftar transaksi agar tidak terjadi N+1 query.
- Gunakan pagination untuk transaction history.
- Simpan waktu/tanggal transaksi secara konsisten; tanggal transaksi mengikuti zona waktu Asia/Jakarta.
- Gunakan soft delete untuk transaksi dan item terkait atau strategi penghapusan terkontrol yang menjaga histori dan saldo tetap benar.
- Jangan membuat service layer berlebihan. Pisahkan logika yang digunakan ulang atau yang membutuhkan transaksi database dari komponen UI.

### PWA dan offline

MVP adalah **online-first PWA**, bukan offline-first.

- Manifest mendefinisikan nama aplikasi, ikon, warna tema, `start_url`, dan `display`.
- Service Worker boleh meng-cache asset statis (CSS, JS, icon, font) agar aplikasi terasa cepat dan bisa dibuka shell-nya.
- Data transaksi tetap membutuhkan koneksi pada MVP.
- Jangan menyimpan transaksi offline lalu melakukan sinkronisasi otomatis sebelum ada desain conflict handling, idempotency, dan retry.
- IndexedDB dan offline queue merupakan fase lanjutan, bukan syarat MVP.

---

## 4. Domain dan aturan bisnis utama

### 4.1 Jenis transaksi

| Type | Makna | Dampak saldo |
|---|---|---|
| `income` | Uang masuk dari sumber eksternal | Menambah satu akun |
| `expense` | Uang keluar untuk pembelian/penggunaan | Mengurangi satu akun |
| `transfer` | Memindahkan uang antar-akun milik sendiri | Mengurangi akun asal dan menambah akun tujuan; bukan Income/Expense |

Jangan membuat jenis transaksi `saving` untuk setoran tabungan. Tabungan dan dana darurat direpresentasikan sebagai **Account** dan perpindahan uang direpresentasikan sebagai `transfer`.

### 4.2 Single-item dan multi-item transaction

- Single-item transaction memiliki satu item transaksi.
- Multi-item transaction memiliki dua atau lebih item.
- Contoh: satu pembayaran di Mirota dapat berisi beras (Food & Beverage), sabun cuci (Household), dan sampo (Personal Care).
- Merchant berada di tingkat transaksi, bukan kategori item.
- Total transaksi Income/Expense harus sama dengan jumlah seluruh item.
- MVP wajib mendukung multi-item untuk Expense. Struktur data sebaiknya tidak menghalangi itemisasi Income di masa depan.
- Transfer pada MVP tidak memerlukan item transaksi; cukup satu nominal, akun asal, dan akun tujuan.

### 4.3 Category bukan Merchant

- **Category** menjawab: uang digunakan/diterima untuk apa atau dalam konteks apa?
- **Merchant** menjawab: uang dibayarkan/diterima dari pihak atau tempat mana?
- Contoh: Merchant `Mirota`; item `Beras` masuk kategori `Food & Beverage`; item `Sabun cuci` masuk `Household`.
- Jangan menyimpan nama merchant sebagai category.

### 4.4 Accounts dan Available Balance

Setiap akun menyimpan saldo dari opening balance dan histori transaksi.

Contoh akun:
- Main Account / rekening utama.
- Cash / uang tunai.
- Emergency Fund / dana darurat.
- Savings / kantong tabungan.
- Investment Account / akun investasi.
- E-wallet.

Setiap akun memiliki pengaturan terpisah:

- `include_in_available_balance`: apakah saldo akun dihitung sebagai uang yang siap digunakan sehari-hari.
- `show_balance_on_dashboard`: apakah angka saldo akun ditampilkan pada ringkasan dashboard.
- `is_active`: akun masih digunakan atau diarsipkan.

Default yang disarankan:

| Jenis akun | Include in Available Balance | Show on Dashboard |
|---|---:|---:|
| Rekening utama | Ya | Ya |
| Cash harian | Ya | Ya |
| Dana darurat | Tidak | Opsional |
| Tabungan tujuan | Tidak | Opsional |
| Investasi jangka panjang | Tidak | Opsional |
| E-wallet aktif | Ya (dapat diubah) | Ya (dapat diubah) |

**Available Balance** = jumlah saldo semua akun aktif dengan `include_in_available_balance = true`.

**Total Tracked Assets** = jumlah saldo seluruh akun aset aktif yang dicatat aplikasi. Istilah “Total Wealth/Net Worth” sebaiknya belum digunakan sebagai angka net worth yang final sampai modul utang/liabilitas tersedia. Jika label Total Wealth dipakai, tampilkan keterangan bahwa liabilitas belum dikurangkan.

Penting: `show_balance_on_dashboard = false` tidak menghapus akun dari histori dan tidak mengubah saldo. `include_in_available_balance = false` mengecualikan akun dari Available Balance. Keduanya tidak boleh dianggap sebagai pengaturan yang sama.

### 4.5 Transfer

- Transfer hanya dapat dilakukan antar dua akun yang berbeda.
- Akun asal dan tujuan wajib dimiliki pengguna yang sama.
- Transfer tidak memiliki kategori Income/Expense.
- Transfer antar-akun milik sendiri tidak mengubah total aset (sebelum biaya transfer).
- Transfer dari rekening utama ke kantong tabungan mengurangi Available Balance bila akun tabungan dikecualikan.
- Transfer dari kantong tabungan kembali ke rekening utama menaikkan Available Balance, tetapi **bukan Income**.
- Biaya admin transfer, bila ada, dicatat sebagai Expense kategori `Financial` secara terpisah.

### 4.6 Tabungan dan dana darurat

Dalam aplikasi baru:

- Buat `Savings` dan `Emergency Fund` sebagai akun terpisah.
- Setoran: Transfer dari akun utama ke akun tabungan/dana darurat.
- Penarikan: Transfer dari akun tabungan/dana darurat ke akun utama.
- Default kedua akun dikecualikan dari Available Balance.
- Pengguna masih dapat melihat riwayat dan saldo di halaman Accounts, walaupun saldo tidak ditampilkan di dashboard.
- Jangan mencatat setoran sebagai Expense. Penggunaan kategori `Financial` atau `Savings` sebagai Expense hanya workaround di aplikasi lama yang tidak mendukung transfer/akun tersembunyi.

### 4.7 Investment

- Pembelian aset/investasi dari rekening utama sebaiknya dicatat sebagai Transfer menuju akun Investment, bukan Expense.
- Dividen/bunga yang benar-benar diterima dari luar akun investasi dapat dicatat sebagai Income kategori `Investment Income`.
- Biaya transaksi/admin investasi adalah Expense kategori `Financial`.
- Pencatatan harga pasar dan untung/rugi investasi bukan MVP.

### 4.8 Talangan dan piutang

Secara konsep, uang yang ditalangi kepada teman bukan pengeluaran pribadi final dan pengembalian talangan bukan pemasukan.

Alur ideal pada fase lanjutan:

1. Talangi teman: uang berpindah dari akun utama ke catatan Receivable/Piutang (misalnya `Piutang - Danu`).
2. Teman membayar kembali: saldo piutang berkurang dan uang kembali ke akun utama.
3. Pengembalian sebagian mempertahankan sisa piutang.

Workaround aplikasi lama: catat sebagai Expense dan pemasukan pengembalian dengan kategori yang konsisten, misalnya `Refund & Reimbursement`, tetapi pahami bahwa gross Income/Expense menjadi lebih besar walaupun dampak bersihnya nol. Workaround ini tidak menjadi desain ideal aplikasi baru.

### 4.9 Utang/pinjaman

- Dana pinjaman yang diterima bukan Income; secara ekonomi menambah kas dan liabilitas.
- Pembayaran pokok pinjaman bukan Expense konsumsi; bunga/biaya pinjaman adalah Expense.
- Modul utang ditunda sampai desain liabilitas dan pembayaran pokok/bunga ditentukan.

### 4.10 Adjustment / Reconcile Balance

- Saldo akun tidak boleh diedit langsung sebagai cara normal memperbaiki data.
- Sediakan fitur `Reconcile Balance` pada fase lanjutan.
- Pengguna memasukkan saldo aktual berdasarkan rekening/bukti, aplikasi menghitung selisih, lalu membuat catatan adjustment khusus beserta tanggal dan alasan.
- Adjustment harus dapat diaudit dan tidak disamarkan sebagai Income/Expense biasa.

### 4.11 Uncategorized dan Other

- `Uncategorized`: pengguna belum tahu kategori yang tepat atau belum sempat mengategorikan.
- `Other`: pengguna tahu transaksi tersebut tidak cocok dengan kategori yang tersedia.
- Keduanya berbeda dan tidak boleh digabung.
- Keduanya tidak perlu muncul di laporan bila tidak ada transaksi pada rentang tanggal laporan.

---

## 5. Kategori awal

Kategori bawaan berikut menjadi titik awal, bukan taksonomi yang tidak boleh berubah. Pengguna boleh menambah kategori. Hindari membuat kategori baru yang hanya berbeda sedikit tanpa kebutuhan laporan yang nyata.

### 5.1 Expense categories

| Category | Panduan penggunaan | Contoh |
|---|---|---|
| `Housing` | Tempat tinggal dan biaya hunian | Kos, sewa, utilitas tempat tinggal |
| `Food & Beverage` | Makan dan minum pribadi sehari-hari | Makan, sayur, bahan makanan, minuman |
| `Household` | Barang/perlengkapan rumah atau kos | Alat dapur, alat kebersihan, rak |
| `Transportation` | Mobilitas dan perjalanan | Trans Jogja, ojek, bensin |
| `Communication` | Koneksi dan layanan komunikasi | Internet, paket data, pulsa |
| `Health` | Kesehatan dan layanan medis | Obat, pemeriksaan |
| `Personal Care` | Perawatan dan kebersihan diri | Alat mandi, cukur, perawatan diri |
| `Personal` | Pengeluaran pribadi yang tidak cocok kategori lain | Barang pribadi; rokok sementara masuk sini |
| `Education` | Pembelajaran dan pendidikan | Buku, kursus, biaya belajar |
| `Professional` | Keperluan pekerjaan/profesional | Domain, tools kerja, kebutuhan proyek |
| `Entertainment & Recreation` | Hiburan dan aktivitas rekreasi | Nonton, wisata, aktivitas santai |
| `Family` | Kebutuhan atau bantuan keluarga | Keperluan keluarga |
| `Social & Giving` | Iuran sosial, hadiah, donasi, pemberian | Iuran kue perpisahan, amplop kondangan, traktir sebagai pemberian |
| `Relationship` | Pengeluaran khusus aktivitas hubungan personal | Kegiatan/kado pasangan |
| `Pets` | Kebutuhan hewan peliharaan | Pakan kucing, pasir, perawatan |
| `Financial` | Biaya layanan/administrasi keuangan | Admin bank, biaya transfer, bunga pinjaman |
| `Uncategorized` | Belum dapat dikategorikan | Sementara menunggu klasifikasi |
| `Other` | Diketahui tidak cocok dengan kategori lain | Pengeluaran residual yang jelas konteksnya |

Catatan klasifikasi:
- Kafe/kopi dapat menggunakan `Food & Beverage` bila konsumsi biasa, atau `Entertainment & Recreation` bila konteks utamanya aktivitas rekreasi; untuk analisis yang lebih detail, subcategory dapat ditambahkan pada fase lanjutan.
- Iuran kue perpisahan PPL: `Social & Giving`.
- Rokok: `Personal` untuk saat ini; kategori khusus seperti `Tobacco` tidak perlu dibuat kecuali memang ada kebutuhan analisis yang konsisten. Ini hanya aturan klasifikasi, bukan anjuran konsumsi.
- Tabungan/dana darurat/investasi tidak menggunakan Expense category pada aplikasi baru; gunakan Transfer.

### 5.2 Income categories

| Category | Panduan penggunaan | Contoh |
|---|---|---|
| `Family Support` | Bantuan/dukungan dana keluarga | Transfer bantuan keluarga |
| `Salary` | Gaji tetap atau upah kerja formal | Gaji bulanan |
| `Freelance` | Pekerjaan lepas berbasis jasa/proyek pribadi | Les privat, editing, web development freelance |
| `Business` | Pendapatan dari usaha yang dikelola | Pembayaran klien Undangy |
| `Gift & THR` | Hadiah atau tunjangan hari raya | THR, hadiah uang |
| `Refund & Reimbursement` | Pengembalian biaya dari pihak lain; penggunaan dibatasi sesuai konteks | Refund pembelian atau reimbursement |
| `Investment Income` | Hasil investasi yang benar-benar diterima | Dividen, bunga |
| `Other Income` | Pemasukan sah yang belum memiliki kategori khusus | Pemasukan insidental |
| `Uncategorized` | Belum dapat dikategorikan | Sementara menunggu klasifikasi |

Aturan penting:
- Transfer antar-akun sendiri bukan Income.
- Penarikan dana darurat/tabungan bukan Income.
- Pinjaman yang diterima bukan Income.
- Pengembalian uang salah transfer adalah koreksi, bukan Income biasa.
- Pengembalian uang talangan idealnya menyelesaikan piutang, bukan Income.

### 5.3 Aturan pengelolaan kategori

- Kategori memiliki `type`: `income` atau `expense`; kategori dari satu tipe tidak dapat dipakai pada tipe lain.
- Transfer tidak menggunakan kategori.
- Kategori bawaan dapat diubah nama/warna bila aman, tetapi kategori yang sedang dipakai transaksi tidak boleh dihapus permanen.
- Kategori yang sudah pernah dipakai sebaiknya diarsipkan, bukan dihapus.
- Laporan hanya menampilkan kategori yang mempunyai transaksi pada filter yang dipilih.
- Subcategory bukan syarat MVP; skema jangan menghambat penambahan subcategory di fase berikutnya.

---

## 6. Data model dan database

Gunakan tabel relasional. Semua nominal Rupiah disimpan sebagai **integer/ BIGINT**, tidak menggunakan floating point.

### 6.1 `users`

Mengikuti tabel autentikasi Laravel. Aplikasi tetap single-user pada tahap awal, tetapi seluruh data finansial harus terikat ke `user_id` untuk kepemilikan data dan keamanan.

### 6.2 `accounts`

| Field | Tipe/aturan |
|---|---|
| `id` | Primary key |
| `user_id` | FK users |
| `name` | Wajib, unik per user secara praktis/case-insensitive |
| `type` | `cash`, `bank`, `e_wallet`, `savings`, `investment`, `other` |
| `opening_balance` | BIGINT, boleh nol, tidak boleh negatif kecuali fitur liabilitas kelak; setelah akun memiliki transaksi, perubahan saldo awal hanya melalui Reconcile Balance |
| `include_in_available_balance` | Boolean, default sesuai jenis akun atau pilihan pengguna |
| `show_balance_on_dashboard` | Boolean |
| `is_active` | Boolean; akun lama dapat diarsipkan |
| `created_at`, `updated_at` | Timestamp |

Saldo akun dihitung dari opening balance ditambah Income, dikurangi Expense, serta dampak transfer masuk/keluar. Jangan menyimpan saldo berjalan yang bisa diedit manual sebagai sumber utama.

### 6.3 `categories`

| Field | Tipe/aturan |
|---|---|
| `id` | Primary key |
| `user_id` | FK users |
| `name` | Wajib; unik per user dalam satu type |
| `type` | `income` atau `expense` |
| `description` | Nullable |
| `color` | Nullable, untuk UI |
| `is_system` | Boolean untuk kategori bawaan |
| `is_active` | Boolean; false berarti archived |
| `created_at`, `updated_at` | Timestamp |

### 6.4 `merchants`

| Field | Tipe/aturan |
|---|---|
| `id` | Primary key |
| `user_id` | FK users |
| `name` | Wajib, unik per user secara praktis/case-insensitive |
| `note` | Nullable |
| `is_active` | Boolean |
| `created_at`, `updated_at` | Timestamp |

Merchant hanya metadata pihak/tempat transaksi. Jangan mengubah merchant menjadi category.

### 6.5 `transactions`

| Field | Tipe/aturan |
|---|---|
| `id` | Primary key |
| `user_id` | FK users |
| `type` | `income`, `expense`, `transfer` |
| `title` | Wajib; ringkas dan mudah dicari |
| `transaction_date` | Tanggal/waktu kejadian |
| `total_amount` | BIGINT positif; dihitung server untuk Income/Expense dari item; input nominal untuk Transfer |
| `account_id` | FK accounts; digunakan untuk Income/Expense |
| `from_account_id` | FK accounts; khusus Transfer |
| `to_account_id` | FK accounts; khusus Transfer |
| `merchant_id` | FK merchants nullable; umumnya untuk Income/Expense |
| `note` | Nullable |
| `deleted_at` | Nullable bila memakai SoftDeletes |
| `created_at`, `updated_at` | Timestamp |

Constraint berdasarkan type:
- Income: `account_id` wajib; `from_account_id` dan `to_account_id` harus null.
- Expense: `account_id` wajib; `from_account_id` dan `to_account_id` harus null.
- Transfer: `from_account_id` dan `to_account_id` wajib dan berbeda; `account_id` harus null.

### 6.6 `transaction_items`

| Field | Tipe/aturan |
|---|---|
| `id` | Primary key |
| `transaction_id` | FK transactions |
| `description` | Nama barang/jasa atau rincian item |
| `category_id` | FK categories; wajib untuk Income/Expense; gunakan kategori sistem `Uncategorized` bila belum diketahui |
| `amount` | BIGINT positif |
| `created_at`, `updated_at` | Timestamp |

Untuk Income/Expense, setiap transaksi mempunyai minimal satu item. Single-item berarti satu baris item; multi-item berarti lebih dari satu. `sum(transaction_items.amount)` wajib sama dengan `transactions.total_amount`.

### 6.7 Tabel lanjutan (bukan MVP)

- `receivables` / `receivable_payments` untuk talangan dan piutang.
- `reconciliations` untuk pencocokan saldo aktual dan adjustment.
- `debts` / `debt_payments` untuk pinjaman dan pemisahan pokok/bunga.
- `budgets` untuk anggaran.
- `recurring_transactions` untuk transaksi berulang.
- `category_subcategories` atau self-referencing category bila subcategory dibutuhkan.

### 6.8 Relasi utama

- User memiliki banyak accounts, categories, merchants, transactions.
- Account memiliki transaksi Income/Expense melalui `account_id`.
- Account dapat menjadi asal/tujuan banyak Transfer.
- Transaction memiliki satu atau banyak transaction_items untuk Income/Expense.
- Transaction item mengacu ke satu Category.
- Transaction dapat mengacu ke satu Merchant (nullable).

---

## 7. Perhitungan dan invariant keuangan

### 7.1 Formula saldo akun

Untuk setiap akun aktif: `balance = opening_balance + income_total - expense_total + transfer_in - transfer_out`.

Income/Expense dihitung hanya dari transaksi yang tidak dihapus. Transfer mengurangi akun asal dan menambah akun tujuan dengan nominal sama.

### 7.2 Formula ringkasan

- `Available Balance` = total balance akun yang `include_in_available_balance = true`.
- `Total Tracked Assets` = total balance semua akun aset aktif yang dilacak.
- `Income` laporan = total transaksi dengan type `income` pada periode.
- `Expense` laporan = total transaksi dengan type `expense` pada periode.
- `Net Cash Flow` = Income - Expense; Transfer tidak memengaruhi nilai ini.

### 7.3 Invariant yang wajib selalu benar

1. Semua nominal transaksi lebih besar dari nol.
2. Income dan Expense hanya mengarah ke satu account.
3. Transfer selalu memiliki dua account berbeda.
4. Transfer bukan Income/Expense dan tidak masuk total laporan Income/Expense.
5. Total transaksi Income/Expense sama dengan jumlah item.
6. Category pada item harus sesuai dengan type transaksi.
7. Account asal/tujuan harus dimiliki user yang sama.
8. Saldo akun tidak boleh berubah karena hanya mengedit nama Merchant atau Category.
9. Menghapus transaksi harus menghapus/menonaktifkan seluruh dampak item transaksi secara konsisten.
10. Tidak boleh ada saldo yang berubah sebagian akibat kegagalan operasi database.

### 7.4 Contoh perhitungan

Saldo rekening utama Rp1.000.000. Pengguna transfer Rp100.000 ke akun Tabungan yang tidak disertakan dalam Available Balance.

- Rekening utama menjadi Rp900.000.
- Tabungan menjadi Rp100.000.
- Available Balance menjadi Rp900.000 (dari Rp1.000.000).
- Income dan Expense periode tidak berubah.
- Total Tracked Assets tetap Rp1.000.000.

Saat Rp30.000 ditransfer kembali ke rekening utama:
- Rekening utama menjadi Rp930.000.
- Tabungan menjadi Rp70.000.
- Available Balance menjadi Rp930.000.
- Income dan Expense tetap tidak berubah.

---

## 8. Halaman, komponen, dan alur UI

### 8.1 Navigasi utama

1. Dashboard
2. Transactions
3. Accounts
4. Categories
5. Reports
6. Settings

Di mobile, navigasi dapat memakai bottom navigation atau drawer yang ringkas. Prioritaskan tombol `Add Transaction` yang mudah dijangkau.

### 8.2 Dashboard

Tampilkan:
- Available Balance sebagai angka utama.
- Total Tracked Assets sebagai informasi sekunder, dengan keterangan yang jelas.
- Ringkasan Income dan Expense periode berjalan.
- Transaksi terbaru.
- Quick action: Add Income, Add Expense, Transfer.

Jangan menampilkan semua kategori yang belum pernah digunakan. Dashboard tidak perlu grafik banyak pada MVP.

### 8.3 Add Transaction

Langkah input:
1. Pilih jenis: Income, Expense, atau Transfer.
2. Untuk Income/Expense, pilih Single Item atau Multi Item (default Single Item).
3. Isi title dan tanggal.
4. Pilih account (Income: akun tujuan; Expense: akun sumber).
5. Tambahkan item: description, category, amount.
6. Pilih merchant (opsional) dan note (opsional).
7. Tampilkan total yang dihitung otomatis.
8. Simpan dan tampilkan feedback sukses.

Untuk Transfer:
1. Pilih akun asal dan tujuan.
2. Isi nominal, title, tanggal, note opsional.
3. Validasi akun asal dan tujuan berbeda.
4. Simpan sebagai Transfer tanpa category.

Validasi UI boleh memberi feedback langsung, tetapi server tetap menjadi validator utama.

### 8.4 Transaction history

- Tampilkan tanggal, title, type, amount, account, category ringkas, merchant bila ada.
- Multi-item dapat menampilkan beberapa kategori atau label `Multi-item`.
- Filter: date range, type, account, category, merchant.
- Search: title, item description, merchant.
- Pagination dan sorting tanggal terbaru terlebih dahulu.
- Detail transaksi menampilkan seluruh item dan rincian transfer.

### 8.5 Accounts

- List akun dan saldo.
- Badge/label apakah akun dihitung dalam Available Balance.
- Form create/edit dengan name, type, opening balance, include_in_available_balance, show_balance_on_dashboard.
- Akun dengan transaksi tidak boleh dihapus langsung; gunakan archive.
- Perubahan flag Available Balance hanya mengubah ringkasan, bukan histori transaksi.

### 8.6 Categories

- Tab Income dan Expense.
- Tambah/edit/archive kategori.
- Kategori yang sudah dipakai tidak dapat dihapus permanen.
- Kategori `Uncategorized` dan `Other` dibedakan.
- Daftar kategori tidak perlu menampilkan kategori tanpa transaksi di laporan.

### 8.7 Reports

Filter periode: bulan ini, bulan sebelumnya, tahun ini, dan custom date range.

MVP reports:
- Total Income.
- Total Expense.
- Net Cash Flow.
- Expense by Category.
- Income by Category.
- Optional: expense trend per bulan.

Aturan:
- Hanya tampilkan kategori yang memiliki transaksi pada periode terpilih.
- Transfer dikeluarkan dari Income/Expense reports.
- Klik kategori dapat membuka transaksi yang membentuk total kategori tersebut.
- Jangan gabungkan Uncategorized dengan Other.

### 8.8 Settings

MVP:
- Preferensi nama aplikasi/profil pengguna.
- Default currency IDR (belum multi-currency).
- Zona waktu Asia/Jakarta.
- Pengaturan tampilan saldo dashboard jika belum tersedia di tiap akun.
- Export data CSV (sebelum pemakaian jangka panjang sangat disarankan).

---

## 9. Auto-fill berdasarkan histori

Ketika pengguna mengetik title yang pernah digunakan, tampilkan rekomendasi dari transaksi sebelumnya.

### Aturan rekomendasi MVP

1. Cari title yang sama setelah normalisasi sederhana (trim spasi, lowercase; jangan menghapus kata yang dapat mengubah arti).
2. Prioritaskan transaksi terbaru dengan title tersebut.
3. Sarankan type, account, merchant, dan category/item terakhir yang dipakai.
4. Untuk multi-item, tawarkan penggunaan ulang rincian item terakhir sebagai template; jangan langsung mengisi tanpa kontrol pengguna.
5. Pengguna harus dapat mengubah seluruh field sebelum menyimpan.
6. Jangan melakukan auto-save atau auto-submit.
7. Jika histori memiliki kategori yang berbeda-beda, tunjukkan pilihan terakhir atau beberapa rekomendasi dengan tanggal; jangan mengarang satu kategori pasti.

Contoh: title `Trans Jogja` dapat menyarankan Expense, Transportation, dan akun utama berdasarkan transaksi sebelumnya. Pengguna tetap dapat mengganti nilai.

---

## 10. Security, privacy, reliability

- Autentikasi wajib sebelum mengakses data keuangan.
- Semua query data harus dibatasi berdasarkan `user_id`.
- Validasi ownership account/category/merchant pada server.
- Jangan pernah mempercayai `user_id` dari request client; ambil dari user session.
- Lindungi form dengan mekanisme CSRF bawaan Laravel.
- Gunakan mass-assignment protection dan validasi tipe/nominal.
- Jangan log nominal, catatan pribadi, atau data finansial sensitif secara berlebihan.
- Gunakan HTTPS saat deployment.
- Sediakan backup database terjadwal atau prosedur backup manual yang dapat diuji.
- Sediakan export agar pengguna tidak terkunci pada aplikasi.
- Saat menghapus transaksi, tampilkan konfirmasi yang jelas dan perbarui ringkasan saldo setelah sukses.

---

## 11. Acceptance criteria

Fitur dianggap selesai hanya bila kriteria berikut terpenuhi dan test terkait lulus.

### AC-01: Create Expense

- Pengguna dapat membuat Expense dengan title, date, account, satu item, category, dan amount.
- Saldo account berkurang tepat sebesar amount.
- Total Expense periode bertambah sebesar amount.

### AC-02: Create Income

- Pengguna dapat membuat Income dengan account tujuan, satu item, category, dan amount.
- Saldo account bertambah tepat sebesar amount.
- Total Income periode bertambah sebesar amount.

### AC-03: Create Transfer

- Pengguna dapat transfer antar dua akun yang berbeda.
- Saldo akun asal berkurang dan akun tujuan bertambah sebesar nominal yang sama.
- Total Income dan Expense tidak berubah.
- Transfer ditolak jika account asal dan tujuan sama.

### AC-04: Available Balance

- Available Balance hanya menjumlahkan akun dengan flag include_in_available_balance aktif.
- Transfer ke akun tabungan yang dikecualikan mengurangi Available Balance.
- Transfer kembali dari tabungan menambah Available Balance dan tidak menciptakan Income.

### AC-05: Multi-item Expense

- Pengguna dapat membuat satu Expense dengan beberapa item dan kategori.
- Total transaksi selalu sama dengan jumlah amount setiap item.
- Laporan kategori menjumlahkan nilai item menurut category masing-masing.
- Merchant tetap satu metadata di tingkat transaksi.

### AC-06: Category management

- Kategori Income dan Expense tidak dapat tertukar.
- Kategori yang telah dipakai tidak dapat dihapus permanen.
- Uncategorized berbeda dari Other.
- Reports menyembunyikan kategori tanpa transaksi pada periode terpilih.

### AC-07: Edit/Delete

- Edit transaksi memperbarui total dan saldo dengan benar.
- Delete transaksi menghilangkan dampak saldo dan laporan secara konsisten.
- Kegagalan penyimpanan item tidak meninggalkan transaksi setengah jadi.

### AC-08: Auto-fill

- Title yang pernah digunakan menampilkan rekomendasi histori.
- Pengguna dapat mengubah rekomendasi.
- Rekomendasi tidak pernah menyimpan transaksi otomatis.

### AC-09: User data isolation

- User tidak dapat membaca atau mengubah account, category, merchant, maupun transaction milik user lain melalui manipulasi ID.

---

## 12. Tahapan implementasi untuk vibe coding

Bangun fase berikut secara berurutan. Setiap fase harus berakhir dengan review UI dan test.

### Phase 0 - Repository audit & foundation

Tasks:
- Inspect repository dan versi Laravel/PHP/Livewire/Tailwind.
- Setup authentication single-user.
- Setup layout responsive, navigation, typography, button/input/form patterns.
- Setup testing baseline dan database.

Done when:
- App dapat dijalankan lokal.
- Login melindungi halaman privat.
- Layout tampil baik di mobile dan desktop.
- Test baseline lulus.

**Prompt implementasi:**

> Implementasikan Phase 0 saja dari dokumen spesifikasi. Inspeksi project yang ada dan gunakan konvensi existing. Jangan membangun modul transaksi dulu. Buat auth, layout responsive, navigasi kosong/placeholder, konfigurasi database, dan test dasar. Setelah selesai laporkan file yang berubah dan hasil test.

### Phase 1 - Accounts & Categories

Tasks:
- Migration, model, factory/seed untuk accounts dan categories.
- CRUD account; opening balance dan dua flag dashboard/available balance.
- CRUD category dengan type income/expense dan archive.
- Seed kategori bawaan sesuai daftar di dokumen.

Done when:
- Saldo awal dapat disimpan.
- Kategori terpisah berdasarkan type.
- Kategori yang dipakai tidak bisa dihapus permanen.
- Test ownership dan validasi lulus.

**Prompt implementasi:**

> Implementasikan Phase 1: Accounts dan Categories. Ikuti data model, ownership, dan acceptance criteria. Jangan membuat transaksi dulu. Buat migration, model, Livewire page/component, validasi, seeder kategori awal, dan feature test. Hindari mengubah scope.

### Phase 2 - Ledger & basic transactions

Tasks:
- Migration transactions dan transaction_items.
- Create Income dan Expense single-item.
- Create Transfer.
- Transaction action/service dengan DB transaction.
- Perhitungan saldo akun dan Available Balance.
- Transaction history sederhana.

Done when:
- AC-01 sampai AC-04 lulus.
- Transfer tidak mengubah Income/Expense.
- Saldo tidak disimpan manual sebagai sumber utama.

**Prompt implementasi:**

> Implementasikan Phase 2. Prioritaskan kebenaran ledger, validasi server-side, dan atomic database transaction. Buat feature test untuk create income, expense, transfer, saldo akun, dan Available Balance. Jangan implementasikan multi-item dulu.

### Phase 3 - Multi-item & Merchant

Tasks:
- CRUD merchant.
- Multi-item Expense.
- Dynamic item rows dan total otomatis.
- Validasi jumlah item dan konsistensi total.
- Edit/detail transaksi dengan item.

Done when:
- AC-05 lulus.
- Total hanya dihitung dan diverifikasi di server.
- Merchant tidak tercampur dengan category.

**Prompt implementasi:**

> Implementasikan Phase 3: merchant dan multi-item Expense. Pastikan satu transaksi dapat memiliki banyak item/category, satu merchant di tingkat transaksi, dan total server-side harus sama dengan jumlah item. Tambahkan test untuk transaksi multi-item dan perubahan item saat edit.

### Phase 4 - History, Dashboard & Reports

Tasks:
- Filter, search, pagination transaction history.
- Dashboard ringkasan saldo dan transaksi.
- Income/Expense breakdown by category.
- Period selector.

Done when:
- AC-06 dan bagian laporan AC-07 lulus.
- Transfer tidak muncul sebagai Income/Expense.
- Kategori tanpa transaksi tidak muncul di report.

**Prompt implementasi:**

> Implementasikan Phase 4: transaction filters, dashboard, dan reports. Gunakan query yang efisien, date range yang konsisten dengan Asia/Jakarta, dan hanya tampilkan kategori yang memiliki transaksi pada periode. Tambahkan feature test untuk agregasi dan filter.

### Phase 5 - Auto-fill, export & PWA

Tasks:
- Rekomendasi histori berdasarkan title.
- Export CSV.
- Web manifest dan service worker untuk static assets.
- Installability dan responsive polish.

Done when:
- AC-08 lulus.
- CSV dapat dibuka dan memiliki header jelas.
- PWA dapat di-install pada browser yang mendukung.
- Tidak ada klaim bahwa transaksi dapat disimpan offline.

**Prompt implementasi:**

> Implementasikan Phase 5: history-based autofill, CSV export, dan online-first PWA. Jangan menambahkan offline transaction queue atau IndexedDB. Pastikan rekomendasi bisa diedit dan tidak pernah auto-submit. Tambahkan test untuk rekomendasi dan export.

### Phase 6 - Advanced (setelah MVP dipakai)

Pilih hanya berdasarkan kebutuhan nyata:
- Reconcile Balance / Adjustment.
- Receivable / Piutang / Talangan.
- Debt / Loan.
- Subcategories.
- Budget dan recurring transactions.
- Offline-first dan sync conflict handling.
- Investment tracking.

---

## 13. Test scenario minimum

Gunakan data test yang mudah diverifikasi. Minimal skenario berikut harus diuji otomatis.

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| T-01 | Tambah Expense Rp25.000 | Saldo akun turun Rp25.000; Expense naik Rp25.000 |
| T-02 | Tambah Income Rp100.000 | Saldo akun naik Rp100.000; Income naik Rp100.000 |
| T-03 | Transfer Rp10.000 Main ke Savings | Main turun, Savings naik; Income/Expense tidak berubah |
| T-04 | Savings dikecualikan dari Available Balance | Transfer Main ke Savings menurunkan Available Balance |
| T-05 | Transfer kembali Rp4.000 | Available Balance naik Rp4.000; bukan Income |
| T-06 | Multi-item Rp50.000: Rp30.000 Food, Rp20.000 Household | Total Expense Rp50.000; breakdown kategori sesuai item |
| T-07 | Item total tidak sama dengan total transaksi dari client | Server menghitung/menolak sesuai aturan; data tidak inkonsisten |
| T-08 | Category type Expense dipakai pada Income | Ditolak server-side |
| T-09 | Transfer dengan akun asal=tujuan | Ditolak |
| T-10 | Mengakses ID transaksi user lain | Ditolak/404 dan tidak ada data bocor |
| T-11 | Kategori tanpa transaksi pada periode | Tidak tampil di report |
| T-12 | Menghapus Expense | Saldo dan agregasi kembali benar |
| T-13 | Title yang sama pernah digunakan | Rekomendasi histori muncul, tetapi belum tersimpan |
| T-14 | Transfer ke Emergency Fund | Saldo dana darurat bertambah, Available Balance menurun bila account dikecualikan |

---

## 14. Keputusan yang sudah ditetapkan dan hal yang masih TBD

### Keputusan yang sudah ditetapkan

- Produk adalah aplikasi pencatatan keuangan pribadi.
- Stack utama yang disarankan: Laravel + Livewire + Tailwind CSS.
- Bentuk awal: web app responsive dan online-first PWA.
- Jenis transaksi inti: Income, Expense, Transfer.
- Transfer antar-akun sendiri bukan Income/Expense.
- Category dan Merchant adalah dimensi yang berbeda.
- Mendukung Single-item dan Multi-item transaction.
- Saldo dihitung dari ledger; jangan edit saldo langsung.
- Available Balance dipisah dari total seluruh akun.
- Tabungan, dana darurat, dan investasi direpresentasikan sebagai Account.
- Laporan kategori hanya menampilkan kategori yang memiliki transaksi.
- Uncategorized berbeda dari Other.
- Auto-fill mengambil pola dari histori dan selalu dapat diedit.
- MVP tidak memakai integrasi bank atau sinkronisasi offline.

### TBD - jangan mengarang keputusan

| Topik | Default sementara | Kapan perlu diputuskan |
|---|---|---|
| Nama aplikasi | Personal Finance Tracker | Sebelum branding |
| Database deployment | SQLite lokal; PostgreSQL bila diperlukan | Sebelum deployment |
| Total Wealth label | Gunakan Total Tracked Assets sampai modul utang ada | Saat desain dashboard final |
| Auth method | Laravel auth standar | Saat Phase 0 |
| Pilihan warna/tema | Minimalis, clean, white-dominant | Saat UI polish |
| Subcategory | Tidak di MVP | Jika laporan mulai membutuhkan detail |
| Piutang/talangan | Fase lanjutan | Saat kebutuhan pencatatan sering muncul |
| Reconciliation | Fase lanjutan | Saat selisih saldo aktual sering terjadi |
| Offline transaction | Tidak didukung di MVP | Hanya bila penggunaan offline terbukti penting |

---

## 15. Definition of Done (DoD) umum

Satu fitur dinyatakan selesai bila:

- Requirement sesuai dokumen dan tidak melebar dari scope; UI berfungsi di mobile maupun desktop.
- Server-side validation dan ownership/authorization diterapkan; operasi keuangan multi-record berjalan atomik.
- Feature test untuk happy path dan edge case utama tersedia dan lulus; tidak ada error pada log untuk alur yang diuji.
- State loading, empty, error, dan success ditangani; tidak ada data dummy tertinggal di production path.
- Perubahan serta cara menjalankan migration dan test dijelaskan.

## 16. Prinsip keputusan produk

Setiap fitur baru harus menjawab kebutuhan nyata, memanfaatkan model domain yang sudah ada, dan tidak menambah kompleksitas tanpa alasan. Hindari kategori duplikatif, integrasi, multi-user, atau offline tanpa kebutuhan yang terbukti. Utamakan akurasi ledger, keamanan, dan backup data.
