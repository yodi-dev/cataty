# Design System — Cataty (Biru Langit & Awan)

Panduan visual, token warna, tipografi, dan standar interaksi antarmuka **Cataty**. Disusun berdasarkan prinsip **ui-ux-pro-max** (*Minimalism & Swiss Style* + *Personal Finance Tracker* + *Mobile-First Accessibility*) dengan tema **"Biru Langit & Awan"** (*Sky & Cloud*).

---

## 1. Filosofi Desain: *Sky & Cloud Minimalism*

- **Tenang & Terpercaya (*Calm Blue*):** Warna biru langit memberi kesan lapang, jernih, dan tenang saat mengelola keuangan harian, sementara permukaan putih awan menjaga keterbacaan angka tetap tajam.
- **Akurat & Mudah Dipindai:** Seluruh angka nominal memakai `tabular-nums` agar digit Rupiah sejajar vertikal.
- **Kontras Terjamin (WCAG AA >= 4.5:1):** Teks putih di atas tombol biru menggunakan **Sky 700 (`#0369A1`)** agar kontras tetap tinggi (`5.9:1`), sedangkan biru langit cerah (**Sky 400/500**) dipakai untuk aksen grafis, gradien kartu utama, dan indikator halus.
- **Thumb-Zone & Safe-Area Ready:** Dirancang untuk penggunaan satu tangan di ponsel utama, lengkap dengan *safe-area padding* dan target sentuh minimal `44×44px` (`48dp`).

---

## 2. Palet Warna & Token Semantik

### 2.1 Warna Dasar (Biru Langit & Awan)

| Token CSS | Nama Visual | Hex (Tailwind) | Kegunaan |
|---|---|---|---|
| `--bg-canvas` | **Morning Sky Mist** | `#F0F9FF` (`sky-50`) | Latar belakang utama aplikasi (nuansa langit pagi lembut) |
| `--bg-surface` | **Cloud White** | `#FFFFFF` (`white`) | Kartu saldo, daftar transaksi, bottom sheet, modal |
| `--bg-surface-alt` | **Soft Cloud** | `#F8FAFC` (`slate-50`) | Baris tabel alternatif, input field background, header sekunder |
| `--border-cloud` | **Cloud Edge** | `#E0F2FE` (`sky-100`) / `#E2E8F0` (`slate-200`) | Garis pemisah tipis dan border kartu |
| `--text-primary` | **Deep Horizon** | `#0C4A6E` (`sky-950`) / `#0F172A` (`slate-900`) | Judul, nominal utama, label penting |
| `--text-secondary` | **Slate Mist** | `#475569` (`slate-600`) | Tanggal, nama merchant, keterangan sekunder (kontras >= 4.5:1) |
| `--brand-primary` | **Clear Sky Bold** | `#0369A1` (`sky-700`) | Tombol utama (CTA), teks link, tab aktif (kontras putih `5.9:1`) |
| `--brand-bright` | **Sky Accent** | `#0EA5E9` (`sky-500`) | Gradien kartu hero, fokus ring input, aksen ikon aktif |
| `--brand-soft` | **Sky Tint** | `#E0F2FE` (`sky-100`) | Latar badge aktif, highlight pill, hover ringan |

### 2.2 Warna Semantik Keuangan

| Peran | Hex (Tailwind) | Latar Badge (`-50`/`-100`) | Penggunaan |
|---|---|---|---|
| **Pemasukan (`income`)** | `#047857` (`emerald-700`) | `#ECFDF5` (`emerald-50`) | Nominal masuk (`+Rp...`), panah masuk |
| **Pengeluaran (`expense`)** | `#BE123C` (`rose-700`) | `#FFF1F2` (`rose-50`) | Nominal keluar (`-Rp...`), panah keluar |
| **Transfer (`transfer`)** | `#0369A1` (`sky-700`) | `#E0F2FE` (`sky-100`) | Perpindahan antar-akun, badge transfer |
| **Peringatan / Pending** | `#B45309` (`amber-700`) | `#FFFBEB` (`amber-50`) | Status *pending backup* offline, budget > 80% |

### 2.3 Gradien Hero Card (Available Balance)
Kartu utama di Beranda menggunakan gradien halus langit cerah yang tetap menjaga keterbacaan teks putih:
```css
background: linear-gradient(135deg, #0369A1 0%, #0284C7 55%, #0EA5E9 100%);
```
*(Dengan shadow lembut `0 10px 25px -5px rgba(2, 132, 199, 0.25)`.)*

---

## 3. Tipografi & Skala Teks

Menggunakan **Inter** (gaya *Minimal Swiss* untuk dashboard finansial) dengan fallback *system-ui* agar rendering instan saat offline.

```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
```

- **Aturan Angka Keuangan:** Seluruh saldo, nominal transaksi, dan laporan wajib memakai `font-variant-numeric: tabular-nums;` (`tabular-nums` di Tailwind).
- **Skala Hierarki:**
  - *Hero Available Balance:* `28px–32px`, `font-bold`, `tracking-tight`, `tabular-nums`
  - *Page / Section Heading:* `18px`, `font-semibold`, `text-slate-900`
  - *Card Title / Tx Title:* `14px–15px`, `font-medium`, `text-slate-900`
  - *Caption / Meta / Tanggal:* `12px`, `font-normal`, `text-slate-600`

---

## 4. Token Spasi, Radius & Elevasi

Mengikuti ritme **4px / 8px** untuk kepadatan dashboard yang nyaman:
- **Container Mobile:** `max-w-lg mx-auto px-4` (gutter `16px`), `pb-28` agar daftar terbawah tidak tertutup Bottom Nav.
- **Container Desktop (`md:`):** `max-w-4xl mx-auto px-6`.
- **Border Radius:**
  - Kartu utama & Bottom Sheet: `rounded-2xl` (`16px`) / `rounded-t-3xl` (`24px`)
  - Input, Tombol & Item List: `rounded-xl` (`12px`)
  - Badge / Pill Kategori: `rounded-full`
- **Cloud Elevation (Shadow):**
  - Kartu standar: `bg-white border border-sky-100 shadow-xs`
  - Floating Action Button (`+ Catat`): `shadow-lg shadow-sky-600/30`

---

## 5. Aturan Interaksi, Ikon & Aksesibilitas (Standard `ui-ux-pro-max`)

1. **Ikonografi (`@lucide/vue`):**
   - Dilarang memakai emoji (🚀, 💰, ⚙️) sebagai ikon struktural/navigasi. Gunakan vektor SVG Lucide dengan ketebalan seragam (`:stroke-width="1.75"` atau `2`).
   - Ikon dekoratif di samping teks wajib diberi `aria-hidden="true"`. Tombol ikon tanpa teks wajib memiliki `aria-label`.
2. **Touch Target & Spasi Mobile:**
   - Semua tombol, item navigasi, dan kontrol aksi memiliki area sentuh minimal **`44×44px`** (`min-h-11 min-w-11`) dengan jarak antar target minimal **`8px`** (`gap-2`).
   - Bottom Navigation menghormati *safe area* perangkat: `padding-bottom: env(safe-area-inset-bottom)`.
3. **Feedback & Motion:**
   - Gunakan *press state* berbasis warna/opasitas (`active:scale-[0.98] active:bg-sky-800 transition-colors duration-150`), tanpa mengubah dimensi layout.
   - Hormati preferensi pengguna dengan `@media (prefers-reduced-motion: reduce)` untuk menonaktifkan animasi transisi.
4. **Kepatuhan Vue 3.5 + Tailwind:**
   - Gunakan `computed()` untuk semua saldo dan ringkasan turunan.
   - Selalu gunakan `:key="item.id"` pada `v-for`, hindari `v-if` dan `v-for` pada elemen yang sama, serta manfaatkan `v-memo` untuk daftar riwayat transaksi panjang.
   - Fokus keyboard & *screen reader* tidak boleh tertutup *sticky header/bottom bar*; modal/bottom sheet wajib memiliki tombol tutup yang jelas dan manajemen fokus.

---

## 6. Pola Komponen Inti

- **Top App Bar:** Kiri logo + nama `Cataty`, kanan indikator **Cloud Sync Status** (ikon awan biru/hijau = tersinkron, amber = *pending offline*, abu = belum terhubung).
- **Hero Sky Card:** Menampilkan `Available Balance` utama, lalu dua sub-kolom `Total Aset` & `Net Worth` di dalam panel semi-transparan (`bg-white/15 backdrop-blur-xs`).
- **Bottom Navigation (5 Slot):** `Beranda` | `Riwayat` | **`+ Catat` (FAB Biru Langit)** | `Laporan` | `Lainnya`.
- **Currency Input:** `inputmode="numeric"`, auto-format ribuan (`150.000`) saat mengetik, menyimpan integer murni (`150000`).
