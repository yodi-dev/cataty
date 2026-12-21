# Design System — Cataty (Biru Langit & Awan)

Panduan visual, token warna, tipografi, dan standar interaksi antarmuka **Cataty** yang disinkronkan dengan implementasi aktual di `src/style.css` dan komponen Vue.

---

## 1. Filosofi Desain: *Sky & Cloud Minimalism*

- **Tenang & Terpercaya (*Calm Blue*):** Nuansa biru langit memberi kesan lapang dan tenang saat mengelola keuangan harian, sementara permukaan putih awan menjaga keterbacaan angka tetap tajam.
- **Akurat & Mudah Dipindai:** Seluruh angka nominal memakai `tabular-nums` agar digit Rupiah sejajar vertikal.
- **Kontras Terjamin (WCAG AA ≥ 4.5:1):** Teks putih pada tombol biru memakai **Sky 700 (`#0369A1`)**, sedangkan kartu hero memakai gradien langit dalam (`#0C4A6E → #075985 → #0369A1`) agar teks putih dan sub-panel `bg-black/15` tetap kontras tinggi.
- **Thumb-Zone & Safe-Area Ready:** Dirancang untuk penggunaan satu tangan di ponsel dengan `safe-top-header`, `safe-bottom-nav`, dan `safe-bottom-sheet`.

---

## 2. Palet Warna & Token Semantik

### 2.1 Token CSS Aktual (`src/style.css`)

| Token CSS | Nilai | Kegunaan |
|---|---|---|
| `--color-sky-canvas` | `#F0F9FF` (`sky-50`) | Nuansa dasar canvas |
| `--color-cloud-white` | `#FFFFFF` (`white`) | Permukaan kartu, modal, bottom sheet |
| `--color-cloud-edge` | `#E0F2FE` (`sky-100`) | Border halus kartu & garis pemisah |
| `--color-sky-bold` | `#0369A1` (`sky-700`) | Tombol utama (CTA), link, tab aktif, accent form |
| `--color-sky-accent` | `#0EA5E9` (`sky-500`) | Focus ring input & highlight aksen |
| `--color-sky-deep` | `#0C4A6E` (`sky-900`) | Ujung gelap gradien hero card & toast info |

Latar belakang `body` memakai gradien vertikal halus:
`linear-gradient(180deg, #e0f2fe 0%, #f0f9ff 38%, #f8fafc 100%)` *(tanpa `background-attachment: fixed` agar repaint halus di iOS Safari).*

### 2.2 Warna Semantik Keuangan

| Peran | Hex (Tailwind) | Latar Badge | Penggunaan |
|---|---|---|---|
| **Pemasukan (`income`)** | `#047857` (`emerald-700`) | `#ECFDF5` (`emerald-50`) | Nominal masuk (`+Rp...`), panah masuk |
| **Pengeluaran (`expense`)** | `#BE123C` (`rose-700`) | `#FFF1F2` (`rose-50`) | Nominal keluar (`-Rp...`), error toast, status `Melebihi` |
| **Transfer (`transfer`)** | `#0369A1` (`sky-700`) | `#E0F2FE` (`sky-100`) | Perpindahan antar-akun, badge transfer |
| **Peringatan / Pending** | `#B45309` (`amber-700`) | `#FFFBEB` (`amber-50`) | Status offline/pending/konflik Drive, budget ≥ 80% |

### 2.3 Gradien Hero Card (`Available Balance`)
```css
background: linear-gradient(135deg, #0c4a6e 0%, #075985 52%, #0369a1 100%);
box-shadow: 0 10px 25px -5px rgba(7, 89, 133, 0.28);
```
Sub-panel **Total Aset** dan **Net Worth** menggunakan `bg-black/15` agar kontras teks `text-white` / `text-sky-50` tetap tajam, dilengkapi tombol toggle privasi ikon mata (`Eye`/`EyeOff`).

---

## 3. Tipografi & Skala Teks

```css
font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
```
*(Aplikasi tidak memuat file webfont `Inter` eksternal agar 100% instan offline — fallback ke font sistem perangkat secara native.)*

- **Angka Keuangan:** wajib memakai `tabular-nums`.
- **Skala Hierarki:**
  - *Hero Available Balance:* `text-3xl` (`30px`), `font-bold`, `tracking-tight`, `tabular-nums`
  - *Page / Section Heading:* `text-base` (`16px`), `font-bold`, `text-slate-900`
  - *Card Title:* `text-sm` (`14px`), `font-semibold`/`font-bold`, `text-slate-900`
  - *Caption / Meta / Tanggal:* `text-[11px]`–`text-xs` (`11–12px`), `text-slate-600`

---

## 4. Layout, Spasi & Elevasi

- **Container Utama:** `max-w-3xl mx-auto px-4` (seragam di Header, Main, dan Bottom Nav), `pb-28` agar item terbawah tidak tertutup Bottom Nav.
- **Border Radius:** Kartu utama `rounded-2xl`, bottom sheet mobile `rounded-t-3xl sm:rounded-2xl`, input/tombol `rounded-xl`, badge `rounded-full`.
- **Surface Kartu Standar:** flat border `bg-white border border-sky-100 rounded-2xl` (tanpa shadow berat).
- **Floating Action Button (`+ Catat`):** `shadow-lg shadow-sky-600/30`.

---

## 5. Aturan Interaksi, Kontrol Form & Aksesibilitas

1. **Ikonografi (`@lucide/vue`):** gunakan vektor Lucide seragam; ikon dekoratif diberi `aria-hidden="true"`, tombol ikon wajib memiliki `aria-label`.
2. **Target Sentuh & Mobile iOS:**
   - Target tombol utama & aksi utama `min-h-11` (`44px`), dengan beberapa tombol ikon kompak di kartu daftar memakai `min-h-10` (`40px`).
   - Pada perangkat sentuh (`@media (pointer: coarse)`), elemen input & `<select>` memakai `font-size: 1rem` (`16px`) untuk mencegah *auto-zoom* iOS Safari.
   - `<select>` global diseragamkan dengan `appearance: none`, ikon chevron vektor, `padding-inline-end: 2.35rem`, dan `ellipsis`.
3. **Motion & Transisi:** token `--ease-enter` / `--ease-exit` (`110–220ms`), feedback taktil `active:scale-[0.98]`, transisi `page-fade`, `sheet-modal`, `toast-pop`, `collapse-fade`, serta dukungan penuh `@media (prefers-reduced-motion: reduce)`.
4. **Modal & Fokus (`useModalBehavior.js`):** scroll-lock memakai reference counter, stack `Escape` (hanya modal teratas yang ditutup), focus trap opsional via `containerRef`, dan pemulihan fokus ke elemen pemicu saat modal ditutup.
5. **Toast Notification:** ditempatkan setelah seluruh modal dengan `z-[60]`, memakai `role="alert"`/`aria-live="assertive"` warna merah (`bg-rose-700`) untuk error dan `role="status"` (`bg-sky-900`) untuk info.

---

## 6. Pola Komponen Inti

- **Top App Bar:** Kiri ikon awan + nama `Cataty` + badge versi (`v__APP_VERSION__`), kanan pill status **Google Drive Sync** (amber untuk offline/pending/konflik, biru langit untuk lainnya; `aria-label` dinamis menyertakan status teks).
- **Hero Sky Card:** Menampilkan `Available Balance`, tombol privasi ikon mata, dan sub-panel `Total Aset` / `Net Worth`.
- **Bottom Navigation (5 Slot):** `Beranda` | `Riwayat` | **`+ Catat` (FAB)** | `Laporan` | `Lainnya`.
- **Currency Input:** mendukung `allowZero`, `allowNegative` (khusus Reconcile dengan `inputmode="text"` agar tanda `-` tersedia di iOS), batas aman 15 digit, serta meneruskan atribut aksesibilitas (`aria-label`) langsung ke `<input>`.
