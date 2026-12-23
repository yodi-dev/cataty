<script setup>
import {
  formatRupiah,
  compactCurrency,
  hideRpSymbol,
  setCompactCurrency,
  setHideRpSymbol
} from '../utils/format.js'
</script>

<template>
  <div class="space-y-4">
    <!-- Header Info Murni -->
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Preferensi Tampilan</h2>
      <p class="text-xs text-[#4B647D]">Atur format ringkas nominal dan tampilan simbol Rp</p>
    </div>

    <!-- Live Preview Card -->
    <section
      aria-label="Pratinjau tampilan nominal"
      class="card-elevated rounded-2xl p-4 space-y-3"
    >
      <p class="text-[11px] font-semibold text-[#56708A] uppercase tracking-wider">Pratinjau</p>
      <div class="space-y-2">
        <div class="flex items-baseline justify-between gap-2 pb-2 border-b border-[#E6F0F8]">
          <span class="text-xs text-[#4B647D]">Saldo Tersedia</span>
          <span class="text-base font-bold tabular-nums text-[#0B2545]">
            {{ formatRupiah(1250000) }}
          </span>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center pt-0.5">
          <div class="p-2 rounded-xl bg-[#F2F7FB]">
            <p class="text-[10px] font-medium text-[#4B647D]">Masuk</p>
            <p class="text-xs font-bold tabular-nums text-[#0B7A4B] mt-0.5">
              {{ formatRupiah(2500000) }}
            </p>
          </div>
          <div class="p-2 rounded-xl bg-[#F2F7FB]">
            <p class="text-[10px] font-medium text-[#4B647D]">Keluar</p>
            <p class="text-xs font-bold tabular-nums text-[#C41E3A] mt-0.5">
              {{ formatRupiah(12500) }}
            </p>
          </div>
          <div class="p-2 rounded-xl bg-[#F2F7FB]">
            <p class="text-[10px] font-medium text-[#4B647D]">Receh</p>
            <p class="text-xs font-bold tabular-nums text-[#0B2545] mt-0.5">
              {{ formatRupiah(500) }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Pengaturan Format Nominal -->
    <section class="card-elevated rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
      <button
        type="button"
        role="switch"
        :aria-checked="compactCurrency"
        class="w-full min-h-14 px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F2F7FB] transition-colors"
        @click="setCompactCurrency(!compactCurrency)"
      >
        <div class="min-w-0">
          <p class="text-sm font-semibold text-[#0B2545]">Format Ringkas (k / jt)</p>
          <p class="text-[11px] text-[#4B647D] mt-0.5">
            Ubah ribuan jadi <strong class="font-semibold">k</strong> dan jutaan jadi
            <strong class="font-semibold">jt</strong>
          </p>
        </div>
        <span
          class="relative shrink-0 w-11 h-6 rounded-full transition-colors"
          :class="compactCurrency ? 'bg-[#0A4D7A]' : 'bg-[#D5E2EE]'"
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
        class="w-full min-h-14 px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F2F7FB] transition-colors"
        @click="setHideRpSymbol(!hideRpSymbol)"
      >
        <div class="min-w-0">
          <p class="text-sm font-semibold text-[#0B2545]">Sembunyikan &ldquo;Rp&rdquo;</p>
          <p class="text-[11px] text-[#4B647D] mt-0.5">
            Berlaku di mode nominal penuh maupun ringkas (k / jt)
          </p>
        </div>
        <span
          class="relative shrink-0 w-11 h-6 rounded-full transition-colors"
          :class="hideRpSymbol ? 'bg-[#0A4D7A]' : 'bg-[#D5E2EE]'"
          aria-hidden="true"
        >
          <span
            class="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform"
            :class="hideRpSymbol ? 'translate-x-5' : 'translate-x-0'"
          />
        </span>
      </button>
    </section>

    <p class="text-[11px] text-[#56708A] leading-relaxed px-1">
      Data yang tersimpan di perangkat, ekspor JSON/CSV, form input, serta layar Sesuaikan Saldo
      tetap memakai nominal angka penuh agar akurasi pembukuan terjaga.
    </p>
  </div>
</template>
