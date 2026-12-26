# Sitemap & Alur Pengguna — Cataty (v1.6.0)

Dokumen ini memetakan seluruh tampilan dan alur interaksi aktual **Cataty v1.4.2** (navigasi berbasis state tab in-memory di `src/App.vue`, mendukung *tap* Bottom Navigation maupun *swipe* horizontal antar 5 tab utama).

---

## 1. Sitemap & Hierarki Navigasi

```mermaid
flowchart TD
  Splash["Brand Splash Screen\n(Navy #0A4D7A, Tap-to-Skip)"] --> App["Cataty PWA Shell"]
  App --> Nav["Bottom Navigation (5 Tab + Swipe Horizontal)"]
  Nav --> Tx["1. Transaksi (Layar Awal)"]
  Nav --> Acc["2. Akun"]
  Nav --> Rep["3. Laporan"]
  Nav --> Debt["4. Utang"]
  Nav --> More["5. Lainnya"]

  Tx --> TxHero["Hero Card Navy: Saldo Tersedia,\nLipatan Total Aset & Net Worth,\nStrip Masuk | Keluar | Selisih"]
  Tx --> TxList["Daftar Transaksi Kompak (Tap -> Rincian / Edit / Hapus)"]
  Tx --> TxDock["Floating Dock: Slider Tanggal < ... > + FAB +"]
  TxDock --> TxModal["Bottom Sheet TransactionFormModal\n(AccountPickerSheet + Tab 3 Kolom + Simpan)"]

  Acc --> AccSheet["Modal Akun Terpadu (Half-Screen):\nSesuaikan | Edit | Arsipkan + Riwayat Lazy Load"]
  Acc --> AccFab["FAB + -> Bottom Sheet Akun Baru"]

  Rep --> RepSummary["Ringkasan: 3 Kolom Putih + Donut SVG\n(Tap Donut Keluar/Masuk) + Sheet Kategori + Tren 6 Bln"]
  Rep --> RepMonthly["Bulanan: Rekap Arus Saldo Bulanan\n(Dock 1 Baris: Slider Des 2026 + Tombol Bulanan/Ringkasan)"]

  Debt --> DebtMine["Tab Utang Saya (Bottom Sheet Catat & Bayar Cicilan)"]
  Debt --> DebtOthers["Tab Orang Berutang (Bottom Sheet Catat & Terima Bayar)"]

  More --> CatPage["Kategori (Floating Tab + FAB + | Tap -> Edit/Hapus | Palet 15 Warna)"]
  More --> MerPage["Merchant (FAB + | Bottom Sheet Tambah/Edit)"]
  More --> BudPage["Anggaran (FAB + di Luar Transition | Bottom Sheet Atur)"]
  More --> RecPage["Transaksi Berulang (FAB + | Flow Sama dgn Transaksi)"]
  More --> DispPage["Preferensi Tampilan (6 Tema Warna + Format k/jt + Hide Rp)"]
  More --> BkpPage["Pencadangan & Ekspor Data (Google Drive, JSON, CSV)"]
  More --> GuidePage["Panduan (6 Topik Akordeon + Putar Ulang Onboarding 4 Slide)"]
```

---

## 2. Inventaris Halaman / Tampilan

1. **Transaksi (Layar Awal):**
   - **Hero Card Navy** (eksklusif halaman ini): `Saldo Tersedia`, tombol ikon mata (lipatan `Total Aset` & `Net Worth` tersimpan di `localStorage`), dan strip transparan `Masuk | Keluar | Selisih` hari terpilih.
   - Banner pengingat **Transaksi Berulang** jatuh tempo (badge `Saldo akun tidak cukup` + tombol `Catat`).
   - Daftar transaksi kompak 1 baris untuk tanggal terpilih — **tap baris** membuka rincian, catatan, item multi-item, serta aksi **`Edit`** & **`Hapus`**.
   - **Floating dock bawah:** Slider tanggal `< ... >` (popover pilih tanggal + tombol `Hari Ini`, titik Coin Gold saat hari ini) sejajar dengan **FAB `+`**.
   - Saat *drill-down* aktif (dari luar), tampil bar pencarian & filter lengkap + tombol `Kembali ke Harian`.
2. **Akun:**
   - Header info murni + ringkasan putih **`Total Saldo Tersedia`** & **`Total Non-Tersedia`**.
   - Diurutkan **`Saldo Tersedia` di atas `Non-Tersedia`**, lalu paling sering dipakai (`sortAccountsByUsage`).
   - **FAB `+`** kanan bawah membuka Bottom Sheet `Akun Baru`.
   - **Tap akun** membuka **modal setengah layar terpadu**: Zone 1 Info & Saldo → Zone 2 **`Sesuaikan | Edit | Arsipkan`** → Zone 3 **Riwayat Transaksi** (*scrollable lazy load* `+15`/batch, perspektif transfer `Ke`/`Dari`, tap baris untuk **`Edit`** lewat `TransactionFormModal` atau **`Hapus`** inline).
3. **Laporan:**
   - **Floating dock 1 baris (`h-12`):** Slider Periode ramping `< Des 2026 >` (khusus `Ringkasan`, popover `Bulan Ini | Tahun Ini | Kustom`) sejajar dengan tombol teks bersih **`Bulanan`** / **`Ringkasan`**. *(Pengaturan anggaran dipusatkan di `Lainnya → Anggaran`.)*
   - **`Ringkasan`:** header info murni, strip putih 3 kolom (`Masuk | Keluar | Selisih`), **Donut Chart SVG ringan** (*ketuk seluruh area grafik* untuk berganti `Pengeluaran ↔ Pemasukan`), **Bottom Sheet rincian kategori** (*lazy load* `+15`), dan **Tren 6 Bulan Terakhir** yang bisa ditap.
   - **`Bulanan`:** kartu **Rekap Arus Saldo Bulanan** (`Saldo Awal`, `Pemasukan`, `Pengeluaran`, `Selisih`, `Penyesuaian Saldo`, `Saldo Akhir`).
4. **Utang:**
   - Header info murni + ringkasan putih 2 kolom (`Utang Saya | Utang Orang ke Saya`).
   - **Floating dock bawah:** 2 tab pill **`Utang Saya | Orang Berutang`** (`#C41E3A` / `#0B7A4B`) sejajar dengan **FAB `+`** (membuka form sesuai tab aktif).
   - Bagian `Sudah Lunas (N)` terlipat secara default; cicilan dapat diperluas (*expandable*).
5. **Lainnya (Menu & Footer + 5 Sub-Halaman):**
   - Menu utama `Pengaturan & Data Master` + **Footer** aplikasi (versi, **`Cek pembaruan`**, Awanbeo, Kebijakan Privasi, Syarat & Ketentuan).
   - **Kelola Kategori:** header info murni, floating 2 tab **`Pengeluaran | Pemasukan`** + **FAB `+`**, **tap baris** untuk membuka drawer `Edit`/`Hapus` (seluruh kategori bawaan non-kunci dapat diedit; 3 kategori sistem terkunci hanya bisa ganti warna), Bottom Sheet dengan **palet 15 warna kurasi + `Kustom`** anti-duplikat.
   - **Daftar Merchant:** header info murni, **FAB `+`**, Bottom Sheet tambah/edit, arsip & aktifkan kembali.
   - **Anggaran:** header info murni, **FAB `+`** dirender di luar `<Transition>` di `App.vue` (`z-[35]`) agar selalu stabil di iOS Safari, Bottom Sheet `Atur Anggaran`.
   - **Transaksi Berulang:** header info murni, **FAB `+`**, Bottom Sheet identik dengan `TransactionFormModal` (tab 3 kolom floating `Keluar | Masuk | Transfer` samping `Simpan`, auto-open `AccountPickerSheet`, urutan *speed-first*), kartu dengan badge `Jatuh Tempo` / `Saldo kurang` / `Dijeda`.
   - **Pencadangan & Ekspor Data:** Google Drive (Popup + Redirect Mode PWA, `Sinkronkan Sekarang`, dialog konflik, panel lipat `Opsi Lanjutan` + `Riwayat Versi`), Export/Import JSON, dan Export CSV.

---

## 3. Alur Pengguna Utama (Key Flows)

### 3.1 Catat Transaksi Cepat (`TransactionFormModal` & `RecurringView`)
1. Tap **`FAB +`** di kanan bawah.
2. Bottom Sheet terbuka dengan default **`Keluar`** (tab 3 kolom floating di bawah) dan langsung memunculkan **`AccountPickerSheet`** (Grid 3 kolom ↔ Daftar bersaldo) jika akun > 1.
   - Untuk **`Transfer`**, picker berjalan 2 langkah (**`1/2` Dari** → **`2/2` Ke**).
   - Pindah `Keluar ↔ Masuk` tidak membuka ulang picker; pindah `Keluar/Masuk ↔ Transfer` otomatis membuka ulang picker.
3. Setelah akun dipilih, kursor otomatis fokus ke **Nominal**.
4. Isi nominal → judul (atau tap 1 dari 6 *quick chips* histori) → kategori (opsional buka **`+ Opsi Lainnya`** untuk Merchant, Multi-Item, Catatan) → tap **`Simpan`**.

### 3.2 Edit & Hapus Langsung di Baris (Transaksi, Akun, Kategori)
- **`Transaksi`:** Tap baris transaksi → drawer rincian terbuka → tap **`Edit`** atau **`Hapus`** (dengan modal konfirmasi).
- **`Akun`:** Tap akun → pada zona riwayat bawah, tap baris transaksi → **`Edit`** (memakai `TransactionFormModal`) atau **`Hapus`** (konfirmasi inline).
- **`Kategori`:** Tap baris kategori → drawer aksi terbuka → **`Edit`** (nama/induk/warna untuk kategori biasa & bawaan non-kunci; warna saja untuk 3 kategori sistem terkunci) atau **`Hapus`** (untuk kategori buatan sendiri).

### 3.3 Kelola Warna Kategori Unik
1. Buka **Lainnya → Kelola Kategori** → tap **`FAB +`**.
2. Warna kategori otomatis terpilih dari slot **unik** pertama di palet 15 warna.
3. Warna yang sudah dipakai kategori lain berlabel **`Pakai`**; bila tetap dipilih, muncul peringatan nama kategori pemilik warna, tombol `Simpan` nonaktif, dan tersedia tombol 1-tap **`Warna Lain`**.

### 3.4 Pembaruan Aplikasi *In-App* (PWA)
1. Saat aplikasi mendeteksi versi baru (otomatis saat `visibilitychange` atau lewat tombol **`Cek pembaruan`** di footer `Lainnya`), muncul banner **`Versi baru tersedia`** dengan tombol Coin Gold **`Perbarui`**.
2. Tap **`Perbarui`** → `SKIP_WAITING` → menunggu `controllerchange` → reload bersih dengan cache-busting `?_r=...` (langsung dibersihkan saat boot).

### 3.5 Sinkronisasi & OAuth Redirect Mode (PWA Standalone)
1. Buka **Lainnya → Pencadangan & Ekspor Data** (atau tap pill header kontekstual bila tampil).
2. Di PWA *standalone*, login Google berjalan lewat **OAuth 2.0 Redirect Mode** dengan CSRF `state` sekali pakai (`sessionStorage`).
3. Tekan **`Sinkronkan Sekarang`**: upload otomatis bila aman, atau menahan upload dan menampilkan pilihan konflik (`Pulihkan dari Drive` / `Timpa Drive`) bila versi remote berbeda.
