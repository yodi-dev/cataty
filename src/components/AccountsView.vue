<script setup>
import { ref, computed } from 'vue'
import {
  Plus,
  Archive,
  RotateCcw,
  Pencil,
  Scale,
  ChevronRight,
  ChevronLeft,
  SlidersHorizontal,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Trash2,
  X
} from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import FloatingDockPortal from './FloatingDockPortal.vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { sortAccountsByUsage } from '../utils/ledgerEngine.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const HISTORY_PAGE_SIZE = 15

const props = defineProps({
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  transactions: { type: Array, default: () => [] },
  transactionItems: { type: Array, default: () => [] }
})

const emit = defineEmits([
  'create',
  'update',
  'reconcile',
  'reconcile-submit',
  'view-history',
  'edit-tx',
  'delete-tx'
])

// Form tambah akun baru (inline di atas daftar)
const showCreateForm = ref(false)
const createName = ref('')
const createType = ref('bank')
const createOpeningBalance = ref(0)
const createIncludeAvailable = ref(true)
const createErrorMsg = ref('')

// Unified Account Bottom Sheet ('history' | 'reconcile' | 'edit' | 'archive-confirm')
const selectedAccountId = ref(null)
const sheetMode = ref('history')
const visibleHistoryCount = ref(HISTORY_PAGE_SIZE)
const expandedTxId = ref(null)
const confirmDeleteTxId = ref(null)

// State Edit di dalam modal
const editName = ref('')
const editType = ref('bank')
const editIncludeAvailable = ref(true)
const editErrorMsg = ref('')
const isSavingEdit = ref(false)

// State Sesuaikan Saldo (Reconcile) di dalam modal
const reconcileActualBalance = ref(0)
const reconcileNote = ref('')
const reconcileErrorMsg = ref('')
const isSavingReconcile = ref(false)

const accountsMap = computed(() => new Map(props.accounts.map((a) => [a.id, a])))

const itemsByTx = computed(() => {
  const map = new Map()
  for (const item of props.transactionItems) {
    if (!map.has(item.transaction_id)) map.set(item.transaction_id, [])
    map.get(item.transaction_id).push(item)
  }
  return map
})

const isEditableTx = (tx) => tx.type !== 'adjustment' && tx.source_type !== 'debt'

const toggleExpandHistoryTx = (txId) => {
  confirmDeleteTxId.value = null
  expandedTxId.value = expandedTxId.value === txId ? null : txId
}

const confirmDeleteHistoryTx = (txId) => {
  emit('delete-tx', txId)
  confirmDeleteTxId.value = null
  expandedTxId.value = null
}

const selectedActionAcc = computed(() =>
  selectedAccountId.value ? accountsMap.value.get(selectedAccountId.value) || null : null
)

const closeSheet = () => {
  if (isSavingEdit.value || isSavingReconcile.value) return
  selectedAccountId.value = null
  sheetMode.value = 'history'
  expandedTxId.value = null
  confirmDeleteTxId.value = null
}

const backToHistory = () => {
  if (isSavingEdit.value || isSavingReconcile.value) return
  sheetMode.value = 'history'
}

const closeCreateSheet = () => {
  showCreateForm.value = false
}

const handleEscape = () => {
  if (showCreateForm.value) {
    closeCreateSheet()
    return
  }
  if (sheetMode.value !== 'history') {
    backToHistory()
    return
  }
  closeSheet()
}

useModalBehavior(
  () => Boolean(selectedActionAcc.value || showCreateForm.value),
  handleEscape
)

const accountTypeLabels = {
  cash: 'Tunai',
  bank: 'Bank',
  e_wallet: 'E-Wallet',
  savings: 'Tabungan',
  investment: 'Investasi',
  other: 'Lainnya'
}

const activeAccounts = computed(() =>
  sortAccountsByUsage(
    props.accounts.filter((a) => a.is_active),
    props.transactions
  )
)

const totalAvailable = computed(() =>
  activeAccounts.value
    .filter((a) => a.include_in_available_balance)
    .reduce((sum, a) => sum + (props.accountBalances.get(a.id) ?? 0), 0)
)

const totalNonAvailable = computed(() =>
  activeAccounts.value
    .filter((a) => !a.include_in_available_balance)
    .reduce((sum, a) => sum + (props.accountBalances.get(a.id) ?? 0), 0)
)

const totalAllActive = computed(() => totalAvailable.value + totalNonAvailable.value)

const archivedAccounts = computed(() => props.accounts.filter((a) => !a.is_active))

const selectedAccountHistory = computed(() => {
  const acc = selectedActionAcc.value
  if (!acc) return []
  return props.transactions
    .filter(
      (tx) =>
        !tx.deleted_at &&
        (tx.account_id === acc.id || tx.from_account_id === acc.id || tx.to_account_id === acc.id)
    )
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))
})

const visibleAccountHistory = computed(() =>
  selectedAccountHistory.value.slice(0, visibleHistoryCount.value)
)

const remainingHistoryCount = computed(() =>
  Math.max(0, selectedAccountHistory.value.length - visibleAccountHistory.value.length)
)

const loadMoreHistory = () => {
  if (remainingHistoryCount.value <= 0) return
  visibleHistoryCount.value += HISTORY_PAGE_SIZE
}

const handleHistoryScroll = (event) => {
  const el = event?.target
  if (!el || remainingHistoryCount.value <= 0) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) {
    loadMoreHistory()
  }
}

const selectedAccountBalance = computed(() => {
  const acc = selectedActionAcc.value
  return acc ? (props.accountBalances.get(acc.id) ?? 0) : 0
})

const reconcileDelta = computed(() => {
  const actual = Number(reconcileActualBalance.value)
  if (!Number.isFinite(actual)) return 0
  return actual - selectedAccountBalance.value
})

const getTxDisplayMeta = (tx, accId) => {
  if (tx.type === 'transfer') {
    const isOutgoing = tx.from_account_id === accId
    const otherId = isOutgoing ? tx.to_account_id : tx.from_account_id
    const otherName = accountsMap.value.get(otherId)?.name || 'Akun'
    return {
      icon: ArrowLeftRight,
      badgeClass: 'bg-[#E8F3FC] text-[#0E5A9C]',
      amountClass: isOutgoing ? 'text-[#C41E3A]' : 'text-[#0B7A4B]',
      amountText: `${isOutgoing ? '-' : '+'}${formatRupiah(tx.total_amount)}`,
      subText: `${formatTanggalSingkat(tx.transaction_date)} · ${isOutgoing ? `Ke ${otherName}` : `Dari ${otherName}`}`
    }
  }
  if (tx.type === 'income') {
    return {
      icon: ArrowDownLeft,
      badgeClass: 'bg-[#E6F6EE] text-[#0B7A4B]',
      amountClass: 'text-[#0B7A4B]',
      amountText: `+${formatRupiah(tx.total_amount)}`,
      subText: formatTanggalSingkat(tx.transaction_date)
    }
  }
  if (tx.type === 'expense') {
    return {
      icon: ArrowUpRight,
      badgeClass: 'bg-[#FCEBEF] text-[#C41E3A]',
      amountClass: 'text-[#C41E3A]',
      amountText: `-${formatRupiah(tx.total_amount)}`,
      subText: formatTanggalSingkat(tx.transaction_date)
    }
  }
  return {
    icon: SlidersHorizontal,
    badgeClass: 'bg-[#FEF6E4] text-[#945D00]',
    amountClass: tx.total_amount >= 0 ? 'text-[#0B7A4B]' : 'text-[#C41E3A]',
    amountText: formatRupiah(tx.total_amount, { withSign: true }),
    subText: `${formatTanggalSingkat(tx.transaction_date)} · Penyesuaian Saldo`
  }
}

const openCreate = () => {
  createName.value = ''
  createType.value = 'bank'
  createOpeningBalance.value = 0
  createIncludeAvailable.value = true
  createErrorMsg.value = ''
  showCreateForm.value = true
}

const handleCreateSave = () => {
  createErrorMsg.value = ''
  emit('create', {
    payload: {
      name: createName.value,
      type: createType.value,
      opening_balance: createOpeningBalance.value,
      include_in_available_balance: createIncludeAvailable.value
    },
    onDone: () => {
      showCreateForm.value = false
    },
    onError: (err) => {
      createErrorMsg.value = err?.message || 'Gagal menyimpan akun.'
    }
  })
}

const openAccountSheet = (acc) => {
  selectedAccountId.value = acc.id
  sheetMode.value = 'history'
  visibleHistoryCount.value = HISTORY_PAGE_SIZE
  expandedTxId.value = null
  confirmDeleteTxId.value = null
}

const openInlineReconcile = () => {
  reconcileActualBalance.value = selectedAccountBalance.value
  reconcileNote.value = ''
  reconcileErrorMsg.value = ''
  sheetMode.value = 'reconcile'
}

const handleInlineReconcileSubmit = () => {
  const acc = selectedActionAcc.value
  if (!acc || isSavingReconcile.value || reconcileDelta.value === 0) return
  reconcileErrorMsg.value = ''
  isSavingReconcile.value = true
  emit('reconcile-submit', {
    payload: {
      account_id: acc.id,
      actual_balance: Number(reconcileActualBalance.value),
      reason: reconcileNote.value.trim() || 'Cocokkan saldo aktual'
    },
    onDone: () => {
      isSavingReconcile.value = false
      sheetMode.value = 'history'
    },
    onError: (err) => {
      isSavingReconcile.value = false
      reconcileErrorMsg.value = err?.message || 'Gagal menyimpan penyesuaian saldo.'
    }
  })
}

const openInlineEdit = () => {
  const acc = selectedActionAcc.value
  if (!acc) return
  editName.value = acc.name
  editType.value = acc.type
  editIncludeAvailable.value = acc.include_in_available_balance
  editErrorMsg.value = ''
  sheetMode.value = 'edit'
}

const handleInlineEditSave = () => {
  const acc = selectedActionAcc.value
  if (!acc || isSavingEdit.value) return
  editErrorMsg.value = ''
  isSavingEdit.value = true
  emit('update', {
    id: acc.id,
    patch: {
      name: editName.value,
      type: editType.value,
      include_in_available_balance: editIncludeAvailable.value
    },
    onDone: () => {
      isSavingEdit.value = false
      sheetMode.value = 'history'
    },
    onError: (err) => {
      isSavingEdit.value = false
      editErrorMsg.value = err?.message || 'Gagal memperbarui akun.'
    }
  })
}

const requestArchiveAccount = () => {
  const acc = selectedActionAcc.value
  if (!acc) return
  if (selectedAccountBalance.value !== 0) {
    sheetMode.value = 'archive-confirm'
    return
  }
  emit('update', { id: acc.id, patch: { is_active: false } })
  closeSheet()
}

const confirmArchive = () => {
  const acc = selectedActionAcc.value
  if (!acc) return
  emit('update', { id: acc.id, patch: { is_active: false } })
  closeSheet()
}

const sheetHeaderTitle = computed(() => {
  if (sheetMode.value === 'reconcile') return 'Sesuaikan Saldo'
  if (sheetMode.value === 'edit') return 'Edit Akun'
  if (sheetMode.value === 'archive-confirm') return 'Arsipkan Akun?'
  return selectedActionAcc.value?.name || 'Akun'
})
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Akun &amp; Dompet</h2>
      <p class="text-xs text-[#4B647D]">Tap akun untuk riwayat, sesuaikan saldo, atau edit</p>
    </div>

    <!-- Ringkasan Total Saldo -->
    <div class="card-elevated rounded-2xl p-3.5 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-[#4B647D]">Total Saldo Aktif</span>
        <span class="text-base font-bold tabular-nums text-[#0B2545]">
          {{ formatRupiah(totalAllActive) }}
        </span>
      </div>
      <div class="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-[#E6F0F8]">
        <div class="min-w-0">
          <p class="text-[11px] font-medium text-[#4B647D]">Total Saldo Tersedia</p>
          <p class="text-xs sm:text-sm font-bold tabular-nums text-[#0B7A4B] mt-0.5 break-words">
            {{ formatRupiah(totalAvailable) }}
          </p>
        </div>
        <div class="min-w-0 text-right">
          <p class="text-[11px] font-medium text-[#4B647D]">Total Non-Tersedia</p>
          <p class="text-xs sm:text-sm font-bold tabular-nums text-[#4B647D] mt-0.5 break-words">
            {{ formatRupiah(totalNonAvailable) }}
          </p>
        </div>
      </div>
    </div>

    <!-- Active Accounts (Compact 1-Row List, sorted by Tersedia -> Paling Sering Dipakai) -->
    <div
      v-if="activeAccounts.length === 0"
      class="card-elevated rounded-2xl p-6 text-center text-xs text-[#4B647D]"
    >
      Belum ada akun aktif.
    </div>

    <div
      v-else
      class="card-elevated rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden"
    >
      <article v-for="acc in activeAccounts" :key="acc.id">
        <button
          type="button"
          class="w-full min-h-14 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F2F7FB] transition-colors"
          :aria-label="`Aksi akun ${acc.name}`"
          @click="openAccountSheet(acc)"
        >
          <div class="min-w-0 flex items-center gap-2.5">
            <span
              class="w-2.5 h-2.5 rounded-full shrink-0"
              :class="acc.include_in_available_balance ? 'bg-[#0B7A4B]' : 'bg-[#94A3B8]'"
              :title="acc.include_in_available_balance ? 'Saldo Tersedia' : 'Non-Tersedia'"
              aria-hidden="true"
            />
            <div class="min-w-0">
              <h3 class="text-sm font-semibold text-[#0B2545] truncate">{{ acc.name }}</h3>
              <p class="text-[11px] text-[#4B647D] truncate">
                {{ accountTypeLabels[acc.type] || acc.type }}
                <template v-if="!acc.include_in_available_balance"> &middot; Non-Tersedia</template>
              </p>
            </div>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-sm font-bold tabular-nums text-[#0B2545]">
              {{ formatRupiah(accountBalances.get(acc.id) ?? 0) }}
            </span>
            <ChevronRight class="w-4 h-4 text-[#748DA6]" aria-hidden="true" />
          </div>
        </button>
      </article>
    </div>

    <!-- Archived Accounts -->
    <div v-if="archivedAccounts.length > 0" class="space-y-2 pt-2">
      <h3 class="text-xs font-semibold text-[#4B647D] uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-[#F2F7FB] border border-[#D5E2EE] rounded-2xl divide-y divide-[#D5E2EE]">
        <div
          v-for="acc in archivedAccounts"
          :key="acc.id"
          class="px-4 py-3 flex items-center justify-between gap-2"
        >
          <div class="min-w-0">
            <p class="text-xs font-semibold text-[#0B2545] truncate">{{ acc.name }}</p>
            <p class="text-xs tabular-nums text-[#4B647D]">
              {{ formatRupiah(accountBalances.get(acc.id) ?? 0) }}
            </p>
          </div>
          <button
            type="button"
            class="min-h-11 px-3 rounded-xl bg-white border border-[#D5E2EE] text-xs font-semibold text-[#0A4D7A] flex items-center gap-1 shrink-0"
            :aria-label="`Aktifkan kembali akun ${acc.name}`"
            @click="emit('update', { id: acc.id, patch: { is_active: true } })"
          >
            <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Aktifkan</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Floating FAB (+) kanan bawah (sejajar & konsisten dengan tab Transaksi) -->
    <FloatingDockPortal>
      <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
        <div class="max-w-3xl mx-auto px-4 flex justify-end">
          <button
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
            aria-label="Tambah akun baru"
            @click="openCreate"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </FloatingDockPortal>

    <!-- Bottom Sheet Tambah Akun Baru -->
    <Transition name="sheet-modal">
      <div
        v-if="showCreateForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Tambah akun baru"
        @click.self="closeCreateSheet"
      >
        <div class="modal-panel w-full sm:max-w-md max-h-[85dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545]">Akun Baru</h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8]"
              aria-label="Tutup form akun baru"
              @click="closeCreateSheet"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form
            class="flex-1 min-h-0 overflow-y-auto p-4 safe-bottom-sheet space-y-3.5"
            @submit.prevent="handleCreateSave"
          >
            <div v-if="createErrorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
              {{ createErrorMsg }}
            </div>

            <div class="space-y-1">
              <label for="acc-name" class="text-xs font-semibold text-[#4B647D]">Nama Akun</label>
              <input
                id="acc-name"
                v-model="createName"
                type="text"
                required
                placeholder="Contoh: BCA, GoPay, Dana Darurat"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              />
            </div>

            <div class="space-y-1">
              <label for="acc-type" class="text-xs font-semibold text-[#4B647D]">Jenis Akun</label>
              <select
                id="acc-type"
                v-model="createType"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              >
                <option v-for="(label, key) in accountTypeLabels" :key="key" :value="key">
                  {{ label }}
                </option>
              </select>
            </div>

            <div class="space-y-1">
              <label for="acc-opening" class="text-xs font-semibold text-[#4B647D]">Saldo Awal</label>
              <CurrencyInput id="acc-opening" v-model="createOpeningBalance" />
            </div>

            <label class="flex items-center gap-2.5 text-xs text-[#0B2545] cursor-pointer pt-1">
              <input v-model="createIncludeAvailable" type="checkbox" class="w-4 h-4 accent-[#0A4D7A]" />
              <span>Masukkan ke hitungan <strong>Saldo Tersedia</strong> (uang siap pakai)</span>
            </label>

            <div class="flex justify-end gap-2 pt-2">
              <button
                type="button"
                class="min-h-11 px-4 rounded-xl bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
                @click="closeCreateSheet"
              >
                Batal
              </button>
              <button
                type="submit"
                class="min-h-11 px-5 rounded-xl bg-[#0A4D7A] text-white text-xs font-semibold hover:bg-[#083D61]"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>

    <!-- Unified Account Bottom Sheet (Semua aktivitas akun ada di satu modal yang sama) -->
    <Transition name="sheet-modal">
      <div
        v-if="selectedActionAcc"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        :aria-label="`Aksi akun ${selectedActionAcc.name}`"
        @click.self="closeSheet"
      >
        <div
          class="modal-panel w-full sm:max-w-md h-[64dvh] max-h-[68dvh] sm:h-[72dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
        >
          <!-- Zona 1: Header / Info (fixed atas, dengan tombol ← Kembali pada sub-mode) -->
          <div class="shrink-0 px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <div class="flex items-center gap-2 min-w-0 flex-1">
              <button
                v-if="sheetMode !== 'history'"
                type="button"
                class="min-h-10 min-w-10 -ml-1.5 rounded-xl flex items-center justify-center text-[#0A4D7A] hover:bg-[#E6F0F8] shrink-0"
                aria-label="Kembali ke riwayat akun"
                @click="backToHistory"
              >
                <ChevronLeft class="w-5 h-5" aria-hidden="true" />
              </button>

              <div class="min-w-0 flex-1">
                <p class="text-[11px] font-medium text-[#4B647D] truncate">
                  <template v-if="sheetMode === 'history'">
                    {{ accountTypeLabels[selectedActionAcc.type] || selectedActionAcc.type }}
                    &middot;
                    {{ selectedActionAcc.include_in_available_balance ? 'Saldo Tersedia' : 'Non-Tersedia' }}
                  </template>
                  <template v-else>
                    {{ selectedActionAcc.name }}
                  </template>
                </p>
                <div class="flex items-baseline justify-between gap-2 mt-0.5">
                  <h3 class="text-base font-bold text-[#0B2545] truncate">
                    {{ sheetHeaderTitle }}
                  </h3>
                  <span
                    v-if="sheetMode === 'history'"
                    class="text-base font-bold tabular-nums text-[#0A4D7A] shrink-0"
                  >
                    {{ formatRupiah(selectedAccountBalance) }}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              :disabled="isSavingEdit || isSavingReconcile"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8] shrink-0 disabled:opacity-50"
              aria-label="Tutup aksi akun"
              @click="closeSheet"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <!-- MODE: HISTORY (default) -->
          <template v-if="sheetMode === 'history'">
            <!-- Zona 2: 3 Tombol Sejajar -->
            <div class="shrink-0 px-4 py-2.5 grid grid-cols-3 gap-2 border-b border-[#E6F0F8] bg-white">
              <button
                type="button"
                class="min-h-10 px-2 rounded-xl bg-[#E8F3FC] hover:bg-[#D5E2EE] text-[#0A4D7A] text-xs font-semibold flex items-center justify-center gap-1.5"
                @click="openInlineReconcile"
              >
                <Scale class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span class="truncate">Sesuaikan</span>
              </button>
              <button
                type="button"
                class="min-h-10 px-2 rounded-xl bg-[#F2F7FB] hover:bg-[#E6F0F8] text-[#0B2545] text-xs font-semibold flex items-center justify-center gap-1.5"
                @click="openInlineEdit"
              >
                <Pencil class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span class="truncate">Edit</span>
              </button>
              <button
                type="button"
                class="min-h-10 px-2 rounded-xl bg-[#FEF6E4] hover:bg-[#FDEBC0] text-[#945D00] text-xs font-semibold flex items-center justify-center gap-1.5"
                @click="requestArchiveAccount"
              >
                <Archive class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span class="truncate">Arsipkan</span>
              </button>
            </div>

            <!-- Header Riwayat -->
            <div class="shrink-0 px-4 py-2 bg-white border-b border-[#F2F7FB]">
              <p class="text-[11px] font-bold text-[#4B647D] uppercase tracking-wide">
                Riwayat Transaksi ({{ selectedAccountHistory.length }})
              </p>
            </div>

            <!-- Zona 3: Riwayat Scrollable & Lazy Load -->
            <div
              class="flex-1 min-h-0 overflow-y-auto safe-bottom-sheet"
              @scroll="handleHistoryScroll"
            >
              <div
                v-if="selectedAccountHistory.length === 0"
                class="py-10 px-4 text-center text-xs text-[#56708A]"
              >
                Belum ada transaksi pada akun ini.
              </div>

              <div v-else class="divide-y divide-[#E6F0F8]">
                <div v-for="tx in visibleAccountHistory" :key="tx.id">
                  <button
                    type="button"
                    class="w-full px-4 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-[#F2F7FB] transition-colors"
                    :aria-expanded="expandedTxId === tx.id"
                    :aria-label="`Rincian transaksi ${tx.title}`"
                    @click="toggleExpandHistoryTx(tx.id)"
                  >
                    <div class="flex items-center gap-2.5 min-w-0 flex-1">
                      <div
                        class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        :class="getTxDisplayMeta(tx, selectedActionAcc.id).badgeClass"
                        aria-hidden="true"
                      >
                        <component :is="getTxDisplayMeta(tx, selectedActionAcc.id).icon" class="w-4 h-4" />
                      </div>
                      <div class="min-w-0">
                        <p class="text-xs font-semibold text-[#0B2545] truncate">{{ tx.title }}</p>
                        <p class="text-[11px] text-[#56708A] truncate">
                          {{ getTxDisplayMeta(tx, selectedActionAcc.id).subText }}
                        </p>
                      </div>
                    </div>
                    <span
                      class="text-xs font-bold tabular-nums shrink-0 whitespace-nowrap"
                      :class="getTxDisplayMeta(tx, selectedActionAcc.id).amountClass"
                    >
                      {{ getTxDisplayMeta(tx, selectedActionAcc.id).amountText }}
                    </span>
                  </button>

                  <Transition name="collapse-fade">
                    <div
                      v-if="expandedTxId === tx.id"
                      class="px-4 pb-3 pt-0.5"
                    >
                      <div class="p-2.5 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] space-y-2 text-xs">
                        <p v-if="tx.note" class="text-[11px] text-[#4B647D] italic">
                          Catatan: {{ tx.note }}
                        </p>
                        <p v-if="!isEditableTx(tx)" class="text-[11px] text-[#56708A]">
                          Transaksi sistem ({{ tx.type === 'adjustment' ? 'penyesuaian saldo' : 'terkait utang' }}) dikelola dari sumbernya.
                        </p>
                        <div v-else-if="confirmDeleteTxId === tx.id" class="flex items-center justify-between gap-2">
                          <span class="text-[11px] font-semibold text-[#C41E3A]">Hapus transaksi ini?</span>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              class="min-h-8 px-2.5 rounded-lg bg-white border border-[#D5E2EE] text-[11px] font-semibold text-[#4B647D]"
                              @click="confirmDeleteTxId = null"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              class="min-h-8 px-2.5 rounded-lg bg-[#C41E3A] text-white text-[11px] font-semibold"
                              @click="confirmDeleteHistoryTx(tx.id)"
                            >
                              Ya, Hapus
                            </button>
                          </div>
                        </div>
                        <div v-else class="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            class="min-h-8 px-3 rounded-lg bg-white border border-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A] hover:bg-[#E8F3FC] inline-flex items-center gap-1"
                            :aria-label="`Edit transaksi ${tx.title}`"
                            @click="emit('edit-tx', { transaction: tx, items: itemsByTx.get(tx.id) || [] })"
                          >
                            <Pencil class="w-3 h-3" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            class="min-h-8 px-3 rounded-lg bg-white border border-[#D5E2EE] text-[11px] font-semibold text-[#C41E3A] hover:bg-[#FCEBEF] inline-flex items-center gap-1"
                            :aria-label="`Hapus transaksi ${tx.title}`"
                            @click="confirmDeleteTxId = tx.id"
                          >
                            <Trash2 class="w-3 h-3" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </Transition>
                </div>

                <div v-if="remainingHistoryCount > 0" class="p-3 text-center">
                  <button
                    type="button"
                    class="min-h-9 px-4 rounded-full bg-[#E8F3FC] hover:bg-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A]"
                    @click="loadMoreHistory"
                  >
                    Muat lebih banyak ({{ remainingHistoryCount }} tersisa)
                  </button>
                </div>
              </div>
            </div>
          </template>

          <!-- MODE: RECONCILE / SESUAIKAN SALDO (inline di dalam modal) -->
          <form
            v-else-if="sheetMode === 'reconcile'"
            class="flex-1 min-h-0 overflow-y-auto p-4 safe-bottom-sheet space-y-3.5"
            @submit.prevent="handleInlineReconcileSubmit"
          >
            <div v-if="reconcileErrorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
              {{ reconcileErrorMsg }}
            </div>

            <div class="p-3 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] flex items-center justify-between gap-2">
              <span class="text-xs text-[#4B647D]">Saldo Sistem Saat Ini</span>
              <span class="text-sm font-bold tabular-nums text-[#0B2545]">
                {{ formatRupiah(selectedAccountBalance, { noCompact: true }) }}
              </span>
            </div>

            <div class="space-y-1">
              <label for="inline-reconcile-actual" class="block text-xs font-semibold text-[#4B647D]">
                Saldo Asli Saat Ini
              </label>
              <CurrencyInput
                id="inline-reconcile-actual"
                v-model="reconcileActualBalance"
                allow-zero
                allow-negative
              />
            </div>

            <div
              class="p-3 rounded-xl text-xs flex items-center justify-between gap-2"
              :class="
                reconcileDelta === 0
                  ? 'bg-[#E6F6EE] text-[#0B7A4B]'
                  : reconcileDelta > 0
                    ? 'bg-[#E8F3FC] text-[#0E5A9C]'
                    : 'bg-[#FCEBEF] text-[#C41E3A]'
              "
            >
              <span class="font-medium">Selisih Penyesuaian</span>
              <span class="font-bold tabular-nums">
                {{ reconcileDelta === 0 ? 'Sudah sesuai' : formatRupiah(reconcileDelta, { withSign: true, noCompact: true }) }}
              </span>
            </div>

            <div class="space-y-1">
              <label for="inline-reconcile-note" class="block text-xs font-semibold text-[#4B647D]">
                Catatan (Opsional)
              </label>
              <input
                id="inline-reconcile-note"
                v-model="reconcileNote"
                type="text"
                placeholder="Contoh: Selisih biaya admin bank"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              />
            </div>

            <div class="flex justify-end gap-2 pt-1">
              <button
                type="button"
                class="min-h-11 px-4 rounded-xl bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
                @click="backToHistory"
              >
                Kembali
              </button>
              <button
                type="submit"
                :disabled="isSavingReconcile || reconcileDelta === 0"
                class="min-h-11 px-4 rounded-xl bg-[#0A4D7A] text-white text-xs font-semibold hover:bg-[#083D61] disabled:opacity-50"
              >
                {{ isSavingReconcile ? 'Menyimpan...' : 'Simpan Penyesuaian' }}
              </button>
            </div>
          </form>

          <!-- MODE: EDIT AKUN (inline di dalam modal) -->
          <form
            v-else-if="sheetMode === 'edit'"
            class="flex-1 min-h-0 overflow-y-auto p-4 safe-bottom-sheet space-y-3.5"
            @submit.prevent="handleInlineEditSave"
          >
            <div v-if="editErrorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
              {{ editErrorMsg }}
            </div>

            <div class="space-y-1">
              <label for="inline-acc-name" class="text-xs font-semibold text-[#4B647D]">Nama Akun</label>
              <input
                id="inline-acc-name"
                v-model="editName"
                type="text"
                required
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              />
            </div>

            <div class="space-y-1">
              <label for="inline-acc-type" class="text-xs font-semibold text-[#4B647D]">Jenis Akun</label>
              <select
                id="inline-acc-type"
                v-model="editType"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              >
                <option v-for="(label, key) in accountTypeLabels" :key="key" :value="key">
                  {{ label }}
                </option>
              </select>
            </div>

            <label class="flex items-center gap-2.5 text-xs text-[#0B2545] cursor-pointer pt-1">
              <input v-model="editIncludeAvailable" type="checkbox" class="w-4 h-4 accent-[#0A4D7A]" />
              <span>Masukkan ke hitungan <strong>Saldo Tersedia</strong> (uang siap pakai)</span>
            </label>

            <div class="flex justify-end gap-2 pt-2">
              <button
                type="button"
                class="min-h-11 px-4 rounded-xl bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
                @click="backToHistory"
              >
                Kembali
              </button>
              <button
                type="submit"
                :disabled="isSavingEdit"
                class="min-h-11 px-4 rounded-xl bg-[#0A4D7A] text-white text-xs font-semibold hover:bg-[#083D61] disabled:opacity-60"
              >
                {{ isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan' }}
              </button>
            </div>
          </form>

          <!-- MODE: KONFIRMASI ARSIP (inline di dalam modal) -->
          <div
            v-else-if="sheetMode === 'archive-confirm'"
            class="flex-1 min-h-0 overflow-y-auto p-5 safe-bottom-sheet flex flex-col justify-between gap-4"
          >
            <p class="text-xs text-[#4B647D] leading-relaxed">
              Akun <strong>{{ selectedActionAcc.name }}</strong> masih memiliki saldo
              <strong class="tabular-nums">{{ formatRupiah(selectedAccountBalance) }}</strong>.
              Jika diarsipkan, saldonya tidak akan dihitung pada <strong>Saldo Tersedia</strong>,
              <strong>Total Aset</strong>, dan <strong>Net Worth</strong>.
            </p>
            <div class="flex justify-end gap-2">
              <button
                type="button"
                class="min-h-11 px-4 rounded-xl bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
                @click="backToHistory"
              >
                Batal
              </button>
              <button
                type="button"
                class="min-h-11 px-4 rounded-xl bg-[#945D00] text-white text-xs font-semibold"
                @click="confirmArchive"
              >
                Tetap Arsipkan
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
