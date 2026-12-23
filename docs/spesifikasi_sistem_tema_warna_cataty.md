# Spesifikasi Fitur Tema Warna — Cataty by Awanbeo

Dokumen ini berisi spesifikasi teknis, token CSS, logika *switcher* anti-*flash*, sinkronisasi PWA `theme-color`, serta panduan UI pemilih tema untuk **6 pilihan tema warna** di aplikasi **Cataty by Awanbeo**.

---

## 1. Ringkasan 6 Pilihan Tema

| ID (`data-theme`) | Nama Tampilan | Kategori | Karakter Visual | `meta[name="theme-color"]` |
| :--- | :--- | :--- | :--- | :---: |
| `samudra` *(default)* | **Samudra** | Terang | Biru Navy khas Cataty — tenang, rapi, netral | `#F2F7FB` |
| `sakura` | **Sakura** | Terang | Rose Berry & Blush lembut — hangat, manis, tetap kontras | `#FDF3F7` |
| `rimba` | **Rimba** | Terang | Forest Teal & Mint — adem, bernuansa pertumbuhan/tabungan | `#F1F8F6` |
| `lavender` | **Lavender** | Terang | Plum & Lilac lembut — modern, bersih, kontras tinggi | `#F5F3FC` |
| `grafit` | **Grafit** | Terang | Monokrom Slate/Charcoal — minimalis, fokus penuh pada angka | `#F4F5F7` |
| `malam` | **Malam** | Gelap | Midnight Navy (bukan hitam pekat) — nyaman di mata malam hari | `#0B1420` |

### Prinsip Wajib
1. **Warna Semantik Keuangan Tetap Konsisten:** Pada 5 tema terang (`samudra`, `sakura`, `rimba`, `lavender`, `grafit`), warna Pemasukan (`#0B7A4B`), Pengeluaran (`#C41E3A`), dan Peringatan (`#945D00`) **tidak berubah** agar pengguna tidak bingung membaca arus kas.
2. **Penyesuaian Dark Mode (`malam`):** Pada tema gelap, warna semantik dinaikkan kecerahannya (mint `#34D399`, koral `#FB7185`, amber `#FBBF24`) agar lolos kontras **WCAG 2.1 AA (>= 4.5:1)** di atas permukaan gelap.
3. **Offline-First & CSP Compliant:** Tidak ada aset eksternal. Semua perubahan tema murni memakai CSS Custom Properties (`[data-theme="..."]`) dan disimpan di `localStorage`.
4. **Anti-Flash (No FOUC):** Tema harus diterapkan sebelum *first paint* agar pengguna tema `malam` tidak terkena kilatan layar putih saat membuka/me-reload PWA.

---

## 2. Token CSS Lengkap (`themes.css`)

Terapkan token berikut pada root/CSS utama aplikasi. Pastikan seluruh komponen (Header, Hero Card, Strip 3 Kolom, Kartu Transaksi, Floating Dock, FAB `+`, Bottom Nav, Bottom Sheet, dan Badge) menggunakan variabel ini.

```css
/* ==========================================================================
   BASE / DEFAULT THEME: SAMUDRA (Biru Navy)
   ========================================================================== */
:root,
[data-theme="samudra"] {
  color-scheme: light;

  /* Brand / Primary */
  --color-primary: #0A4D7A;
  --color-primary-hover: #083D61;
  --color-accent: #2B8CE8;
  --color-link: #1565C0;
  --color-gold: #F5B82E;

  /* Hero Card */
  --hero-bg: linear-gradient(160deg, #0C588B 0%, #0A4D7A 65%, #083D61 100%);
  --hero-strip-bg: rgba(7, 36, 59, 0.42);
  --hero-strip-divider: rgba(255, 255, 255, 0.16);
  --hero-text: #FFFFFF;
  --hero-text-muted: #CBE2F4;
  --hero-income: #4ADE80;
  --hero-expense: #FDA4AF;

  /* Surfaces & Borders */
  --color-canvas: #F2F7FB;
  --color-surface-card: #FFFFFF;
  --color-surface-soft: #E6F0F8;
  --color-nav-active-bg: #E8F3FC;
  --color-border-subtle: #D5E2EE;
  --color-border-input: #748DA6;

  /* Typography */
  --color-text-primary: #0B2545;
  --color-text-muted: #4B647D;
  --color-text-subtle: #56708A;
  --color-text-on-primary: #FFFFFF;

  /* Finance Semantics (Light) */
  --color-income-text: #0B7A4B;
  --color-income-bg: #E6F6EE;
  --color-expense-text: #C41E3A;
  --color-expense-bg: #FCEBEF;
  --color-warning-text: #945D00;
  --color-warning-bg: #FEF6E4;
  --color-warning-border: #F5B82E;
  --color-info-text: #0E5A9C;
  --color-info-bg: #E8F3FC;

  /* Shadows */
  --shadow-card: 0 2px 10px rgba(10, 77, 122, 0.06);
  --shadow-hero: 0 8px 24px rgba(10, 77, 122, 0.18);
  --shadow-dock: 0 6px 20px rgba(11, 37, 69, 0.12);
  --shadow-fab: 0 6px 16px rgba(10, 77, 122, 0.30);
}

/* ==========================================================================
   THEME 2: SAKURA (Pink Rose Berry)
   ========================================================================== */
[data-theme="sakura"] {
  color-scheme: light;

  --color-primary: #A6265C;
  --color-primary-hover: #871D49;
  --color-accent: #E35D94;
  --color-link: #A6265C;

  --hero-bg: linear-gradient(160deg, #B82D68 0%, #A6265C 65%, #821B46 100%);
  --hero-strip-bg: rgba(74, 12, 38, 0.38);
  --hero-text-muted: #F9D2E3;

  --color-canvas: #FDF3F7;
  --color-surface-card: #FFFFFF;
  --color-surface-soft: #F9E6EE;
  --color-nav-active-bg: #FCE7F0;
  --color-border-subtle: #EED5E0;
  --color-border-input: #9E6E83;

  --color-text-primary: #3A1224;
  --color-text-muted: #6E4457;
  --color-text-subtle: #7D5366;

  --color-info-text: #8F1F4E;
  --color-info-bg: #FCE7F0;

  --shadow-card: 0 2px 10px rgba(166, 38, 92, 0.06);
  --shadow-hero: 0 8px 24px rgba(166, 38, 92, 0.20);
  --shadow-dock: 0 6px 20px rgba(58, 18, 36, 0.12);
  --shadow-fab: 0 6px 16px rgba(166, 38, 92, 0.30);
}

/* ==========================================================================
   THEME 3: RIMBA (Hijau Forest Teal)
   ========================================================================== */
[data-theme="rimba"] {
  color-scheme: light;

  --color-primary: #115E52;
  --color-primary-hover: #0C493F;
  --color-accent: #2AA18B;
  --color-link: #0F6B5C;

  --hero-bg: linear-gradient(160deg, #167062 0%, #115E52 65%, #0B443B 100%);
  --hero-strip-bg: rgba(7, 46, 40, 0.42);
  --hero-text-muted: #C5EAE3;

  --color-canvas: #F1F8F6;
  --color-surface-card: #FFFFFF;
  --color-surface-soft: #E3F2EE;
  --color-nav-active-bg: #E4F5F0;
  --color-border-subtle: #CFE4DE;
  --color-border-input: #6A8E86;

  --color-text-primary: #0D2B26;
  --color-text-muted: #46635E;
  --color-text-subtle: #52706B;

  --color-info-text: #0F5E52;
  --color-info-bg: #E4F5F0;

  --shadow-card: 0 2px 10px rgba(17, 94, 82, 0.06);
  --shadow-hero: 0 8px 24px rgba(17, 94, 82, 0.18);
  --shadow-dock: 0 6px 20px rgba(13, 43, 38, 0.12);
  --shadow-fab: 0 6px 16px rgba(17, 94, 82, 0.30);
}

/* ==========================================================================
   THEME 4: LAVENDER (Ungu Plum)
   ========================================================================== */
[data-theme="lavender"] {
  color-scheme: light;

  --color-primary: #543B94;
  --color-primary-hover: #422D75;
  --color-accent: #8566D6;
  --color-link: #543B94;

  --hero-bg: linear-gradient(160deg, #6347AB 0%, #543B94 65%, #3E2A70 100%);
  --hero-strip-bg: rgba(38, 23, 77, 0.42);
  --hero-text-muted: #DDD4F7;

  --color-canvas: #F5F3FC;
  --color-surface-card: #FFFFFF;
  --color-surface-soft: #ECE8F9;
  --color-nav-active-bg: #EEE9FC;
  --color-border-subtle: #DCD5F0;
  --color-border-input: #7D719E;

  --color-text-primary: #1E1638;
  --color-text-muted: #564B73;
  --color-text-subtle: #645882;

  --color-info-text: #4C3488;
  --color-info-bg: #EEE9FC;

  --shadow-card: 0 2px 10px rgba(84, 59, 148, 0.06);
  --shadow-hero: 0 8px 24px rgba(84, 59, 148, 0.20);
  --shadow-dock: 0 6px 20px rgba(30, 22, 56, 0.12);
  --shadow-fab: 0 6px 16px rgba(84, 59, 148, 0.30);
}

/* ==========================================================================
   THEME 5: GRAFIT (Monokrom Minimalis)
   ========================================================================== */
[data-theme="grafit"] {
  color-scheme: light;

  --color-primary: #1F2937;
  --color-primary-hover: #111827;
  --color-accent: #4B5563;
  --color-link: #1F2937;

  --hero-bg: linear-gradient(160deg, #2B3646 0%, #1F2937 65%, #111827 100%);
  --hero-strip-bg: rgba(11, 15, 25, 0.45);
  --hero-text-muted: #D1D5DB;

  --color-canvas: #F4F5F7;
  --color-surface-card: #FFFFFF;
  --color-surface-soft: #E5E7EB;
  --color-nav-active-bg: #E5E7EB;
  --color-border-subtle: #D1D5DB;
  --color-border-input: #6B7280;

  --color-text-primary: #111827;
  --color-text-muted: #4B5563;
  --color-text-subtle: #6B7280;

  --color-info-text: #1F2937;
  --color-info-bg: #E5E7EB;

  --shadow-card: 0 2px 10px rgba(17, 24, 39, 0.06);
  --shadow-hero: 0 8px 24px rgba(17, 24, 39, 0.20);
  --shadow-dock: 0 6px 20px rgba(17, 24, 39, 0.12);
  --shadow-fab: 0 6px 16px rgba(17, 24, 39, 0.30);
}

/* ==========================================================================
   THEME 6: MALAM (Dark Mode — Midnight Navy)
   ========================================================================== */
[data-theme="malam"] {
  color-scheme: dark;

  --color-primary: #1A5685;
  --color-primary-hover: #226AA3;
  --color-accent: #4DA3F5;
  --color-link: #60B2FF;
  --color-gold: #F5B82E;

  --hero-bg: linear-gradient(160deg, #164972 0%, #103554 65%, #0B253C 100%);
  --hero-strip-bg: rgba(7, 17, 28, 0.52);
  --hero-strip-divider: rgba(255, 255, 255, 0.12);
  --hero-text: #F0F6FC;
  --hero-text-muted: #9FC2E0;
  --hero-income: #34D399;
  --hero-expense: #FDA4AF;

  --color-canvas: #0B1420;
  --color-surface-card: #132133;
  --color-surface-soft: #1B2E46;
  --color-nav-active-bg: #1B334F;
  --color-border-subtle: #223752;
  --color-border-input: #4A6685;

  --color-text-primary: #EEF4FA;
  --color-text-muted: #93AAC2;
  --color-text-subtle: #7B94B0;
  --color-text-on-primary: #FFFFFF;

  /* Finance Semantics (Dark — High Contrast) */
  --color-income-text: #34D399;
  --color-income-bg: rgba(16, 185, 129, 0.16);
  --color-expense-text: #FB7185;
  --color-expense-bg: rgba(244, 63, 94, 0.16);
  --color-warning-text: #FBBF24;
  --color-warning-bg: rgba(245, 184, 46, 0.14);
  --color-warning-border: rgba(245, 184, 46, 0.45);
  --color-info-text: #60B2FF;
  --color-info-bg: rgba(77, 163, 245, 0.15);

  /* Shadows (lebih dalam untuk permukaan gelap) */
  --shadow-card: 0 2px 12px rgba(0, 0, 0, 0.28);
  --shadow-hero: 0 10px 28px rgba(0, 0, 0, 0.42);
  --shadow-dock: 0 8px 24px rgba(0, 0, 0, 0.48);
  --shadow-fab: 0 6px 18px rgba(0, 0, 0, 0.45);
}
```

---

## 3. Implementasi Anti-Flash & Theme Switcher

### 3.1 Konfigurasi Tema (`themeConfig.ts` / `themeConfig.js`)

```ts
export type ThemeId =
  | 'samudra'
  | 'sakura'
  | 'rimba'
  | 'lavender'
  | 'grafit'
  | 'malam';

export interface ThemeOption {
  id: ThemeId;
  label: string;
  description: string;
  primary: string;
  canvas: string;
  isDark?: boolean;
}

export const THEME_STORAGE_KEY = 'cataty_theme';

export const THEMES: ThemeOption[] = [
  { id: 'samudra',  label: 'Samudra',  description: 'Biru tenang',   primary: '#0A4D7A', canvas: '#F2F7FB' },
  { id: 'sakura',   label: 'Sakura',   description: 'Pink lembut',   primary: '#A6265C', canvas: '#FDF3F7' },
  { id: 'rimba',    label: 'Rimba',    description: 'Hijau adem',    primary: '#115E52', canvas: '#F1F8F6' },
  { id: 'lavender', label: 'Lavender', description: 'Ungu modern',   primary: '#543B94', canvas: '#F5F3FC' },
  { id: 'grafit',   label: 'Grafit',   description: 'Monokrom rapi', primary: '#1F2937', canvas: '#F4F5F7' },
  { id: 'malam',    label: 'Malam',    description: 'Mode gelap',    primary: '#1A5685', canvas: '#0B1420', isDark: true },
];

export const THEME_COLOR_MAP: Record<ThemeId, string> = {
  samudra: '#F2F7FB',
  sakura: '#FDF3F7',
  rimba: '#F1F8F6',
  lavender: '#F5F3FC',
  grafit: '#F4F5F7',
  malam: '#0B1420',
};

export function applyTheme(themeId: ThemeId): void {
  const validId: ThemeId = themeId in THEME_COLOR_MAP ? themeId : 'samudra';
  document.documentElement.setAttribute('data-theme', validId);
  localStorage.setItem(THEME_STORAGE_KEY, validId);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', THEME_COLOR_MAP[validId]);
  }
}

export function getSavedTheme(): ThemeId {
  const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
  return saved && saved in THEME_COLOR_MAP ? saved : 'samudra';
}
```

### 3.2 Script Anti-Flash di `<head>` (`index.html`)

Letakkan skrip ini tepat sebelum stylesheet utama agar tidak ada kilatan putih (*FOUC*) saat membuka aplikasi dalam mode `malam` atau tema lain.

> **Catatan CSP:** Jika CSP aplikasi menggunakan `script-src 'self'` tanpa `'unsafe-inline'`, pindahkan isi skrip ini ke file kecil lokal `/theme-init.js` dan muat secara sinkron (`<script src="/theme-init.js"></script>` tanpa `defer`/`async`) di dalam `<head>`.

```html
<meta name="theme-color" content="#F2F7FB" />
<script>
  (function () {
    var map = {
      samudra: '#F2F7FB',
      sakura: '#FDF3F7',
      rimba: '#F1F8F6',
      lavender: '#F5F3FC',
      grafit: '#F4F5F7',
      malam: '#0B1420'
    };
    try {
      var t = localStorage.getItem('cataty_theme') || 'samudra';
      if (!map[t]) t = 'samudra';
      document.documentElement.setAttribute('data-theme', t);
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', map[t]);
    } catch (e) {}
  })();
</script>
```

---

## 4. Spesifikasi UI Pemilih Tema (Halaman `Lainnya`)

### Penempatan
- Tambahkan baris menu baru **"Tema Tampilan"** di dalam kartu **Pengaturan & Data Master** pada halaman `Lainnya` (di atas `Pencadangan & Ekspor Data`).
- Menampilkan subteks nama tema aktif saat ini (contoh: `Samudra`, `Sakura`, `Malam`) serta titik warna *preview* kecil di sisi kanan sebelum panah `>`.
- Mengetuk baris akan membuka **Bottom Sheet "Tema Tampilan"** (konsisten dengan pola interaksi aplikasi).

### Tata Letak Bottom Sheet (Mobile `375px`)
- **Grid 2 Kolom × 3 Baris** (`grid-template-columns: repeat(2, 1fr); gap: 12px;`).
- **Setiap Kartu Tema:**
  - Tinggi minimal `64px` (target sentuh nyaman >= `44px`).
  - Latar kartu mengikuti `--color-surface-card`, radius `14px`, border `1.5px solid var(--color-border-subtle)`.
  - **Swatch Preview (Kiri):** Lingkaran `28px × 28px` terbelah diagonal/dua warna (warna `primary` + warna `canvas`) atau lingkaran `primary` dengan ring `canvas`.
  - **Label (Tengah):** Nama tema (`14px SemiBold`) + subteks singkat (`11.5px Muted`, misal *Mode gelap*).
  - **State Aktif:** Border `2px solid var(--color-primary)`, latar lembut `var(--color-nav-active-bg)`, dan ikon centang `✓` di pojok kanan atas kartu.
- **Perubahan Instan:** Mengetuk kartu langsung memanggil `applyTheme(id)` tanpa perlu tombol "Simpan" (langsung terlihat perubahan di latar belakang *scrim*).

---

## 5. Checklist Penerimaan (Acceptance Criteria)

- [ ] Seluruh 6 tema (`samudra`, `sakura`, `rimba`, `lavender`, `grafit`, `malam`) berfungsi penuh di semua 5 tab (`Transaksi`, `Akun`, `Laporan`, `Utang`, `Lainnya`) termasuk *Bottom Sheet*, *Toast*, dan *Empty State*.
- [ ] Pilihan tema tersimpan di `localStorage` (`cataty_theme`) dan tetap aktif setelah *reload* atau dibuka ulang dalam kondisi **100% offline**.
- [ ] Tidak terjadi *flash* layar putih saat *reload* pada tema `malam`.
- [ ] Tag `<meta name="theme-color">` ikut berubah dinamis mengikuti warna kanvas tema aktif (status bar HP sinkron).
- [ ] Warna semantik keuangan (`Masuk` hijau, `Keluar` merah, `Perlu Sinkron` amber) tetap terbaca tajam dengan kontras >= 4.5:1 di semua 6 tema.
- [ ] Semua angka tetap menggunakan `tabular-nums` dan font `Outfit` lokal (tidak ada request jaringan eksternal).