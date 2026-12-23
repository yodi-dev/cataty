<script setup>
import { ref } from 'vue'
import { LayoutGrid, List, X } from '@lucide/vue'
import { formatRupiah } from '../utils/format.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: 'Pilih Akun' },
  stepLabel: { type: String, default: '' },
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  selectedId: { type: String, default: '' },
  disabledId: { type: String, default: '' },
  disabledLabel: { type: String, default: 'Asal' },
  allowEmpty: { type: Boolean, default: false },
  emptyLabel: { type: String, default: 'Tidak masuk kas' },
  highlightEmpty: { type: Boolean, default: true }
})

const emit = defineEmits(['select', 'close'])

const viewMode = ref('grid') // 'grid' | 'list'

const getBalance = (id) => {
  if (!props.accountBalances || typeof props.accountBalances.get !== 'function') return 0
  return props.accountBalances.get(id) ?? 0
}
</script>

<template>
  <Transition name="sheet-modal">
    <div
      v-if="open"
      class="absolute inset-0 z-20 flex items-end bg-[#0B2545]/35"
      @click.self="emit('close')"
    >
      <div class="w-full max-h-[85%] bg-white rounded-t-3xl shadow-2xl flex flex-col overflow-hidden border-t border-[#D5E2EE]">
        <div class="px-4 py-3 border-b border-[#E6F0F8] flex items-center justify-between gap-2 bg-[#F2F7FB]">
          <div class="flex items-center gap-2 min-w-0">
            <h3 class="text-sm font-bold text-[#0B2545] truncate">{{ title }}</h3>
            <span
              v-if="stepLabel"
              class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F3FC] text-[#0A4D7A] shrink-0"
            >
              {{ stepLabel }}
            </span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="min-h-9 min-w-9 rounded-lg border border-[#D5E2EE] bg-white text-[#0A4D7A] hover:bg-[#E8F3FC] flex items-center justify-center"
              :aria-label="viewMode === 'grid' ? 'Ubah ke tampilan daftar' : 'Ubah ke tampilan grid'"
              @click="viewMode = viewMode === 'grid' ? 'list' : 'grid'"
            >
              <List v-if="viewMode === 'grid'" class="w-4 h-4" aria-hidden="true" />
              <LayoutGrid v-else class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-9 min-w-9 rounded-lg text-[#4B647D] hover:bg-[#E6F0F8] flex items-center justify-center"
              aria-label="Tutup pilihan akun"
              @click="emit('close')"
            >
              <X class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="p-4 overflow-y-auto space-y-2">
          <!-- Grid 3 Kolom -->
          <div v-if="viewMode === 'grid'" class="grid grid-cols-3 gap-2">
            <button
              v-for="acc in accounts"
              :key="acc.id"
              type="button"
              :disabled="Boolean(disabledId && disabledId === acc.id)"
              class="min-h-14 px-2 py-2.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center gap-0.5"
              :class="
                disabledId && disabledId === acc.id
                  ? 'bg-[#F2F7FB] border-[#D5E2EE] text-[#56708A] opacity-55 cursor-not-allowed'
                  : selectedId === acc.id
                    ? 'bg-[#0A4D7A] border-[#0A4D7A] text-white'
                    : 'bg-white border-[#D5E2EE] text-[#0B2545] hover:bg-[#E8F3FC]'
              "
              @click="emit('select', acc.id)"
            >
              <span class="text-xs font-bold leading-tight line-clamp-2">{{ acc.name }}</span>
              <span
                v-if="disabledId && disabledId === acc.id"
                class="text-[9px] font-medium"
              >
                {{ disabledLabel }}
              </span>
            </button>
          </div>

          <!-- Mode Daftar (Dropdown-like dengan saldo) -->
          <div v-else class="divide-y divide-[#E6F0F8] border border-[#D5E2EE] rounded-2xl overflow-hidden">
            <button
              v-for="acc in accounts"
              :key="acc.id"
              type="button"
              :disabled="Boolean(disabledId && disabledId === acc.id)"
              class="w-full min-h-12 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors"
              :class="
                disabledId && disabledId === acc.id
                  ? 'bg-[#F2F7FB] text-[#56708A] opacity-55 cursor-not-allowed'
                  : selectedId === acc.id
                    ? 'bg-[#E8F3FC] text-[#0A4D7A]'
                    : 'bg-white text-[#0B2545] hover:bg-[#F2F7FB]'
              "
              @click="emit('select', acc.id)"
            >
              <span class="text-xs font-bold truncate">
                {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
                <span
                  v-if="disabledId && disabledId === acc.id"
                  class="text-[10px] font-medium text-[#56708A] ml-1"
                >
                  ({{ disabledLabel }})
                </span>
              </span>
              <span class="text-xs font-semibold tabular-nums text-[#4B647D] shrink-0">
                {{ formatRupiah(getBalance(acc.id)) }}
              </span>
            </button>
          </div>

          <!-- Opsi Kosong (opsional, mis. Utang barang tanpa kas) -->
          <button
            v-if="allowEmpty"
            type="button"
            class="w-full min-h-11 px-3 rounded-xl border text-xs font-semibold transition-colors"
            :class="
              highlightEmpty && !selectedId
                ? 'bg-[#0A4D7A] border-[#0A4D7A] text-white'
                : 'bg-[#F2F7FB] border-[#D5E2EE] text-[#4B647D] hover:bg-[#E6F0F8]'
            "
            @click="emit('select', '')"
          >
            {{ emptyLabel }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
