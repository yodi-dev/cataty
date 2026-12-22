<script setup>
import { ref, computed } from 'vue'
import { Plus, HandCoins, CheckCircle2, Trash2, ChevronDown, ChevronUp, X } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  receivables: { type: Array, default: () => [] },
  receivablePayments: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  embedded: { type: Boolean, default: false }
})

const emit = defineEmits(['create', 'pay', 'delete'])

const expandedRecIds = ref(new Set())
const showSettledRecs = ref(false)
const confirmDeleteRec = ref(null)

const activeReceivables = computed(() => props.receivables.filter((r) => r.status !== 'settled'))
const settledReceivables = computed(() => props.receivables.filter((r) => r.status === 'settled'))

const showForm = ref(false)
const personName = ref('')
const title = ref('')
const accountId = ref('')
const amount = ref(0)
const dueDate = ref('')
const errorMsg = ref('')

const payingItem = ref(null)
const payAccountId = ref('')
const payAmount = ref(0)
const payError = ref('')
const isPaying = ref(false)
let paySeq = 0

const closePayModal = () => {
  if (isPaying.value) return
  payingItem.value = null
}

useModalBehavior(
  () => Boolean(payingItem.value || confirmDeleteRec.value),
  () => {
    if (!isPaying.value) payingItem.value = null
    confirmDeleteRec.value = null
  }
)

const activeAccounts = computed(() => props.accounts.filter((a) => a.is_active))

const paymentsByRec = computed(() => {
  const map = new Map()
  for (const p of props.receivablePayments) {
    if (!map.has(p.receivable_id)) map.set(p.receivable_id, [])
    map.get(p.receivable_id).push(p)
  }
  return map
})

const toggleExpandRec = (id) => {
  const next = new Set(expandedRecIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedRecIds.value = next
}

const handleConfirmDeleteRec = () => {
  if (!confirmDeleteRec.value) return
  emit('delete', confirmDeleteRec.value.id)
  confirmDeleteRec.value = null
}

const openCreate = () => {
  personName.value = ''
  title.value = ''
  accountId.value = activeAccounts.value[0]?.id || ''
  amount.value = 0
  dueDate.value = ''
  errorMsg.value = ''
  showForm.value = true
}

const openPay = (rec) => {
  payingItem.value = rec
  payAccountId.value = activeAccounts.value[0]?.id || ''
  payAmount.value = rec.principal_amount - (rec.paid_amount || 0)
  payError.value = ''
}

const handleCreate = () => {
  errorMsg.value = ''
  emit('create', {
    payload: {
      person_name: personName.value,
      title: title.value || `Talangan ${personName.value}`,
      account_id: accountId.value,
      principal_amount: amount.value,
      due_date: dueDate.value || null
    },
    onDone: () => {
      showForm.value = false
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal mencatat piutang.'
    }
  })
}

const handlePay = () => {
  if (isPaying.value || !payingItem.value) return
  payError.value = ''
  isPaying.value = true
  const currentSeq = ++paySeq
  const targetId = payingItem.value.id
  emit('pay', {
    payload: {
      receivable_id: targetId,
      account_id: payAccountId.value,
      amount: payAmount.value
    },
    onDone: () => {
      if (currentSeq !== paySeq) return
      isPaying.value = false
      payingItem.value = null
    },
    onError: (err) => {
      if (currentSeq !== paySeq) return
      isPaying.value = false
      payError.value = err?.message || 'Gagal mencatat pembayaran piutang.'
    }
  })
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-2">
      <div v-if="!embedded">
        <h2 class="text-base font-bold text-slate-900">Utang Orang ke Saya</h2>
        <p class="text-xs text-slate-600">Tidak mengotori laporan pengeluaran pribadi</p>
      </div>
      <p v-else class="text-xs text-slate-600">
        Catatan orang lain yang berutang / talangan dari saya
      </p>
      <button
        type="button"
        class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
        @click="openCreate"
      >
        <Plus class="w-4 h-4" aria-hidden="true" />
        <span>Catat Utang Orang</span>
      </button>
    </div>

    <form
      v-if="showForm"
      class="bg-white border border-sky-200 rounded-2xl p-4 space-y-3"
      @submit.prevent="handleCreate"
    >
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="rec-person" class="text-xs font-semibold text-slate-700">Nama Peminjam</label>
          <input
            id="rec-person"
            v-model="personName"
            type="text"
            required
            placeholder="Contoh: Danu"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <div class="space-y-1">
          <label for="rec-purpose" class="text-xs font-semibold text-slate-700">Keperluan</label>
          <input
            id="rec-purpose"
            v-model="title"
            type="text"
            placeholder="Contoh: Talangan makan"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="rec-source-acc" class="text-xs font-semibold text-slate-700">Akun Sumber Dana</label>
          <select
            id="rec-source-acc"
            v-model="accountId"
            required
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in activeAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}
            </option>
          </select>
        </div>
        <div class="space-y-1">
          <label for="rec-principal" class="text-xs font-semibold text-slate-700">Nominal</label>
          <CurrencyInput id="rec-principal" v-model="amount" required />
        </div>
      </div>

      <div class="space-y-1">
        <label for="rec-due-date" class="text-xs font-semibold text-slate-700">Jatuh Tempo (Opsional)</label>
        <input
          id="rec-due-date"
          v-model="dueDate"
          type="date"
          class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
      </div>

      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="min-h-10 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
          @click="showForm = false"
        >
          Batal
        </button>
        <button
          type="submit"
          class="min-h-10 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold"
        >
          Simpan
        </button>
      </div>
    </form>

    <!-- Daftar Piutang Aktif & Lunas Terlipat -->
    <div
      v-if="receivables.length === 0"
      class="bg-white border border-sky-100 rounded-2xl p-6 text-center text-xs text-slate-600"
    >
      Belum ada catatan piutang atau talangan.
    </div>

    <div v-else class="space-y-3">
      <div
        v-if="activeReceivables.length === 0"
        class="bg-white border border-sky-100 rounded-2xl p-4 text-center text-xs text-slate-600"
      >
        Tidak ada piutang aktif saat ini.
      </div>

      <div v-else class="space-y-2">
        <article
          v-for="rec in activeReceivables"
          :key="rec.id"
          class="bg-white border border-sky-100 rounded-2xl px-4 py-3 space-y-2"
        >
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 class="text-sm font-bold text-slate-900 break-words">{{ rec.person_name }}</h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800">
                  {{ rec.status === 'partial' ? 'Cicil' : 'Aktif' }}
                </span>
              </div>
              <p class="text-[11px] text-slate-600 truncate">
                {{ rec.title }}
                <span v-if="rec.due_date"> &bull; Tempo {{ formatTanggalSingkat(rec.due_date) }}</span>
              </p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-sm font-bold tabular-nums text-emerald-700">
                +{{ formatRupiah(rec.principal_amount - (rec.paid_amount || 0)) }}
              </p>
              <p v-if="(rec.paid_amount || 0) > 0" class="text-[10px] tabular-nums text-slate-600">
                dari {{ formatRupiah(rec.principal_amount) }}
              </p>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2 border-t border-sky-50">
            <button
              v-if="(paymentsByRec.get(rec.id) || []).length > 0"
              type="button"
              :aria-expanded="expandedRecIds.has(rec.id)"
              class="text-[11px] font-semibold text-sky-700 flex items-center gap-1 hover:underline"
              @click="toggleExpandRec(rec.id)"
            >
              <ChevronUp v-if="expandedRecIds.has(rec.id)" class="w-3.5 h-3.5" aria-hidden="true" />
              <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cicilan ({{ (paymentsByRec.get(rec.id) || []).length }})</span>
            </button>
            <span v-else class="text-[11px] text-slate-500">Belum ada pembayaran</span>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="min-h-10 px-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-800 flex items-center gap-1.5 hover:bg-sky-100"
                @click="openPay(rec)"
              >
                <HandCoins class="w-4 h-4" aria-hidden="true" />
                <span>Terima Bayar</span>
              </button>
              <button
                type="button"
                class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center"
                :aria-label="`Hapus piutang ${rec.person_name}`"
                @click="confirmDeleteRec = rec"
              >
                <Trash2 class="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            v-if="expandedRecIds.has(rec.id) && (paymentsByRec.get(rec.id) || []).length > 0"
            class="p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1.5 text-[11px]"
          >
            <div
              v-for="pay in paymentsByRec.get(rec.id)"
              :key="pay.id"
              class="flex items-center justify-between gap-2"
            >
              <span class="text-slate-600">{{ formatTanggalSingkat(pay.paid_at) }}</span>
              <span class="font-semibold tabular-nums text-emerald-700">
                +{{ formatRupiah(pay.amount) }}
              </span>
            </div>
          </div>
        </article>
      </div>

      <!-- Section Lipat: Sudah Lunas -->
      <div v-if="settledReceivables.length > 0" class="space-y-2 pt-1">
        <button
          type="button"
          class="w-full min-h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-100"
          :aria-expanded="showSettledRecs"
          @click="showSettledRecs = !showSettledRecs"
        >
          <span class="flex items-center gap-1.5">
            <CheckCircle2 class="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Sudah Lunas ({{ settledReceivables.length }})</span>
          </span>
          <ChevronUp v-if="showSettledRecs" class="w-4 h-4" aria-hidden="true" />
          <ChevronDown v-else class="w-4 h-4" aria-hidden="true" />
        </button>

        <div v-if="showSettledRecs" class="space-y-2">
          <article
            v-for="rec in settledReceivables"
            :key="rec.id"
            class="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <h3 class="text-sm font-semibold text-slate-700 truncate">{{ rec.person_name }}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                    Lunas
                  </span>
                </div>
                <p class="text-[11px] text-slate-600 truncate">
                  {{ rec.title }} &bull; {{ formatRupiah(rec.principal_amount) }}
                </p>
              </div>
              <button
                type="button"
                class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center shrink-0"
                :aria-label="`Hapus piutang ${rec.person_name}`"
                @click="confirmDeleteRec = rec"
              >
                <Trash2 class="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <button
              v-if="(paymentsByRec.get(rec.id) || []).length > 0"
              type="button"
              :aria-expanded="expandedRecIds.has(rec.id)"
              class="text-[11px] font-semibold text-sky-700 flex items-center gap-1 hover:underline"
              @click="toggleExpandRec(rec.id)"
            >
              <ChevronUp v-if="expandedRecIds.has(rec.id)" class="w-3.5 h-3.5" aria-hidden="true" />
              <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Riwayat Cicilan ({{ (paymentsByRec.get(rec.id) || []).length }})</span>
            </button>
            <div
              v-if="expandedRecIds.has(rec.id) && (paymentsByRec.get(rec.id) || []).length > 0"
              class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5 text-[11px]"
            >
              <div
                v-for="pay in paymentsByRec.get(rec.id)"
                :key="pay.id"
                class="flex items-center justify-between gap-2"
              >
                <span class="text-slate-600">{{ formatTanggalSingkat(pay.paid_at) }}</span>
                <span class="font-semibold tabular-nums text-emerald-700">
                  +{{ formatRupiah(pay.amount) }}
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>

    <!-- Confirm Delete Receivable -->
    <div
      v-if="confirmDeleteRec"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi hapus catatan piutang"
      @click.self="confirmDeleteRec = null"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-slate-900">Hapus Catatan Utang Orang?</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Catatan utang <strong>{{ confirmDeleteRec.person_name }}</strong> beserta riwayat pembayarannya akan dihapus dan saldo kas akan disesuaikan.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
            @click="confirmDeleteRec = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold"
            @click="handleConfirmDeleteRec"
          >
            Ya, Hapus
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Pembayaran Piutang -->
    <div
      v-if="payingItem"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Catat Pengembalian Piutang"
      @click.self="closePayModal"
    >
      <form
        class="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl p-5 safe-bottom-sheet space-y-4 shadow-xl"
        @submit.prevent="handlePay"
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-bold text-slate-900">
            Pengembalian dari {{ payingItem.person_name }}
          </h3>
          <button
            type="button"
            :disabled="isPaying"
            class="min-h-11 min-w-11 -mr-2 rounded-xl flex items-center justify-center text-slate-600 hover:bg-sky-100 disabled:opacity-50"
            aria-label="Tutup modal pengembalian piutang"
            @click="closePayModal"
          >
            <X class="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div v-if="payError" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
          {{ payError }}
        </div>
        <div class="space-y-1">
          <label for="rec-pay-acc" class="text-xs font-semibold text-slate-700">Masuk ke Akun</label>
          <select
            id="rec-pay-acc"
            v-model="payAccountId"
            required
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in activeAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}
            </option>
          </select>
        </div>
        <div class="space-y-1">
          <label for="rec-pay-amount" class="text-xs font-semibold text-slate-700">Nominal Diterima</label>
          <CurrencyInput id="rec-pay-amount" v-model="payAmount" required />
        </div>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            :disabled="isPaying"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 disabled:opacity-50"
            @click="closePayModal"
          >
            Batal
          </button>
          <button
            type="submit"
            :disabled="isPaying"
            class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {{ isPaying ? 'Menyimpan...' : 'Simpan Pembayaran' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
