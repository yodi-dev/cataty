<script setup>
import { ref, computed } from 'vue'
import { Plus, CreditCard, CheckCircle2, Trash2, ChevronDown, ChevronUp, X } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import ReceivablesView from './ReceivablesView.vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  debts: { type: Array, default: () => [] },
  debtPayments: { type: Array, default: () => [] },
  receivables: { type: Array, default: () => [] },
  receivablePayments: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] }
})

const emit = defineEmits([
  'create',
  'pay',
  'delete',
  'create-receivable',
  'pay-receivable',
  'delete-receivable'
])

const activeMode = ref('my_debts') // 'my_debts' | 'others_owe_me'
const expandedDebtIds = ref(new Set())
const showSettledDebts = ref(false)
const confirmDeleteDebt = ref(null)

const activeDebts = computed(() => props.debts.filter((d) => d.status !== 'settled'))
const settledDebts = computed(() => props.debts.filter((d) => d.status === 'settled'))

const showForm = ref(false)
const lenderName = ref('')
const title = ref('')
const accountId = ref('')
const amount = ref(0)
const dueDate = ref('')
const errorMsg = ref('')

const payingDebt = ref(null)
const payAccountId = ref('')
const principalPaid = ref(0)
const interestPaid = ref(0)
const payError = ref('')
const isPaying = ref(false)
let paySeq = 0

const closePayModal = () => {
  if (isPaying.value) return
  payingDebt.value = null
}

useModalBehavior(
  () => Boolean(payingDebt.value || confirmDeleteDebt.value),
  () => {
    if (!isPaying.value) payingDebt.value = null
    confirmDeleteDebt.value = null
  }
)

const activeAccounts = computed(() => props.accounts.filter((a) => a.is_active))

const totalMyDebts = computed(() =>
  props.debts.reduce((sum, d) => sum + Math.max(0, d.principal_amount - (d.paid_principal || 0)), 0)
)

const totalOthersOweMe = computed(() =>
  props.receivables.reduce((sum, r) => sum + Math.max(0, r.principal_amount - (r.paid_amount || 0)), 0)
)

const paymentsByDebt = computed(() => {
  const map = new Map()
  for (const p of props.debtPayments) {
    if (!map.has(p.debt_id)) map.set(p.debt_id, [])
    map.get(p.debt_id).push(p)
  }
  return map
})

const toggleExpandDebt = (id) => {
  const next = new Set(expandedDebtIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedDebtIds.value = next
}

const handleConfirmDeleteDebt = () => {
  if (!confirmDeleteDebt.value) return
  emit('delete', confirmDeleteDebt.value.id)
  confirmDeleteDebt.value = null
}

const openCreate = () => {
  lenderName.value = ''
  title.value = ''
  accountId.value = activeAccounts.value[0]?.id || ''
  amount.value = 0
  dueDate.value = ''
  errorMsg.value = ''
  showForm.value = true
}

const openPay = (debt) => {
  payingDebt.value = debt
  payAccountId.value = activeAccounts.value[0]?.id || ''
  principalPaid.value = debt.principal_amount - (debt.paid_principal || 0)
  interestPaid.value = 0
  payError.value = ''
}

const handleCreate = () => {
  errorMsg.value = ''
  emit('create', {
    payload: {
      lender_name: lenderName.value,
      title: title.value || `Pinjaman ${lenderName.value}`,
      account_id: accountId.value || null,
      principal_amount: amount.value,
      due_date: dueDate.value || null
    },
    onDone: () => {
      showForm.value = false
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal mencatat utang.'
    }
  })
}

const handlePay = () => {
  if (isPaying.value || !payingDebt.value) return
  payError.value = ''
  isPaying.value = true
  const currentSeq = ++paySeq
  const targetId = payingDebt.value.id
  emit('pay', {
    payload: {
      debt_id: targetId,
      account_id: payAccountId.value,
      principal_paid: principalPaid.value,
      interest_paid: interestPaid.value
    },
    onDone: () => {
      if (currentSeq !== paySeq) return
      isPaying.value = false
      payingDebt.value = null
    },
    onError: (err) => {
      if (currentSeq !== paySeq) return
      isPaying.value = false
      payError.value = err?.message || 'Gagal mencatat cicilan utang.'
    }
  })
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-base font-bold text-slate-900">Utang &amp; Pinjaman</h2>
      <p class="text-xs text-slate-600">Kelola utang saya dan utang orang lain ke saya</p>
    </div>

    <!-- Ringkasan Utang Saya vs Utang Orang ke Saya -->
    <div class="grid grid-cols-2 gap-2.5">
      <div class="bg-white border border-sky-100 rounded-2xl p-3.5 min-w-0">
        <p class="text-[11px] font-medium text-slate-600">Utang Saya</p>
        <p class="text-xs sm:text-sm font-bold tabular-nums text-rose-700 mt-0.5 break-words">
          {{ formatRupiah(totalMyDebts) }}
        </p>
      </div>
      <div class="bg-white border border-sky-100 rounded-2xl p-3.5 min-w-0">
        <p class="text-[11px] font-medium text-slate-600">Utang Orang ke Saya</p>
        <p class="text-xs sm:text-sm font-bold tabular-nums text-emerald-700 mt-0.5 break-words">
          {{ formatRupiah(totalOthersOweMe) }}
        </p>
      </div>
    </div>

    <!-- Tab Switcher -->
    <div class="grid grid-cols-2 gap-1.5 p-1 bg-sky-50 border border-sky-100 rounded-xl">
      <button
        type="button"
        class="min-h-10 rounded-lg text-xs font-semibold transition-colors"
        :class="activeMode === 'my_debts' ? 'bg-sky-700 text-white' : 'text-slate-600'"
        @click="activeMode = 'my_debts'"
      >
        Utang Saya
      </button>
      <button
        type="button"
        class="min-h-10 rounded-lg text-xs font-semibold transition-colors"
        :class="activeMode === 'others_owe_me' ? 'bg-sky-700 text-white' : 'text-slate-600'"
        @click="activeMode = 'others_owe_me'"
      >
        Orang Berutang
      </button>
    </div>

    <ReceivablesView
      v-if="activeMode === 'others_owe_me'"
      embedded
      :receivables="receivables"
      :receivable-payments="receivablePayments"
      :accounts="accounts"
      @create="(e) => emit('create-receivable', e)"
      @pay="(e) => emit('pay-receivable', e)"
      @delete="(id) => emit('delete-receivable', id)"
    />

    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs text-slate-600">Memisahkan pokok utang dan bunga (Biaya Keuangan)</p>
        <button
          type="button"
          class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
          @click="openCreate"
        >
          <Plus class="w-4 h-4" aria-hidden="true" />
          <span>Catat Utang Saya</span>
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
          <label for="debt-lender" class="text-xs font-semibold text-slate-700">Pemberi Pinjaman</label>
          <input
            id="debt-lender"
            v-model="lenderName"
            type="text"
            required
            placeholder="Contoh: Koperasi, Bank"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <div class="space-y-1">
          <label for="debt-title" class="text-xs font-semibold text-slate-700">Keterangan</label>
          <input
            id="debt-title"
            v-model="title"
            type="text"
            placeholder="Contoh: Cicilan laptop"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="debt-account" class="text-xs font-semibold text-slate-700">Dana Masuk ke Akun</label>
          <select
            id="debt-account"
            v-model="accountId"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option value="">-- Tidak masuk kas (utang barang) --</option>
            <option v-for="acc in activeAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}
            </option>
          </select>
        </div>
        <div class="space-y-1">
          <label for="debt-amount" class="text-xs font-semibold text-slate-700">Nominal Pokok</label>
          <CurrencyInput id="debt-amount" v-model="amount" required />
        </div>
      </div>

      <div class="space-y-1">
        <label for="debt-due" class="text-xs font-semibold text-slate-700">Jatuh Tempo (Opsional)</label>
        <input
          id="debt-due"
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

    <!-- Daftar Utang Aktif & Lunas Terlipat -->
    <div
      v-if="debts.length === 0"
      class="bg-white border border-sky-100 rounded-2xl p-6 text-center text-xs text-slate-600"
    >
      Tidak ada catatan utang atau pinjaman.
    </div>

    <div v-else class="space-y-3">
      <div
        v-if="activeDebts.length === 0"
        class="bg-white border border-sky-100 rounded-2xl p-4 text-center text-xs text-slate-600"
      >
        Tidak ada utang aktif saat ini.
      </div>

      <div v-else class="space-y-2">
        <article
          v-for="debt in activeDebts"
          :key="debt.id"
          class="bg-white border border-sky-100 rounded-2xl px-4 py-3 space-y-2"
        >
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 class="text-sm font-bold text-slate-900 break-words">{{ debt.lender_name }}</h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700">
                  {{ debt.status === 'partial' ? 'Cicil' : 'Aktif' }}
                </span>
              </div>
              <p class="text-[11px] text-slate-600 truncate">
                {{ debt.title }}
                <span v-if="debt.due_date"> &bull; Tempo {{ formatTanggalSingkat(debt.due_date) }}</span>
              </p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-sm font-bold tabular-nums text-rose-700">
                {{ formatRupiah(debt.principal_amount - (debt.paid_principal || 0)) }}
              </p>
              <p v-if="(debt.paid_principal || 0) > 0" class="text-[10px] tabular-nums text-slate-600">
                dari {{ formatRupiah(debt.principal_amount) }}
              </p>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2 border-t border-sky-50">
            <button
              v-if="(paymentsByDebt.get(debt.id) || []).length > 0"
              type="button"
              :aria-expanded="expandedDebtIds.has(debt.id)"
              class="text-[11px] font-semibold text-sky-700 flex items-center gap-1 hover:underline"
              @click="toggleExpandDebt(debt.id)"
            >
              <ChevronUp v-if="expandedDebtIds.has(debt.id)" class="w-3.5 h-3.5" aria-hidden="true" />
              <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cicilan ({{ (paymentsByDebt.get(debt.id) || []).length }})</span>
            </button>
            <span v-else class="text-[11px] text-slate-500">Belum ada cicilan</span>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="min-h-10 px-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-semibold text-sky-800 flex items-center gap-1.5 hover:bg-sky-100"
                @click="openPay(debt)"
              >
                <CreditCard class="w-4 h-4" aria-hidden="true" />
                <span>Bayar</span>
              </button>
              <button
                type="button"
                class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center"
                :aria-label="`Hapus utang ${debt.lender_name}`"
                @click="confirmDeleteDebt = debt"
              >
                <Trash2 class="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            v-if="expandedDebtIds.has(debt.id) && (paymentsByDebt.get(debt.id) || []).length > 0"
            class="p-2.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-1.5 text-[11px]"
          >
            <div
              v-for="pay in paymentsByDebt.get(debt.id)"
              :key="pay.id"
              class="flex items-center justify-between gap-2"
            >
              <span class="text-slate-600">{{ formatTanggalSingkat(pay.paid_at) }}</span>
              <span class="font-semibold tabular-nums text-slate-800">
                Pokok {{ formatRupiah(pay.principal_paid) }}
                <template v-if="pay.interest_paid > 0">
                  + Bunga {{ formatRupiah(pay.interest_paid) }}
                </template>
              </span>
            </div>
          </div>
        </article>
      </div>

      <!-- Section Lipat: Sudah Lunas -->
      <div v-if="settledDebts.length > 0" class="space-y-2 pt-1">
        <button
          type="button"
          class="w-full min-h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-100"
          :aria-expanded="showSettledDebts"
          @click="showSettledDebts = !showSettledDebts"
        >
          <span class="flex items-center gap-1.5">
            <CheckCircle2 class="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Sudah Lunas ({{ settledDebts.length }})</span>
          </span>
          <ChevronUp v-if="showSettledDebts" class="w-4 h-4" aria-hidden="true" />
          <ChevronDown v-else class="w-4 h-4" aria-hidden="true" />
        </button>

        <div v-if="showSettledDebts" class="space-y-2">
          <article
            v-for="debt in settledDebts"
            :key="debt.id"
            class="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <h3 class="text-sm font-semibold text-slate-700 truncate">{{ debt.lender_name }}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
                    Lunas
                  </span>
                </div>
                <p class="text-[11px] text-slate-600 truncate">
                  {{ debt.title }} &bull; {{ formatRupiah(debt.principal_amount) }}
                </p>
              </div>
              <button
                type="button"
                class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center shrink-0"
                :aria-label="`Hapus utang ${debt.lender_name}`"
                @click="confirmDeleteDebt = debt"
              >
                <Trash2 class="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <button
              v-if="(paymentsByDebt.get(debt.id) || []).length > 0"
              type="button"
              :aria-expanded="expandedDebtIds.has(debt.id)"
              class="text-[11px] font-semibold text-sky-700 flex items-center gap-1 hover:underline"
              @click="toggleExpandDebt(debt.id)"
            >
              <ChevronUp v-if="expandedDebtIds.has(debt.id)" class="w-3.5 h-3.5" aria-hidden="true" />
              <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Riwayat Cicilan ({{ (paymentsByDebt.get(debt.id) || []).length }})</span>
            </button>
            <div
              v-if="expandedDebtIds.has(debt.id) && (paymentsByDebt.get(debt.id) || []).length > 0"
              class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5 text-[11px]"
            >
              <div
                v-for="pay in paymentsByDebt.get(debt.id)"
                :key="pay.id"
                class="flex items-center justify-between gap-2"
              >
                <span class="text-slate-600">{{ formatTanggalSingkat(pay.paid_at) }}</span>
                <span class="font-semibold tabular-nums text-slate-800">
                  Pokok {{ formatRupiah(pay.principal_paid) }}
                  <template v-if="pay.interest_paid > 0">
                    + Bunga {{ formatRupiah(pay.interest_paid) }}
                  </template>
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
    </template>

    <!-- Confirm Delete Debt -->
    <div
      v-if="confirmDeleteDebt"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi hapus catatan utang"
      @click.self="confirmDeleteDebt = null"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-slate-900">Hapus Catatan Utang?</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Catatan utang kepada <strong>{{ confirmDeleteDebt.lender_name }}</strong> beserta riwayat cicilannya akan dihapus dan saldo kas akan disesuaikan.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
            @click="confirmDeleteDebt = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold"
            @click="handleConfirmDeleteDebt"
          >
            Ya, Hapus
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Bayar Cicilan Utang -->
    <div
      v-if="payingDebt"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Bayar Cicilan Utang"
      @click.self="closePayModal"
    >
      <form
        class="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl p-5 safe-bottom-sheet space-y-4 shadow-xl"
        @submit.prevent="handlePay"
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-bold text-slate-900">Bayar ke {{ payingDebt.lender_name }}</h3>
          <button
            type="button"
            :disabled="isPaying"
            class="min-h-11 min-w-11 -mr-2 rounded-xl flex items-center justify-center text-slate-600 hover:bg-sky-100 disabled:opacity-50"
            aria-label="Tutup modal bayar cicilan"
            @click="closePayModal"
          >
            <X class="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div v-if="payError" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
          {{ payError }}
        </div>
        <div class="space-y-1">
          <label for="debt-pay-acc" class="text-xs font-semibold text-slate-700">Akun Pembayar</label>
          <select
            id="debt-pay-acc"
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
          <label for="debt-pay-principal" class="text-xs font-semibold text-slate-700">Pokok Utang Dibayar</label>
          <CurrencyInput id="debt-pay-principal" v-model="principalPaid" />
        </div>
        <div class="space-y-1">
          <label for="debt-pay-interest" class="text-xs font-semibold text-slate-700">
            Bunga / Biaya Admin (Otomatis dicatat sebagai Biaya Keuangan)
          </label>
          <CurrencyInput id="debt-pay-interest" v-model="interestPaid" />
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
            {{ isPaying ? 'Menyimpan...' : 'Bayar Cicilan' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
