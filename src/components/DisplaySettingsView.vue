<script setup>
import { Check } from '@lucide/vue'
import {
  formatRupiah,
  compactCurrency,
  hideRpSymbol,
  setCompactCurrency,
  setHideRpSymbol
} from '../utils/format.js'
import { THEMES, currentTheme, applyTheme } from '../utils/theme.js'
</script>

<template>
  <div class="space-y-4">
    <!-- Header Info Murni -->
    <div>
      <h2 class="text-base font-bold text-ink">Preferensi Tampilan</h2>
      <p class="text-xs text-muted">Tema warna, format ringkas nominal, dan simbol Rp</p>
    </div>

    <!-- Tema Warna (Grid 2 kolom × 3 baris) -->
    <section class="space-y-2" aria-label="Pilihan tema warna">
      <h3 class="text-xs font-semibold text-subtle uppercase tracking-wider px-0.5">Tema Warna</h3>
      <div class="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Tema warna aplikasi">
        <button
          v-for="theme in THEMES"
          :key="theme.id"
          type="button"
          role="radio"
          :aria-checked="currentTheme === theme.id"
          class="relative min-h-16 p-3 rounded-2xl border text-left flex items-center gap-2.5 transition-all"
          :class="
            currentTheme === theme.id
              ? 'bg-nav-active border-2 border-primary shadow-xs'
              : 'bg-surface border-line hover:bg-canvas'
          "
          @click="applyTheme(theme.id)"
        >
          <!-- Dual-tone diagonal swatch preview -->
          <span
            class="w-8 h-8 rounded-full shrink-0 ring-1 ring-black/15"
            :style="{
              background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.primary} 52%, ${theme.canvas} 52%, ${theme.canvas} 100%)`
            }"
            aria-hidden="true"
          />
          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-ink leading-tight truncate">{{ theme.label }}</p>
            <p class="text-[11px] text-muted leading-tight mt-0.5 truncate">{{ theme.description }}</p>
          </div>
          <span
            v-if="currentTheme === theme.id"
            class="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center"
            aria-hidden="true"
          >
            <Check class="w-2.5 h-2.5" :stroke-width="3" />
          </span>
        </button>
      </div>
    </section>

    <!-- Live Preview Card -->
    <section
      aria-label="Pratinjau tampilan nominal"
      class="card-elevated rounded-2xl p-4 space-y-3"
    >
      <p class="text-[11px] font-semibold text-subtle uppercase tracking-wider">Pratinjau Nominal</p>
      <div class="space-y-2">
        <div class="flex items-baseline justify-between gap-2 pb-2 border-b border-soft">
          <span class="text-xs text-muted">Saldo Tersedia</span>
          <span class="text-base font-bold tabular-nums text-ink">
            {{ formatRupiah(1250000) }}
          </span>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center pt-0.5">
          <div class="p-2 rounded-xl bg-canvas">
            <p class="text-[10px] font-medium text-muted">Masuk</p>
            <p class="text-xs font-bold tabular-nums text-income mt-0.5">
              {{ formatRupiah(2500000) }}
            </p>
          </div>
          <div class="p-2 rounded-xl bg-canvas">
            <p class="text-[10px] font-medium text-muted">Keluar</p>
            <p class="text-xs font-bold tabular-nums text-expense mt-0.5">
              {{ formatRupiah(12500) }}
            </p>
          </div>
          <div class="p-2 rounded-xl bg-canvas">
            <p class="text-[10px] font-medium text-muted">Receh</p>
            <p class="text-xs font-bold tabular-nums text-ink mt-0.5">
              {{ formatRupiah(500) }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Pengaturan Format Nominal -->
    <section class="card-elevated rounded-2xl divide-y divide-soft overflow-hidden">
      <button
        type="button"
        role="switch"
        :aria-checked="compactCurrency"
        class="w-full min-h-14 px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-canvas transition-colors"
        @click="setCompactCurrency(!compactCurrency)"
      >
        <div class="min-w-0">
          <p class="text-sm font-semibold text-ink">Format Ringkas (k / jt)</p>
          <p class="text-[11px] text-muted mt-0.5">
            Ubah ribuan jadi <strong class="font-semibold text-ink">k</strong> dan jutaan jadi
            <strong class="font-semibold text-ink">jt</strong>
          </p>
        </div>
        <span
          class="relative shrink-0 w-11 h-6 rounded-full transition-colors"
          :class="compactCurrency ? 'bg-primary' : 'bg-line'"
          aria-hidden="true"
        >
          <span
            class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform"
            :class="compactCurrency ? 'translate-x-5' : 'translate-x-0'"
          />
        </span>
      </button>

      <button
        type="button"
        role="switch"
        :aria-checked="hideRpSymbol"
        class="w-full min-h-14 px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-canvas transition-colors"
        @click="setHideRpSymbol(!hideRpSymbol)"
      >
        <div class="min-w-0">
          <p class="text-sm font-semibold text-ink">Sembunyikan &ldquo;Rp&rdquo;</p>
          <p class="text-[11px] text-muted mt-0.5">
            Berlaku di mode nominal penuh maupun ringkas (k / jt)
          </p>
        </div>
        <span
          class="relative shrink-0 w-11 h-6 rounded-full transition-colors"
          :class="hideRpSymbol ? 'bg-primary' : 'bg-line'"
          aria-hidden="true"
        >
          <span
            class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform"
            :class="hideRpSymbol ? 'translate-x-5' : 'translate-x-0'"
          />
        </span>
      </button>
    </section>

    <p class="text-[11px] text-subtle leading-relaxed px-1">
      Data yang tersimpan di perangkat, ekspor JSON/CSV, form input, serta layar Sesuaikan Saldo
      tetap memakai nominal angka penuh agar akurasi pembukuan terjaga.
    </p>
  </div>
</template>
