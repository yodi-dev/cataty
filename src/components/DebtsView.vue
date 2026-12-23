<script setup>
import { ref, computed, nextTick } from 'vue'
import {
  Plus,
  CreditCard,
  CheckCircle2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Wallet,
  Check,
  X
} from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import AccountPickerSheet from './AccountPickerSheet.vue'
import FloatingDockPortal from './FloatingDockPortal.vue'
import ReceivablesView from './ReceivablesView.vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { sortAccountsByUsage } from '../utils/ledgerEngine.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  debts: { type: Array, default: () => [] },
  debtPayments: { type: Array, default: () => [] },
  receivables: { type: Array, default: () => [] },
  receivablePayments: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  transactions: { type: Array, default: () => [] }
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
const receivablesViewRef = ref(null)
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
const formPickerOpen = ref(false)
const formAccountChosen = ref(false)

const payingDebt = ref(null)
const payAccountId = ref('')
const principalPaid = ref(0)
const interestPaid = ref(0)
const payError = ref('')
const isPaying = ref(false)
const payPickerOpen = ref(false)
let paySeq = 0

const closePayModal = () => {
  if (isPaying.value) return
  if (payPickerOpen.value) {
    payPickerOpen.value = false
    return
  }
  payingDebt.value = null
}

const closeFormModal = () => {
  if (formPickerOpen.value) {
    formPickerOpen.value = false
    return
  }
  showForm.value = false
}

useModalBehavior(
  () => Boolean(payingDebt.value || confirmDeleteDebt.value || showForm.value),
  () => {
    if (showForm.value) {
      closeFormModal()
      return
    }
    if (payingDebt.value) {
      closePayModal()
      return
    }
    confirmDeleteDebt.value = null
  }
)

const activeAccounts = computed(() =>
  sortAccountsByUsage(
    props.accounts.filter((a) => a.is_active),
    props.transactions
  )
)

const accountsMap = computed(() => new Map(props.accounts.map((a) => [a.id, a])))

const getAccountBalance = (id) => {
  if (!props.accountBalances || typeof props.accountBalances.get !== 'function') return 0
  return props.accountBalances.get(id) ?? 0
}

const getAccountLabel = (id) => {
  if (!id) return formAccountChosen.value ? 'Tidak masuk kas (utang barang)' : 'Pilih akun'
  return accountsMap.value.get(id)?.name || 'Pilih akun'
}

const focusById = (id) => {
  nextTick(() => {
    const el = document.getElementById(id)
    if (el && typeof el.focus === 'function') el.focus()
  })
}

const selectFormAccount = (id) => {
  accountId.value = id
  formAccountChosen.value = true
  formPickerOpen.value = false
  focusById('debt-amount')
}

const selectPayAccount = (id) => {
  payAccountId.value = id
  payPickerOpen.value = false
  focusById('debt-pay-principal')
}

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
  const hasMultiple = activeAccounts.value.length > 1
  accountId.value = hasMultiple ? '' : activeAccounts.value[0]?.id || ''
  formAccountChosen.value = !hasMultiple
  amount.value = 0
  dueDate.value = ''
  errorMsg.value = ''
  showForm.value = true
  formPickerOpen.value = activeAccounts.value.length > 0
  if (!formPickerOpen.value) focusById('debt-amount')
}

const handleFabClick = () => {
  if (activeMode.value === 'others_owe_me') {
    receivablesViewRef.value?.openCreate()
    return
  }
  openCreate()
}

const openPay = (debt) => {
  payingDebt.value = debt
  payAccountId.value = activeAccounts.value.length > 1 ? '' : activeAccounts.value[0]?.id || ''
  principalPaid.value = debt.principal_amount - (debt.paid_principal || 0)
  interestPaid.value = 0
  payError.value = ''
  payPickerOpen.value = activeAccounts.value.length > 1
  if (!payPickerOpen.value) focusById('debt-pay-principal')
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
      formPickerOpen.value = false
      showForm.value = false
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal mencatat utang.'
    }
  })
}

const handlePay = () => {
  if (isPaying.value || !payingDebt.value || !payAccountId.value) return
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
      payPickerOpen.value = false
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
    <!-- Header Info Murni (tanpa tombol/tab di atas) -->
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Utang &amp; Pinjaman</h2>
      <p class="text-xs text-[#4B647D]">Kelola utang saya dan utang orang lain ke saya</p>
    </div>

    <!-- Ringkasan 2 Kolom Sejajar (kartu putih seragam) -->
    <div class="card-elevated rounded-2xl grid grid-cols-2 divide-x divide-[#E6F0F8] text-center py-3 px-2">
      <div class="px-2 min-w-0">
        <p class="text-[11px] font-medium text-[#4B647D]">Utang Saya</p>
        <p class="text-sm font-bold tabular-nums text-[#C41E3A] mt-0.5 break-words">
          {{ formatRupiah(totalMyDebts) }}
        </p>
      </div>
      <div class="px-2 min-w-0">
        <p class="text-[11px] font-medium text-[#4B647D]">Utang Orang ke Saya</p>
        <p class="text-sm font-bold tabular-nums text-[#0B7A4B] mt-0.5 break-words">
          {{ formatRupiah(totalOthersOweMe) }}
        </p>
      </div>
    </div>

    <ReceivablesView
      v-if="activeMode === 'others_owe_me'"
      ref="receivablesViewRef"
      embedded
      :receivables="receivables"
      :receivable-payments="receivablePayments"
      :accounts="accounts"
      :account-balances="accountBalances"
      :transactions="transactions"
      @create="(e) => emit('create-receivable', e)"
      @pay="(e) => emit('pay-receivable', e)"
      @delete="(id) => emit('delete-receivable', id)"
    />

    <template v-else>
      <!-- Daftar Utang Aktif & Lunas Terlipat -->
      <div
        v-if="debts.length === 0"
        class="card-elevated rounded-2xl p-8 text-center text-xs text-[#4B647D]"
      >
        Tidak ada catatan utang atau pinjaman. Tekan tombol + di kanan bawah untuk mencatat.
      </div>

      <div v-else class="space-y-3">
        <div
          v-if="activeDebts.length === 0"
          class="card-elevated rounded-2xl p-5 text-center text-xs text-[#4B647D]"
        >
          Tidak ada utang aktif saat ini.
        </div>

        <div v-else class="card-elevated rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
          <article
            v-for="debt in activeDebts"
            :key="debt.id"
            class="px-4 py-3 space-y-2"
          >
            <div class="flex items-start justify-between gap-2.5">
              <div class="min-w-0 space-y-0.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <h3 class="text-sm font-bold text-[#0B2545] break-words">{{ debt.lender_name }}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FCEBEF] text-[#C41E3A]">
                    {{ debt.status === 'partial' ? 'Cicil' : 'Aktif' }}
                  </span>
                </div>
                <p class="text-[11px] text-[#4B647D] truncate">
                  {{ debt.title }}
                  <span v-if="debt.due_date"> &middot; Tempo {{ formatTanggalSingkat(debt.due_date) }}</span>
                </p>
              </div>
              <div class="text-right shrink-0">
                <p class="text-sm font-bold tabular-nums text-[#C41E3A]">
                  {{ formatRupiah(debt.principal_amount - (debt.paid_principal || 0)) }}
                </p>
                <p v-if="(debt.paid_principal || 0) > 0" class="text-[10px] tabular-nums text-[#56708A]">
                  dari {{ formatRupiah(debt.principal_amount) }}
                </p>
              </div>
            </div>

            <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#F2F7FB]">
              <button
                v-if="(paymentsByDebt.get(debt.id) || []).length > 0"
                type="button"
                :aria-expanded="expandedDebtIds.has(debt.id)"
                class="text-[11px] font-semibold text-[#0A4D7A] flex items-center gap-1 hover:underline"
                @click="toggleExpandDebt(debt.id)"
              >
                <ChevronUp v-if="expandedDebtIds.has(debt.id)" class="w-3.5 h-3.5" aria-hidden="true" />
                <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cicilan ({{ (paymentsByDebt.get(debt.id) || []).length }})</span>
              </button>
              <span v-else class="text-[11px] text-[#56708A]">Belum ada cicilan</span>

              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-xl bg-[#E8F3FC] border border-[#D5E2EE] text-xs font-semibold text-[#0A4D7A] flex items-center gap-1.5 hover:bg-[#D5E2EE]"
                  @click="openPay(debt)"
                >
                  <CreditCard class="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bayar</span>
                </button>
                <button
                  type="button"
                  class="min-h-9 min-w-9 rounded-xl text-[#56708A] hover:bg-[#FCEBEF] hover:text-[#C41E3A] flex items-center justify-center"
                  :aria-label="`Hapus utang ${debt.lender_name}`"
                  @click="confirmDeleteDebt = debt"
                >
                  <Trash2 class="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              v-if="expandedDebtIds.has(debt.id) && (paymentsByDebt.get(debt.id) || []).length > 0"
              class="p-2.5 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] space-y-1.5 text-[11px]"
            >
              <div
                v-for="pay in paymentsByDebt.get(debt.id)"
                :key="pay.id"
                class="flex items-center justify-between gap-2"
              >
                <span class="text-[#4B647D]">{{ formatTanggalSingkat(pay.paid_at) }}</span>
                <span class="font-semibold tabular-nums text-[#0B2545]">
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
            class="w-full min-h-11 px-3.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] flex items-center justify-between text-xs font-semibold text-[#4B647D] hover:bg-[#E6F0F8]"
            :aria-expanded="showSettledDebts"
            @click="showSettledDebts = !showSettledDebts"
          >
            <span class="flex items-center gap-1.5">
              <CheckCircle2 class="w-4 h-4 text-[#0B7A4B]" aria-hidden="true" />
              <span>Sudah Lunas ({{ settledDebts.length }})</span>
            </span>
            <ChevronUp v-if="showSettledDebts" class="w-4 h-4" aria-hidden="true" />
            <ChevronDown v-else class="w-4 h-4" aria-hidden="true" />
          </button>

          <div v-if="showSettledDebts" class="space-y-2">
            <article
              v-for="debt in settledDebts"
              :key="debt.id"
              class="bg-[#F2F7FB] border border-[#D5E2EE] rounded-2xl px-4 py-3 space-y-2"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <h3 class="text-sm font-semibold text-[#0B2545] truncate">{{ debt.lender_name }}</h3>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F6EE] text-[#0B7A4B]">
                      Lunas
                    </span>
                  </div>
                  <p class="text-[11px] text-[#4B647D] truncate">
                    {{ debt.title }} &middot; {{ formatRupiah(debt.principal_amount) }}
                  </p>
                </div>
                <button
                  type="button"
                  class="min-h-10 min-w-10 rounded-xl text-[#56708A] hover:bg-[#FCEBEF] hover:text-[#C41E3A] flex items-center justify-center shrink-0"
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
                class="text-[11px] font-semibold text-[#0A4D7A] flex items-center gap-1 hover:underline"
                @click="toggleExpandDebt(debt.id)"
              >
                <ChevronUp v-if="expandedDebtIds.has(debt.id)" class="w-3.5 h-3.5" aria-hidden="true" />
                <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
                <span>Riwayat Cicilan ({{ (paymentsByDebt.get(debt.id) || []).length }})</span>
              </button>
              <div
                v-if="expandedDebtIds.has(debt.id) && (paymentsByDebt.get(debt.id) || []).length > 0"
                class="p-2.5 rounded-xl bg-white border border-[#D5E2EE] space-y-1.5 text-[11px]"
              >
                <div
                  v-for="pay in paymentsByDebt.get(debt.id)"
                  :key="pay.id"
                  class="flex items-center justify-between gap-2"
                >
                  <span class="text-[#4B647D]">{{ formatTanggalSingkat(pay.paid_at) }}</span>
                  <span class="font-semibold tabular-nums text-[#0B2545]">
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

    <!-- Floating Bottom Dock: Tab 2 Kolom + FAB (+) kanan bawah -->
    <FloatingDockPortal>
    <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
      <div class="max-w-3xl mx-auto px-4 flex items-center gap-2">
        <div
          role="tablist"
          aria-label="Jenis catatan utang"
          class="pointer-events-auto flex-1 min-w-0 h-12 p-1 rounded-full bg-white/95 backdrop-blur-md border border-[#D5E2EE] shadow-lg shadow-[#0B2545]/12 grid grid-cols-2 gap-0.5"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="activeMode === 'my_debts'"
            class="rounded-full text-xs font-bold transition-colors truncate px-2"
            :class="
              activeMode === 'my_debts'
                ? 'bg-[#C41E3A] text-white shadow-xs'
                : 'text-[#4B647D] hover:text-[#0B2545]'
            "
            @click="activeMode = 'my_debts'"
          >
            Utang Saya
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeMode === 'others_owe_me'"
            class="rounded-full text-xs font-bold transition-colors truncate px-2"
            :class="
              activeMode === 'others_owe_me'
                ? 'bg-[#0B7A4B] text-white shadow-xs'
                : 'text-[#4B647D] hover:text-[#0B2545]'
            "
            @click="activeMode = 'others_owe_me'"
          >
            Orang Berutang
          </button>
        </div>

        <button
          type="button"
          class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
          :aria-label="activeMode === 'my_debts' ? 'Catat utang saya baru' : 'Catat utang orang baru'"
          @click="handleFabClick"
        >
          <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
        </button>
      </div>
    </div>
    </FloatingDockPortal>

    <!-- Bottom Sheet Catat Utang Saya (seragam dengan TransactionFormModal) -->
    <Transition name="sheet-modal">
      <div
        v-if="showForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Catat Utang Saya"
        @click.self="closeFormModal"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545]">Catat Utang Saya</h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8]"
              aria-label="Tutup form utang"
              @click="closeFormModal"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <form
              id="cataty-debt-form"
              class="flex-1 overflow-y-auto p-4 space-y-3.5"
              @submit.prevent="handleCreate"
            >
              <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
                {{ errorMsg }}
              </div>

              <!-- 1. Dana Masuk ke Akun -->
              <div class="space-y-1">
                <span class="block text-[11px] font-semibold text-[#4B647D]">Dana Masuk ke Akun</span>
                <button
                  type="button"
                  class="w-full min-h-11 px-3.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] flex items-center justify-between gap-2 text-left transition-colors"
                  @click="formPickerOpen = true"
                >
                  <span class="flex items-center gap-2 min-w-0">
                    <Wallet class="w-4 h-4 text-[#0A4D7A] shrink-0" aria-hidden="true" />
                    <span class="text-sm font-semibold text-[#0B2545] truncate">
                      {{ getAccountLabel(accountId) }}
                    </span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span v-if="accountId" class="text-xs font-semibold tabular-nums text-[#56708A]">
                      {{ formatRupiah(getAccountBalance(accountId)) }}
                    </span>
                    <ChevronDown class="w-4 h-4 text-[#56708A]" aria-hidden="true" />
                  </span>
                </button>
              </div>

              <!-- 2. Nominal Pokok -->
              <div class="space-y-1">
                <label for="debt-amount" class="block text-[11px] font-semibold text-[#4B647D]">Nominal Pokok</label>
                <CurrencyInput id="debt-amount" v-model="amount" required />
              </div>

              <!-- 3. Pemberi Pinjaman & Keterangan -->
              <div class="space-y-1">
                <label for="debt-lender" class="block text-[11px] font-semibold text-[#4B647D]">Pemberi Pinjaman</label>
                <input
                  id="debt-lender"
                  v-model="lenderName"
                  type="text"
                  required
                  placeholder="Contoh: Koperasi, Bank"
                  class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                />
              </div>

              <div class="space-y-1">
                <label for="debt-title" class="block text-[11px] font-semibold text-[#4B647D]">Keterangan (Opsional)</label>
                <input
                  id="debt-title"
                  v-model="title"
                  type="text"
                  placeholder="Contoh: Cicilan laptop"
                  class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                />
              </div>

              <!-- 4. Jatuh Tempo -->
              <div class="space-y-1">
                <label for="debt-due" class="block text-[11px] font-semibold text-[#4B647D]">Jatuh Tempo (Opsional)</label>
                <input
                  id="debt-due"
                  v-model="dueDate"
                  type="date"
                  class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                />
              </div>
            </form>

            <AccountPickerSheet
              :open="formPickerOpen"
              title="Dana Masuk ke Akun Mana?"
              :accounts="activeAccounts"
              :account-balances="accountBalances"
              :selected-id="accountId"
              allow-empty
              :highlight-empty="formAccountChosen"
              empty-label="Tidak masuk kas (utang barang)"
              @select="selectFormAccount"
              @close="formPickerOpen = false"
            />
          </div>

          <div class="relative z-30 shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-white/95 backdrop-blur-md border-t border-[#E6F0F8] flex items-center justify-end gap-2">
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
              @click="closeFormModal"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-debt-form"
              class="h-11 px-5 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold shadow-md shadow-[#0A4D7A]/25 inline-flex items-center gap-1.5"
            >
              <Check class="w-4 h-4" :stroke-width="2.5" aria-hidden="true" />
              <span>Simpan</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Confirm Delete Debt -->
    <Transition name="sheet-modal">
      <div
        v-if="confirmDeleteDebt"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi hapus catatan utang"
        @click.self="confirmDeleteDebt = null"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
          <h3 class="text-base font-bold text-[#0B2545]">Hapus Catatan Utang?</h3>
          <p class="text-xs text-[#4B647D] leading-relaxed">
            Catatan utang kepada <strong>{{ confirmDeleteDebt.lender_name }}</strong> beserta riwayat cicilannya akan dihapus dan saldo kas akan disesuaikan.
          </p>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="min-h-11 px-4 rounded-xl bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
              @click="confirmDeleteDebt = null"
            >
              Batal
            </button>
            <button
              type="button"
              class="min-h-11 px-4 rounded-xl bg-[#C41E3A] text-white text-xs font-semibold"
              @click="handleConfirmDeleteDebt"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Modal Bayar Cicilan Utang -->
    <Transition name="sheet-modal">
      <div
        v-if="payingDebt"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Bayar Cicilan Utang"
        @click.self="closePayModal"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545] truncate">Bayar ke {{ payingDebt.lender_name }}</h3>
            <button
              type="button"
              :disabled="isPaying"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8] disabled:opacity-50"
              aria-label="Tutup modal bayar cicilan"
              @click="closePayModal"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <form
              id="cataty-debt-pay-form"
              class="flex-1 overflow-y-auto p-4 space-y-3.5"
              @submit.prevent="handlePay"
            >
              <div v-if="payError" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
                {{ payError }}
              </div>

              <div class="space-y-1">
                <span class="block text-[11px] font-semibold text-[#4B647D]">Akun Pembayar</span>
                <button
                  type="button"
                  class="w-full min-h-11 px-3.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] flex items-center justify-between gap-2 text-left transition-colors"
                  @click="payPickerOpen = true"
                >
                  <span class="flex items-center gap-2 min-w-0">
                    <Wallet class="w-4 h-4 text-[#0A4D7A] shrink-0" aria-hidden="true" />
                    <span class="text-sm font-semibold text-[#0B2545] truncate">
                      {{ getAccountLabel(payAccountId) }}
                    </span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span v-if="payAccountId" class="text-xs font-semibold tabular-nums text-[#56708A]">
                      {{ formatRupiah(getAccountBalance(payAccountId)) }}
                    </span>
                    <ChevronDown class="w-4 h-4 text-[#56708A]" aria-hidden="true" />
                  </span>
                </button>
              </div>

              <div class="space-y-1">
                <label for="debt-pay-principal" class="block text-[11px] font-semibold text-[#4B647D]">Pokok Utang Dibayar</label>
                <CurrencyInput id="debt-pay-principal" v-model="principalPaid" />
              </div>

              <div class="space-y-1">
                <label for="debt-pay-interest" class="block text-[11px] font-semibold text-[#4B647D]">
                  Bunga / Biaya Admin (Otomatis dicatat sebagai Biaya Keuangan)
                </label>
                <CurrencyInput id="debt-pay-interest" v-model="interestPaid" />
              </div>
            </form>

            <AccountPickerSheet
              :open="payPickerOpen"
              title="Bayar dari Akun Mana?"
              :accounts="activeAccounts"
              :account-balances="accountBalances"
              :selected-id="payAccountId"
              @select="selectPayAccount"
              @close="payPickerOpen = false"
            />
          </div>

          <div class="relative z-30 shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-white/95 backdrop-blur-md border-t border-[#E6F0F8] flex items-center justify-end gap-2">
            <button
              type="button"
              :disabled="isPaying"
              class="h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D] disabled:opacity-50"
              @click="closePayModal"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-debt-pay-form"
              :disabled="isPaying || !payAccountId"
              class="h-11 px-5 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold shadow-md shadow-[#0A4D7A]/25 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check class="w-4 h-4" :stroke-width="2.5" aria-hidden="true" />
              <span>{{ isPaying ? 'Menyimpan...' : 'Bayar Cicilan' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
