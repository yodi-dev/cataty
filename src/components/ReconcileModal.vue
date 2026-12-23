<script setup>
import { ref, computed, watch } from 'vue'
import { X, Scale } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  account: { type: Object, default: null },
  systemBalance: { type: Number, default: 0 }
})

const emit = defineEmits(['close', 'submit'])

const isSaving = ref(false)
let saveSeq = 0

const requestClose = () => {
  if (isSaving.value) return
  emit('close')
}

useModalBehavior(
  () => props.open && Boolean(props.account),
  requestClose
)

const actualBalance = ref(0)
const reason = ref('Cocokkan saldo aktual')
const errorMsg = ref('')

const delta = computed(() => actualBalance.value - props.systemBalance)

watch(
  () => [props.open, props.account?.id],
  ([isOpen]) => {
    if (isOpen) {
      saveSeq += 1
      isSaving.value = false
      actualBalance.value = props.systemBalance
      reason.value = 'Cocokkan saldo aktual'
      errorMsg.value = ''
    }
  },
  { immediate: true }
)

const handleSubmit = () => {
  if (isSaving.value || !props.account || delta.value === 0) return
  errorMsg.value = ''
  isSaving.value = true
  const currentSeq = ++saveSeq
  emit('submit', {
    payload: {
      account_id: props.account.id,
      actual_balance: actualBalance.value,
      reason: reason.value
    },
    onDone: () => {
      if (currentSeq !== saveSeq || !props.open) return
      isSaving.value = false
      emit('close')
    },
    onError: (err) => {
      if (currentSeq !== saveSeq || !props.open) return
      isSaving.value = false
      errorMsg.value = err?.message || 'Gagal mencocokkan saldo.'
    }
  })
}
</script>

<template>
  <Transition name="sheet-modal">
    <div
      v-if="open && account"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Cocokkan Saldo Akun"
      @click.self="requestClose"
    >
      <div class="modal-panel w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl shadow-xl">
      <div class="px-5 py-4 border-b border-sky-100 flex items-center justify-between bg-sky-50/60">
        <div class="flex items-center gap-2">
          <Scale class="w-4 h-4 text-sky-700" aria-hidden="true" />
          <h2 class="text-base font-bold text-slate-900">Cocokkan Saldo</h2>
        </div>
        <button
          type="button"
          :disabled="isSaving"
          class="min-h-11 min-w-11 -mr-2 rounded-xl flex items-center justify-center text-slate-600 hover:bg-sky-100 disabled:opacity-50"
          aria-label="Tutup modal reconcile"
          @click="requestClose"
        >
          <X class="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <form class="p-5 safe-bottom-sheet space-y-4" @submit.prevent="handleSubmit">
        <div class="p-3 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold text-sky-900">{{ account.name }}</p>
            <p class="text-[11px] text-slate-600">Saldo tercatat di sistem</p>
          </div>
          <p class="text-sm font-bold tabular-nums text-slate-900">
            {{ formatRupiah(systemBalance, { noCompact: true }) }}
          </p>
        </div>

        <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
          {{ errorMsg }}
        </div>

        <div class="space-y-1.5">
          <label for="reconcile-actual" class="block text-xs font-semibold text-slate-700">
            Saldo Aktual (Sesuai Rekening / Dompet)
          </label>
          <CurrencyInput id="reconcile-actual" v-model="actualBalance" allow-zero allow-negative />
        </div>

        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
          <span class="text-slate-600">Selisih Penyesuaian</span>
          <span
            class="font-bold tabular-nums"
            :class="delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-rose-700' : 'text-slate-600'"
          >
            {{ formatRupiah(delta, { withSign: true, noCompact: true }) }}
          </span>
        </div>

        <div class="space-y-1.5">
          <label for="reconcile-reason" class="block text-xs font-semibold text-slate-700">Alasan Penyesuaian</label>
          <input
            id="reconcile-reason"
            v-model="reason"
            type="text"
            required
            class="w-full min-h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button
            type="button"
            :disabled="isSaving"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 disabled:opacity-50"
            @click="requestClose"
          >
            Batal
          </button>
          <button
            type="submit"
            :disabled="delta === 0 || isSaving"
            class="min-h-11 px-5 rounded-xl bg-sky-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {{ isSaving ? 'Menyimpan...' : 'Simpan Penyesuaian' }}
          </button>
        </div>
      </form>
      </div>
    </div>
  </Transition>
</template>
