<script setup>
import { ref, watch } from 'vue'
import { Wallet, Sparkles, Smartphone, ChevronRight, X } from '@lucide/vue'
import { useModalBehavior } from '../composables/useModalBehavior.js'
import brandMarkUrl from '../assets/brand-mark.svg'

const props = defineProps({
  open: { type: Boolean, default: false }
})

const emit = defineEmits(['complete', 'skip'])

const TOTAL_SLIDES = 4
const step = ref(0)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) step.value = 0
  },
  { immediate: true }
)

useModalBehavior(
  () => props.open,
  () => emit('skip')
)

let touchStartX = 0
let touchStartY = 0
let trackingTouch = false

const handleTouchStart = (e) => {
  if (!e?.touches || e.touches.length !== 1) return
  trackingTouch = true
  touchStartX = e.touches[0].clientX
  touchStartY = e.touches[0].clientY
}

const handleTouchEnd = (e) => {
  if (!trackingTouch) return
  trackingTouch = false
  if (!e?.changedTouches || e.changedTouches.length !== 1) return
  const dx = e.changedTouches[0].clientX - touchStartX
  const dy = e.changedTouches[0].clientY - touchStartY
  if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy) * 1.5) return
  if (dx < 0 && step.value < TOTAL_SLIDES - 1) step.value += 1
  else if (dx > 0 && step.value > 0) step.value -= 1
}
</script>

<template>
  <Transition name="sheet-modal">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim"
      role="dialog"
      aria-modal="true"
      aria-label="Pengenalan Cataty"
      @click.self="emit('skip')"
    >
      <div
        class="modal-panel w-full sm:max-w-md bg-surface rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
        @touchstart.passive="handleTouchStart"
        @touchend.passive="handleTouchEnd"
      >
        <!-- Header Bar: 4 Dot Indikator + Lewati / Tutup -->
        <div class="px-4 pt-4 pb-2 flex items-center justify-between gap-3">
          <div class="flex items-center gap-1.5" role="tablist" aria-label="Langkah pengenalan">
            <button
              v-for="idx in TOTAL_SLIDES"
              :key="idx"
              type="button"
              role="tab"
              :aria-selected="step === idx - 1"
              :aria-label="`Langkah ${idx} dari ${TOTAL_SLIDES}`"
              class="h-1.5 rounded-full transition-all"
              :class="step === idx - 1 ? 'w-6 bg-primary' : 'w-1.5 bg-line hover:bg-control-line'"
              @click="step = idx - 1"
            />
          </div>

          <button
            v-if="step < TOTAL_SLIDES - 1"
            type="button"
            class="min-h-9 px-2.5 rounded-xl text-xs font-semibold text-muted hover:text-ink hover:bg-soft transition-colors"
            @click="emit('skip')"
          >
            Lewati
          </button>
          <button
            v-else
            type="button"
            class="min-h-9 min-w-9 -mr-1.5 rounded-xl text-muted hover:bg-soft flex items-center justify-center"
            aria-label="Tutup pengenalan"
            @click="emit('skip')"
          >
            <X class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <!-- Konten Slide -->
        <div class="px-6 py-5 min-h-[250px] flex flex-col items-center justify-center text-center">
          <!-- Slide 1 -->
          <div v-if="step === 0" :key="0" class="space-y-3.5 max-w-xs mx-auto">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-info-soft flex items-center justify-center p-2.5">
              <img :src="brandMarkUrl" width="44" height="44" alt="" aria-hidden="true" class="w-11 h-11 object-contain" />
            </div>
            <h2 class="text-lg font-bold text-ink leading-snug [text-wrap:balance]">
              Catatan keuangan ringan &amp; pribadi
            </h2>
            <p class="text-xs text-muted leading-relaxed">
              Semua datamu tersimpan langsung di HP dan tetap jalan tanpa internet. Bisa dicadangkan otomatis ke Google Drive pribadimu kapan saja.
            </p>
          </div>

          <!-- Slide 2 -->
          <div v-else-if="step === 1" :key="1" class="space-y-3.5 max-w-xs mx-auto">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-info-soft text-link flex items-center justify-center">
              <Wallet class="w-8 h-8" aria-hidden="true" />
            </div>
            <h2 class="text-lg font-bold text-ink leading-snug [text-wrap:balance]">
              Sesuaikan saldo rekening &amp; dompet
            </h2>
            <p class="text-xs text-muted leading-relaxed">
              Buka tab <strong class="text-ink">Akun</strong> untuk menambah rekening, e-wallet, atau dompet tunai, lalu ketuk
              <strong class="text-ink">Sesuaikan</strong> agar saldonya cocok dengan uangmu sekarang.
            </p>
            <p class="bg-canvas border border-soft rounded-xl p-2.5 text-[11px] text-muted leading-snug">
              Pisahkan uang siap pakai dari tabungan atau dana darurat.
            </p>
          </div>

          <!-- Slide 3 -->
          <div v-else-if="step === 2" :key="2" class="space-y-3.5 max-w-xs mx-auto">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-info-soft text-link flex items-center justify-center">
              <Sparkles class="w-8 h-8" aria-hidden="true" />
            </div>
            <h2 class="text-lg font-bold text-ink leading-snug [text-wrap:balance]">
              Catat transaksi dalam hitungan detik
            </h2>
            <p class="text-xs text-muted leading-relaxed">
              Ketuk tombol <strong class="text-ink">+</strong> di kanan bawah, pilih akun, ketik nominal pakai keypad
              <strong class="text-ink">000</strong> &amp; kalkulator, lalu pilih chip cepat agar nama dan kategori langsung terisi.
            </p>
          </div>

          <!-- Slide 4 -->
          <div v-else :key="3" class="space-y-3.5 max-w-xs mx-auto">
            <div class="w-16 h-16 mx-auto rounded-2xl bg-info-soft text-link flex items-center justify-center">
              <Smartphone class="w-8 h-8" aria-hidden="true" />
            </div>
            <h2 class="text-lg font-bold text-ink leading-snug [text-wrap:balance]">
              Pasang di layar HP &amp; siap pakai
            </h2>
            <p class="text-xs text-muted leading-relaxed">
              Tambahkan Cataty ke layar utama lewat menu <strong class="text-ink">Bagikan</strong> (iPhone Safari) atau titik tiga
              <strong class="text-ink">⋮</strong> (Android Chrome). Panduan lengkap selalu tersedia di
              <strong class="text-ink">Lainnya → Panduan</strong>.
            </p>
          </div>
        </div>

        <!-- Footer Dock -->
        <div class="px-4 pt-3 safe-bottom-sheet bg-dock border-t border-soft">
          <div v-if="step < TOTAL_SLIDES - 1" class="flex items-center justify-between gap-2">
            <button
              v-if="step > 0"
              type="button"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-muted hover:text-ink"
              @click="step -= 1"
            >
              Kembali
            </button>
            <span v-else />

            <button
              type="button"
              class="h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center gap-1 shadow-md shadow-primary/25"
              @click="step += 1"
            >
              <span>Lanjut</span>
              <ChevronRight class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div v-else class="grid grid-cols-2 gap-2">
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-ink hover:bg-line"
              @click="emit('complete', { goToTab: 'akun' })"
            >
              Atur Akun Dulu
            </button>
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/25"
              @click="emit('complete', { goToTab: null })"
            >
              Mulai Catat
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
