<script setup>
import { ref, computed } from 'vue'
import {
  Cloud,
  Home,
  History,
  Plus,
  PieChart,
  LayoutGrid,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight
} from '@lucide/vue'

const activeTab = ref('beranda')

const navItems = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'laporan', label: 'Laporan', icon: PieChart },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid }
]

const tabTitle = computed(() => {
  const found = navItems.find((item) => item.id === activeTab.value)
  return found ? found.label : 'Beranda'
})

const formatRupiah = (value) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(value)
}
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <!-- Top App Bar -->
    <header class="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-sky-100">
      <div class="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <div
            class="w-9 h-9 rounded-xl bg-sky-700 text-white flex items-center justify-center shadow-xs"
            aria-hidden="true"
          >
            <Cloud class="w-5 h-5" :stroke-width="2" />
          </div>
          <div>
            <h1 class="text-base font-bold text-slate-900 leading-tight">Cataty</h1>
            <p class="text-[11px] text-slate-600 leading-tight">Keuangan Pribadi</p>
          </div>
        </div>

        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-sky-50 border border-sky-100 text-sky-800 text-xs font-medium flex items-center gap-1.5 hover:bg-sky-100 transition-colors"
          aria-label="Status cadangan Google Drive: belum terhubung"
          @click="activeTab = 'lainnya'"
        >
          <Cloud class="w-4 h-4 text-sky-600" aria-hidden="true" />
          <span>Offline Ready</span>
        </button>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1 max-w-3xl w-full mx-auto px-4 pt-4 pb-28 space-y-4">
      <template v-if="activeTab === 'beranda'">
        <!-- Hero Available Balance Card -->
        <section
          aria-label="Ringkasan Saldo"
          class="hero-sky-card rounded-2xl p-5 text-white space-y-4"
        >
          <div>
            <p class="text-xs font-medium text-sky-100 uppercase tracking-wider">
              Available Balance
            </p>
            <p class="text-3xl font-bold tracking-tight tabular-nums mt-1">
              {{ formatRupiah(0) }}
            </p>
          </div>

          <div class="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/20">
            <div class="bg-white/15 rounded-xl px-3 py-2">
              <p class="text-[11px] text-sky-100">Total Aset</p>
              <p class="text-sm font-semibold tabular-nums mt-0.5">{{ formatRupiah(0) }}</p>
            </div>
            <div class="bg-white/15 rounded-xl px-3 py-2">
              <p class="text-[11px] text-sky-100">Net Worth</p>
              <p class="text-sm font-semibold tabular-nums mt-0.5">{{ formatRupiah(0) }}</p>
            </div>
          </div>
        </section>

        <!-- Quick Actions -->
        <section aria-label="Aksi Cepat" class="grid grid-cols-3 gap-2">
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white border border-sky-100 px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <ArrowUpRight class="w-4 h-4" aria-hidden="true" />
            <span>Pengeluaran</span>
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white border border-sky-100 px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
          >
            <ArrowDownLeft class="w-4 h-4" aria-hidden="true" />
            <span>Pemasukan</span>
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white border border-sky-100 px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 transition-colors"
          >
            <ArrowLeftRight class="w-4 h-4" aria-hidden="true" />
            <span>Transfer</span>
          </button>
        </section>

        <!-- Empty State Card -->
        <section class="bg-white border border-sky-100 rounded-2xl p-6 text-center space-y-2">
          <p class="text-sm font-semibold text-slate-900">
            Fondasi Cataty (Fase 0) Siap!
          </p>
          <p class="text-xs text-slate-600 leading-relaxed">
            Tema Biru Langit &amp; Awan, PWA offline-first, dan struktur aplikasi sudah aktif.
            Fase berikutnya akan mengaktifkan Ledger Engine, Akun, dan Transaksi.
          </p>
        </section>
      </template>

      <section
        v-else
        class="bg-white border border-sky-100 rounded-2xl p-6 text-center space-y-1.5"
      >
        <h2 class="text-base font-semibold text-slate-900">{{ tabTitle }}</h2>
        <p class="text-xs text-slate-600">
          Halaman {{ tabTitle }} akan diimplementasikan pada fase berikutnya.
        </p>
      </section>
    </main>

    <!-- Bottom Navigation + FAB -->
    <nav
      aria-label="Navigasi Utama"
      class="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-sky-100 safe-bottom-nav"
    >
      <div class="max-w-3xl mx-auto px-2 h-16 grid grid-cols-5 items-center gap-1">
        <button
          v-for="item in navItems.slice(0, 2)"
          :key="item.id"
          type="button"
          class="min-h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
          :class="
            activeTab === item.id
              ? 'text-sky-700 bg-sky-50 font-semibold'
              : 'text-slate-600 hover:text-sky-700'
          "
          :aria-current="activeTab === item.id ? 'page' : undefined"
          @click="activeTab = item.id"
        >
          <component :is="item.icon" class="w-5 h-5" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </button>

        <!-- Center FAB + Catat -->
        <div class="flex items-center justify-center">
          <button
            type="button"
            class="w-12 h-12 -mt-4 rounded-2xl bg-sky-700 text-white flex items-center justify-center shadow-lg shadow-sky-600/30 hover:bg-sky-800 active:scale-95 transition-all"
            aria-label="Catat transaksi baru"
          >
            <Plus class="w-6 h-6" :stroke-width="2.25" aria-hidden="true" />
          </button>
        </div>

        <button
          v-for="item in navItems.slice(2)"
          :key="item.id"
          type="button"
          class="min-h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
          :class="
            activeTab === item.id
              ? 'text-sky-700 bg-sky-50 font-semibold'
              : 'text-slate-600 hover:text-sky-700'
          "
          :aria-current="activeTab === item.id ? 'page' : undefined"
          @click="activeTab = item.id"
        >
          <component :is="item.icon" class="w-5 h-5" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
