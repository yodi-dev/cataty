<script setup>
import { computed } from 'vue'
import { Check, ChevronDown, Delete } from '@lucide/vue'
import { useNumericKeypad } from '../composables/useNumericKeypad.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const keypad = useNumericKeypad()

useModalBehavior(
  () => keypad.isOpen.value,
  () => keypad.close(),
  { restoreFocus: false }
)

const formattedPreview = computed(() => {
  if (keypad.previewResult.value === null || keypad.previewResult.value === undefined) return ''
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(keypad.previewResult.value))
  return keypad.previewResult.value < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`
})
</script>

<template>
  <Transition name="keypad-slide">
    <div
      v-if="keypad.isOpen.value"
      data-numeric-keypad
      class="fixed bottom-0 inset-x-0 z-[55] pointer-events-none"
      role="region"
      aria-label="Keypad nominal Rupiah"
    >
      <div
        class="pointer-events-auto max-w-lg mx-auto bg-dock border-t sm:border-x border-line sm:rounded-t-2xl shadow-2xl safe-bottom-sheet"
      >
        <!-- Bar Pratinjau Ekspresi & Hasil -->
        <div class="px-3.5 py-2 border-b border-soft flex items-center justify-between gap-2 bg-canvas/80 sm:rounded-t-2xl">
          <div class="min-w-0 flex-1">
            <p class="text-[10px] font-semibold text-subtle uppercase tracking-wider truncate">
              {{ keypad.label.value }}
            </p>
            <p class="text-sm font-bold tabular-nums text-ink truncate">
              Rp {{ keypad.formattedExpression.value || '0' }}
            </p>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <span
              v-if="keypad.errorMessage.value"
              role="alert"
              class="text-xs font-semibold text-expense"
            >
              {{ keypad.errorMessage.value }}
            </span>
            <span
              v-else-if="keypad.hasOperator.value && formattedPreview"
              class="px-2 py-0.5 rounded-lg bg-info-soft text-xs font-bold tabular-nums text-link"
            >
              = {{ formattedPreview }}
            </span>

            <button
              type="button"
              class="min-h-9 min-w-9 rounded-xl text-muted hover:bg-soft flex items-center justify-center"
              aria-label="Tutup keypad angka"
              @mousedown.prevent
              @click="keypad.close()"
            >
              <ChevronDown class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <!-- Grid Keypad 4x5 -->
        <div class="grid grid-cols-4 gap-1.5 p-2.5 select-none">
          <!-- Baris 1 -->
          <button
            type="button"
            class="h-12 rounded-xl bg-expense-soft text-expense text-base font-bold hover:brightness-95 active:scale-95 transition-transform"
            aria-label="Hapus semua"
            @mousedown.prevent
            @click="keypad.pressKey('C')"
          >
            C
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-info-soft text-link text-lg font-bold hover:brightness-95 active:scale-95 transition-transform"
            aria-label="Bagi"
            @mousedown.prevent
            @click="keypad.pressKey('/')"
          >
            ÷
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-info-soft text-link text-lg font-bold hover:brightness-95 active:scale-95 transition-transform"
            aria-label="Kali"
            @mousedown.prevent
            @click="keypad.pressKey('*')"
          >
            ×
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-soft text-ink flex items-center justify-center hover:brightness-95 active:scale-95 transition-transform"
            aria-label="Hapus satu digit"
            @mousedown.prevent
            @click="keypad.pressKey('BACKSPACE')"
          >
            <Delete class="w-5 h-5" aria-hidden="true" />
          </button>

          <!-- Baris 2 -->
          <button
            v-for="digit in ['7', '8', '9']"
            :key="digit"
            type="button"
            class="h-12 rounded-xl bg-surface border border-line text-ink text-lg font-semibold tabular-nums hover:bg-canvas active:scale-95 transition-transform"
            @mousedown.prevent
            @click="keypad.pressKey(digit)"
          >
            {{ digit }}
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-info-soft text-link text-lg font-bold hover:brightness-95 active:scale-95 transition-transform"
            aria-label="Kurang"
            @mousedown.prevent
            @click="keypad.pressKey('-')"
          >
            −
          </button>

          <!-- Baris 3 -->
          <button
            v-for="digit in ['4', '5', '6']"
            :key="digit"
            type="button"
            class="h-12 rounded-xl bg-surface border border-line text-ink text-lg font-semibold tabular-nums hover:bg-canvas active:scale-95 transition-transform"
            @mousedown.prevent
            @click="keypad.pressKey(digit)"
          >
            {{ digit }}
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-info-soft text-link text-lg font-bold hover:brightness-95 active:scale-95 transition-transform"
            aria-label="Tambah"
            @mousedown.prevent
            @click="keypad.pressKey('+')"
          >
            +
          </button>

          <!-- Baris 4 & 5 -->
          <button
            v-for="digit in ['1', '2', '3']"
            :key="digit"
            type="button"
            class="h-12 rounded-xl bg-surface border border-line text-ink text-lg font-semibold tabular-nums hover:bg-canvas active:scale-95 transition-transform"
            @mousedown.prevent
            @click="keypad.pressKey(digit)"
          >
            {{ digit }}
          </button>

          <button
            type="button"
            class="row-span-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xl font-bold flex items-center justify-center shadow-sm active:scale-95 transition-transform"
            :aria-label="keypad.hasOperator.value ? 'Hitung hasil' : 'Selesai'"
            @mousedown.prevent
            @click="keypad.pressKey('EVAL_OR_DONE')"
          >
            <span v-if="keypad.hasOperator.value">=</span>
            <Check v-else class="w-6 h-6" :stroke-width="2.75" aria-hidden="true" />
          </button>

          <button
            type="button"
            class="h-12 rounded-xl bg-surface border border-line text-ink text-base font-semibold tabular-nums hover:bg-canvas active:scale-95 transition-transform"
            @mousedown.prevent
            @click="keypad.pressKey('00')"
          >
            00
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-surface border border-line text-ink text-lg font-semibold tabular-nums hover:bg-canvas active:scale-95 transition-transform"
            @mousedown.prevent
            @click="keypad.pressKey('0')"
          >
            0
          </button>
          <button
            type="button"
            class="h-12 rounded-xl bg-surface border border-line text-ink text-base font-semibold tabular-nums hover:bg-canvas active:scale-95 transition-transform"
            @mousedown.prevent
            @click="keypad.pressKey('000')"
          >
            000
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
