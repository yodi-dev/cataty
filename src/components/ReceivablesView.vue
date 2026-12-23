<script setup>
import { ref, computed, nextTick } from 'vue'
import {
  Plus,
  HandCoins,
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
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { sortAccountsByUsage } from '../utils/ledgerEngine.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  receivables: { type: Array, default: () => [] },
  receivablePayments: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  transactions: { type: Array, default: () => [] },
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
const formPickerOpen = ref(false)

const payingItem = ref(null)
const payAccountId = ref('')
const payAmount = ref(0)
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
  payingItem.value = null
}

const closeFormModal = () => {
  if (formPickerOpen.value) {
    formPickerOpen.value = false
    return
  }
  showForm.value = false
}

useModalBehavior(
  () => Boolean(payingItem.value || confirmDeleteRec.value || showForm.value),
  () => {
    if (showForm.value) {
      closeFormModal()
      return
    }
    if (payingItem.value) {
      closePayModal()
      return
    }
    confirmDeleteRec.value = null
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

const getAccountName = (id) => accountsMap.value.get(id)?.name || 'Pilih akun'

const focusById = (id) => {
  nextTick(() => {
    const el = document.getElementById(id)
    if (el && typeof el.focus === 'function') el.focus()
  })
}

const selectFormAccount = (id) => {
  accountId.value = id
  formPickerOpen.value = false
  focusById('rec-principal')
}

const selectPayAccount = (id) => {
  payAccountId.value = id
  payPickerOpen.value = false
  focusById('rec-pay-amount')
}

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
  accountId.value = activeAccounts.value.length > 1 ? '' : activeAccounts.value[0]?.id || ''
  amount.value = 0
  dueDate.value = ''
  errorMsg.value = ''
  showForm.value = true
  formPickerOpen.value = activeAccounts.value.length > 1
  if (!formPickerOpen.value) focusById('rec-principal')
}

const openPay = (rec) => {
  payingItem.value = rec
  payAccountId.value = activeAccounts.value.length > 1 ? '' : activeAccounts.value[0]?.id || ''
  payAmount.value = rec.principal_amount - (rec.paid_amount || 0)
  payError.value = ''
  payPickerOpen.value = activeAccounts.value.length > 1
  if (!payPickerOpen.value) focusById('rec-pay-amount')
}

const handleCreate = () => {
  if (!accountId.value) return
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
      formPickerOpen.value = false
      showForm.value = false
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal mencatat piutang.'
    }
  })
}

const handlePay = () => {
  if (isPaying.value || !payingItem.value || !payAccountId.value) return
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
      payPickerOpen.value = false
      payingItem.value = null
    },
    onError: (err) => {
      if (currentSeq !== paySeq) return
      isPaying.value = false
      payError.value = err?.message || 'Gagal mencatat pembayaran piutang.'
    }
  })
}

defineExpose({ openCreate })
</script>

<template>
  <div class="space-y-3">
    <div v-if="!embedded">
      <h2 class="text-base font-bold text-ink">Utang Orang ke Saya</h2>
      <p class="text-xs text-muted">Tidak mengotori laporan pengeluaran pribadi</p>
    </div>

    <!-- Daftar Piutang Aktif & Lunas Terlipat -->
    <div
      v-if="receivables.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-muted"
    >
      Belum ada catatan piutang atau talangan. Tekan tombol + di kanan bawah untuk mencatat.
    </div>

    <div v-else class="space-y-3">
      <div
        v-if="activeReceivables.length === 0"
        class="card-elevated rounded-2xl p-5 text-center text-xs text-muted"
      >
        Tidak ada piutang aktif saat ini.
      </div>

      <div v-else class="card-elevated rounded-2xl divide-y divide-soft overflow-hidden">
        <article
          v-for="rec in activeReceivables"
          :key="rec.id"
          class="px-4 py-3 space-y-2"
        >
          <div class="flex items-start justify-between gap-2.5">
            <div class="min-w-0 space-y-0.5">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 class="text-sm font-bold text-ink break-words">{{ rec.person_name }}</h3>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-warning-soft text-warning">
                  {{ rec.status === 'partial' ? 'Cicil' : 'Aktif' }}
                </span>
              </div>
              <p class="text-[11px] text-muted truncate">
                {{ rec.title }}
                <span v-if="rec.due_date"> &middot; Tempo {{ formatTanggalSingkat(rec.due_date) }}</span>
              </p>
            </div>
            <div class="text-right shrink-0">
              <p class="text-sm font-bold tabular-nums text-income">
                +{{ formatRupiah(rec.principal_amount - (rec.paid_amount || 0)) }}
              </p>
              <p v-if="(rec.paid_amount || 0) > 0" class="text-[10px] tabular-nums text-subtle">
                dari {{ formatRupiah(rec.principal_amount) }}
              </p>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 pt-2 border-t border-canvas">
            <button
              v-if="(paymentsByRec.get(rec.id) || []).length > 0"
              type="button"
              :aria-expanded="expandedRecIds.has(rec.id)"
              class="text-[11px] font-semibold text-primary flex items-center gap-1 hover:underline"
              @click="toggleExpandRec(rec.id)"
            >
              <ChevronUp v-if="expandedRecIds.has(rec.id)" class="w-3.5 h-3.5" aria-hidden="true" />
              <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cicilan ({{ (paymentsByRec.get(rec.id) || []).length }})</span>
            </button>
            <span v-else class="text-[11px] text-subtle">Belum ada pembayaran</span>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="min-h-9 px-3 rounded-xl bg-info-soft border border-line text-xs font-semibold text-primary flex items-center gap-1.5 hover:bg-line"
                @click="openPay(rec)"
              >
                <HandCoins class="w-3.5 h-3.5" aria-hidden="true" />
                <span>Terima Bayar</span>
              </button>
              <button
                type="button"
                class="min-h-9 min-w-9 rounded-xl text-subtle hover:bg-expense-soft hover:text-expense flex items-center justify-center"
                :aria-label="`Hapus piutang ${rec.person_name}`"
                @click="confirmDeleteRec = rec"
              >
                <Trash2 class="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            v-if="expandedRecIds.has(rec.id) && (paymentsByRec.get(rec.id) || []).length > 0"
            class="p-2.5 rounded-xl bg-canvas border border-soft space-y-1.5 text-[11px]"
          >
            <div
              v-for="pay in paymentsByRec.get(rec.id)"
              :key="pay.id"
              class="flex items-center justify-between gap-2"
            >
              <span class="text-muted">{{ formatTanggalSingkat(pay.paid_at) }}</span>
              <span class="font-semibold tabular-nums text-income">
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
          class="w-full min-h-11 px-3.5 rounded-xl bg-canvas border border-line flex items-center justify-between text-xs font-semibold text-muted hover:bg-soft"
          :aria-expanded="showSettledRecs"
          @click="showSettledRecs = !showSettledRecs"
        >
          <span class="flex items-center gap-1.5">
            <CheckCircle2 class="w-4 h-4 text-income" aria-hidden="true" />
            <span>Sudah Lunas ({{ settledReceivables.length }})</span>
          </span>
          <ChevronUp v-if="showSettledRecs" class="w-4 h-4" aria-hidden="true" />
          <ChevronDown v-else class="w-4 h-4" aria-hidden="true" />
        </button>

        <div v-if="showSettledRecs" class="space-y-2">
          <article
            v-for="rec in settledReceivables"
            :key="rec.id"
            class="bg-canvas border border-line rounded-2xl px-4 py-3 space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <h3 class="text-sm font-semibold text-ink truncate">{{ rec.person_name }}</h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-income-soft text-income">
                    Lunas
                  </span>
                </div>
                <p class="text-[11px] text-muted truncate">
                  {{ rec.title }} &middot; {{ formatRupiah(rec.principal_amount) }}
                </p>
              </div>
              <button
                type="button"
                class="min-h-10 min-w-10 rounded-xl text-subtle hover:bg-expense-soft hover:text-expense flex items-center justify-center shrink-0"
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
              class="text-[11px] font-semibold text-primary flex items-center gap-1 hover:underline"
              @click="toggleExpandRec(rec.id)"
            >
              <ChevronUp v-if="expandedRecIds.has(rec.id)" class="w-3.5 h-3.5" aria-hidden="true" />
              <ChevronDown v-else class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Riwayat Cicilan ({{ (paymentsByRec.get(rec.id) || []).length }})</span>
            </button>
            <div
              v-if="expandedRecIds.has(rec.id) && (paymentsByRec.get(rec.id) || []).length > 0"
              class="p-2.5 rounded-xl bg-surface border border-line space-y-1.5 text-[11px]"
            >
              <div
                v-for="pay in paymentsByRec.get(rec.id)"
                :key="pay.id"
                class="flex items-center justify-between gap-2"
              >
                <span class="text-muted">{{ formatTanggalSingkat(pay.paid_at) }}</span>
                <span class="font-semibold tabular-nums text-income">
                  +{{ formatRupiah(pay.amount) }}
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>

    <!-- Floating FAB (+) kanan bawah bila dibuka standalone -->
    <div
      v-if="!embedded"
      class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-30 pointer-events-none"
    >
      <div class="max-w-3xl mx-auto px-4 flex justify-end">
        <button
          type="button"
          class="pointer-events-auto w-14 h-14 rounded-full bg-primary hover:bg-primary-hover text-white flex items-center justify-center shadow-lg shadow-primary/35 active:scale-95 transition-all"
          aria-label="Catat utang orang baru"
          @click="openCreate"
        >
          <Plus class="w-6 h-6" :stroke-width="2.5" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- Bottom Sheet Catat Utang Orang (seragam dengan TransactionFormModal) -->
    <Transition name="sheet-modal">
      <div
        v-if="showForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Catat Utang Orang"
        @click.self="closeFormModal"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-surface rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-canvas border-b border-soft">
            <h3 class="text-base font-bold text-ink">Catat Utang Orang</h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-muted hover:bg-soft"
              aria-label="Tutup form piutang"
              @click="closeFormModal"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <form
              id="cataty-rec-form"
              class="flex-1 overflow-y-auto p-4 space-y-3.5"
              @submit.prevent="handleCreate"
            >
              <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-expense-soft text-xs text-expense">
                {{ errorMsg }}
              </div>

              <!-- 1. Akun Sumber Dana -->
              <div class="space-y-1">
                <span class="block text-[11px] font-semibold text-muted">Akun Sumber Dana</span>
                <button
                  type="button"
                  class="w-full min-h-11 px-3.5 rounded-xl bg-canvas border border-line hover:border-accent flex items-center justify-between gap-2 text-left transition-colors"
                  @click="formPickerOpen = true"
                >
                  <span class="flex items-center gap-2 min-w-0">
                    <Wallet class="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span class="text-sm font-semibold text-ink truncate">
                      {{ getAccountName(accountId) }}
                    </span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span v-if="accountId" class="text-xs font-semibold tabular-nums text-subtle">
                      {{ formatRupiah(getAccountBalance(accountId)) }}
                    </span>
                    <ChevronDown class="w-4 h-4 text-subtle" aria-hidden="true" />
                  </span>
                </button>
              </div>

              <!-- 2. Nominal -->
              <div class="space-y-1">
                <label for="rec-principal" class="block text-[11px] font-semibold text-muted">Nominal</label>
                <CurrencyInput id="rec-principal" v-model="amount" required />
              </div>

              <!-- 3. Nama Peminjam & Keperluan -->
              <div class="space-y-1">
                <label for="rec-person" class="block text-[11px] font-semibold text-muted">Nama Peminjam</label>
                <input
                  id="rec-person"
                  v-model="personName"
                  type="text"
                  required
                  placeholder="Contoh: Danu"
                  class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink"
                />
              </div>

              <div class="space-y-1">
                <label for="rec-purpose" class="block text-[11px] font-semibold text-muted">Keperluan (Opsional)</label>
                <input
                  id="rec-purpose"
                  v-model="title"
                  type="text"
                  placeholder="Contoh: Talangan makan"
                  class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink"
                />
              </div>

              <!-- 4. Jatuh Tempo -->
              <div class="space-y-1">
                <label for="rec-due-date" class="block text-[11px] font-semibold text-muted">Jatuh Tempo (Opsional)</label>
                <input
                  id="rec-due-date"
                  v-model="dueDate"
                  type="date"
                  class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink"
                />
              </div>
            </form>

            <AccountPickerSheet
              :open="formPickerOpen"
              title="Dari Akun Mana?"
              :accounts="activeAccounts"
              :account-balances="accountBalances"
              :selected-id="accountId"
              @select="selectFormAccount"
              @close="formPickerOpen = false"
            />
          </div>

          <!-- Floating Bottom Dock -->
          <div class="relative z-30 shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-dock backdrop-blur-md border-t border-soft flex items-center justify-end gap-2">
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-muted"
              @click="closeFormModal"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-rec-form"
              :disabled="!accountId"
              class="h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/25 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check class="w-4 h-4" :stroke-width="2.5" aria-hidden="true" />
              <span>Simpan</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Confirm Delete Receivable -->
    <Transition name="sheet-modal">
      <div
        v-if="confirmDeleteRec"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-scrim backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi hapus catatan piutang"
        @click.self="confirmDeleteRec = null"
      >
        <div class="modal-panel w-full max-w-sm bg-surface rounded-2xl p-5 space-y-4 shadow-xl">
          <h3 class="text-base font-bold text-ink">Hapus Catatan Utang Orang?</h3>
          <p class="text-xs text-muted leading-relaxed">
            Catatan utang <strong>{{ confirmDeleteRec.person_name }}</strong> beserta riwayat pembayarannya akan dihapus dan saldo kas akan disesuaikan.
          </p>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="min-h-11 px-4 rounded-xl bg-soft text-xs font-semibold text-muted"
              @click="confirmDeleteRec = null"
            >
              Batal
            </button>
            <button
              type="button"
              class="min-h-11 px-4 rounded-xl bg-expense text-white text-xs font-semibold"
              @click="handleConfirmDeleteRec"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Modal Pembayaran Piutang -->
    <Transition name="sheet-modal">
      <div
        v-if="payingItem"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Catat Pengembalian Piutang"
        @click.self="closePayModal"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-surface rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-canvas border-b border-soft">
            <h3 class="text-base font-bold text-ink truncate">
              Pengembalian dari {{ payingItem.person_name }}
            </h3>
            <button
              type="button"
              :disabled="isPaying"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-muted hover:bg-soft disabled:opacity-50"
              aria-label="Tutup modal pengembalian piutang"
              @click="closePayModal"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <form
              id="cataty-rec-pay-form"
              class="flex-1 overflow-y-auto p-4 space-y-3.5"
              @submit.prevent="handlePay"
            >
              <div v-if="payError" role="alert" class="p-2.5 rounded-xl bg-expense-soft text-xs text-expense">
                {{ payError }}
              </div>

              <div class="space-y-1">
                <span class="block text-[11px] font-semibold text-muted">Masuk ke Akun</span>
                <button
                  type="button"
                  class="w-full min-h-11 px-3.5 rounded-xl bg-canvas border border-line hover:border-accent flex items-center justify-between gap-2 text-left transition-colors"
                  @click="payPickerOpen = true"
                >
                  <span class="flex items-center gap-2 min-w-0">
                    <Wallet class="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    <span class="text-sm font-semibold text-ink truncate">
                      {{ getAccountName(payAccountId) }}
                    </span>
                  </span>
                  <span class="flex items-center gap-1.5 shrink-0">
                    <span v-if="payAccountId" class="text-xs font-semibold tabular-nums text-subtle">
                      {{ formatRupiah(getAccountBalance(payAccountId)) }}
                    </span>
                    <ChevronDown class="w-4 h-4 text-subtle" aria-hidden="true" />
                  </span>
                </button>
              </div>

              <div class="space-y-1">
                <label for="rec-pay-amount" class="block text-[11px] font-semibold text-muted">Nominal Diterima</label>
                <CurrencyInput id="rec-pay-amount" v-model="payAmount" required />
              </div>
            </form>

            <AccountPickerSheet
              :open="payPickerOpen"
              title="Masuk ke Akun Mana?"
              :accounts="activeAccounts"
              :account-balances="accountBalances"
              :selected-id="payAccountId"
              @select="selectPayAccount"
              @close="payPickerOpen = false"
            />
          </div>

          <div class="relative z-30 shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-dock backdrop-blur-md border-t border-soft flex items-center justify-end gap-2">
            <button
              type="button"
              :disabled="isPaying"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-muted disabled:opacity-50"
              @click="closePayModal"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-rec-pay-form"
              :disabled="isPaying || !payAccountId"
              class="h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/25 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check class="w-4 h-4" :stroke-width="2.5" aria-hidden="true" />
              <span>{{ isPaying ? 'Menyimpan...' : 'Simpan' }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
