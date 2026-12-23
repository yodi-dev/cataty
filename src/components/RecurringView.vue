<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import {
  Plus,
  Repeat,
  Check,
  Pause,
  Play,
  Pencil,
  Trash2,
  Wallet,
  ChevronDown,
  ArrowLeftRight,
  X
} from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import AccountPickerSheet from './AccountPickerSheet.vue'
import FloatingDockPortal from './FloatingDockPortal.vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { sortAccountsByUsage } from '../utils/ledgerEngine.js'
import { useClock } from '../composables/useClock.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  recurringList: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  categories: { type: Array, default: () => [] },
  transactions: { type: Array, default: () => [] },
  confirmingIds: { type: Object, default: () => new Set() }
})

const emit = defineEmits(['create', 'update', 'delete', 'confirm', 'toggle'])

const { todayDate } = useClock()
const showForm = ref(false)
const editingRec = ref(null)
const confirmDeleteRec = ref(null)
const pickerTarget = ref(null) // null | 'single' | 'from' | 'to'

const closeFormModal = () => {
  if (pickerTarget.value) {
    pickerTarget.value = null
    return
  }
  showForm.value = false
  editingRec.value = null
  errorMsg.value = ''
}

useModalBehavior(
  () => Boolean(confirmDeleteRec.value || showForm.value),
  () => {
    if (showForm.value) {
      closeFormModal()
      return
    }
    confirmDeleteRec.value = null
  }
)

const title = ref('')
const txType = ref('expense')
const amount = ref(0)
const accountId = ref('')
const fromAccountId = ref('')
const toAccountId = ref('')
const categoryId = ref('')
const frequency = ref('monthly')
const nextDueDate = ref(todayDate.value)
const errorMsg = ref('')

const typeTabs = [
  { id: 'expense', label: 'Keluar', activeClass: 'bg-[#C41E3A] text-white shadow-xs' },
  { id: 'income', label: 'Masuk', activeClass: 'bg-[#0B7A4B] text-white shadow-xs' },
  { id: 'transfer', label: 'Transfer', activeClass: 'bg-[#0A4D7A] text-white shadow-xs' }
]

const frequencyLabels = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan'
}

const typeLabels = {
  expense: 'Pengeluaran',
  income: 'Pemasukan',
  transfer: 'Transfer'
}

const isInsufficientBalance = (rec) => {
  if (!rec?.is_active || (rec.type !== 'expense' && rec.type !== 'transfer')) return false
  const sourceId = rec.type === 'transfer' ? rec.from_account_id : rec.account_id
  if (!sourceId) return true
  return (props.accountBalances?.get?.(sourceId) ?? 0) < rec.amount
}

const activeAccounts = computed(() =>
  sortAccountsByUsage(
    props.accounts.filter((a) => a.is_active),
    props.transactions
  )
)
const accountsById = computed(() => new Map(props.accounts.map((a) => [a.id, a])))

const selectableAccounts = computed(() => {
  const editing = editingRec.value
  const refIds = new Set(
    editing ? [editing.account_id, editing.from_account_id, editing.to_account_id].filter(Boolean) : []
  )
  const pool = props.accounts.filter((a) => a.is_active || refIds.has(a.id))
  return sortAccountsByUsage(pool, props.transactions)
})

const getAccountBalance = (id) => {
  if (!props.accountBalances || typeof props.accountBalances.get !== 'function') return 0
  return props.accountBalances.get(id) ?? 0
}

const getAccountLabel = (id) => {
  const acc = accountsById.value.get(id)
  if (!acc) return 'Pilih akun'
  return `${acc.name}${acc.is_active ? '' : ' (Diarsipkan)'}`
}

const isSameTransferAccount = computed(
  () => txType.value === 'transfer' && fromAccountId.value && toAccountId.value && fromAccountId.value === toAccountId.value
)

const isMissingAccount = computed(() =>
  txType.value === 'transfer' ? !fromAccountId.value || !toAccountId.value : !accountId.value
)

const pickerTitle = computed(() => {
  if (pickerTarget.value === 'from') return 'Dari Akun Mana?'
  if (pickerTarget.value === 'to') return 'Ke Akun Mana?'
  return txType.value === 'income' ? 'Masuk ke Akun Mana?' : 'Dari Akun Mana?'
})

const pickerStepLabel = computed(() => {
  if (txType.value !== 'transfer') return ''
  if (pickerTarget.value === 'from') return '1/2'
  if (pickerTarget.value === 'to') return '2/2'
  return ''
})

const pickerSelectedId = computed(() => {
  if (pickerTarget.value === 'from') return fromAccountId.value
  if (pickerTarget.value === 'to') return toAccountId.value
  return accountId.value
})

const focusById = (id) => {
  nextTick(() => {
    const el = document.getElementById(id)
    if (el && typeof el.focus === 'function') el.focus()
  })
}

const handlePickAccount = (id) => {
  if (pickerTarget.value === 'from') {
    fromAccountId.value = id
    pickerTarget.value = 'to'
    return
  }
  if (pickerTarget.value === 'to') {
    toAccountId.value = id
    pickerTarget.value = null
    focusById('rec-amount')
    return
  }
  accountId.value = id
  pickerTarget.value = null
  focusById('rec-amount')
}

const swapTransferAccounts = () => {
  const tmp = fromAccountId.value
  fromAccountId.value = toAccountId.value
  toAccountId.value = tmp
}

const formatAccountSummary = (rec) => {
  if (rec.type === 'transfer') {
    const fromName = accountsById.value.get(rec.from_account_id)?.name || 'Akun hilang'
    const toName = accountsById.value.get(rec.to_account_id)?.name || 'Akun hilang'
    return `${fromName} → ${toName}`
  }
  return accountsById.value.get(rec.account_id)?.name || 'Akun hilang'
}

const categoriesById = computed(() => new Map(props.categories.map((c) => [c.id, c])))

const selectableCategories = computed(() => {
  if (txType.value === 'transfer') return []
  const editingCategoryId =
    editingRec.value?.type === txType.value ? editingRec.value?.category_id : null
  const pool = props.categories.filter(
    (c) => c.type === txType.value && (c.is_active || c.id === editingCategoryId)
  )

  const parents = pool.filter((c) => !c.parent_id)
  const childrenByParent = new Map()
  for (const cat of pool) {
    if (!cat.parent_id) continue
    if (!childrenByParent.has(cat.parent_id)) childrenByParent.set(cat.parent_id, [])
    childrenByParent.get(cat.parent_id).push(cat)
  }

  const ordered = []
  const placedIds = new Set()
  const formatCategory = (cat) => ({
    ...cat,
    displayName: `${cat.parent_id ? '↳ ' : ''}${cat.name}${cat.is_active ? '' : ' (Diarsipkan)'}`
  })

  for (const parent of parents) {
    ordered.push(formatCategory(parent))
    placedIds.add(parent.id)
    for (const child of childrenByParent.get(parent.id) || []) {
      ordered.push(formatCategory(child))
      placedIds.add(child.id)
    }
  }
  for (const cat of pool) {
    if (!placedIds.has(cat.id)) ordered.push(formatCategory(cat))
  }
  return ordered
})

const syncCategoryForCurrentType = () => {
  if (txType.value === 'transfer') return
  const valid = selectableCategories.value.some((c) => c.id === categoryId.value)
  if (!valid) {
    categoryId.value = selectableCategories.value[0]?.id || ''
  }
}

watch([txType, selectableCategories], () => {
  syncCategoryForCurrentType()
}, { immediate: true })

// Sama seperti TransactionFormModal: pindah Keluar/Masuk <-> Transfer kosongkan & buka picker akun
watch(txType, (next, prev) => {
  if (!showForm.value || editingRec.value) return
  if (next === 'transfer' && prev !== 'transfer') {
    if (selectableAccounts.value.length > 1) {
      fromAccountId.value = ''
      toAccountId.value = ''
      pickerTarget.value = 'from'
    }
  } else if (next !== 'transfer' && prev === 'transfer') {
    if (selectableAccounts.value.length > 1) {
      accountId.value = ''
      pickerTarget.value = 'single'
    }
  }
})

const openCreate = () => {
  editingRec.value = null
  title.value = ''
  txType.value = 'expense'
  amount.value = 0
  const hasMultipleAccounts = activeAccounts.value.length > 1
  accountId.value = hasMultipleAccounts ? '' : activeAccounts.value[0]?.id || ''
  fromAccountId.value = hasMultipleAccounts ? '' : activeAccounts.value[0]?.id || ''
  toAccountId.value = ''
  categoryId.value = ''
  syncCategoryForCurrentType()
  frequency.value = 'monthly'
  nextDueDate.value = todayDate.value
  errorMsg.value = ''
  showForm.value = true
  // Otomatis buka AccountPickerSheet jika ada > 1 akun (sama persis dengan TransactionFormModal)
  if (hasMultipleAccounts) {
    pickerTarget.value = 'single'
  } else {
    pickerTarget.value = null
    focusById('rec-amount')
  }
}

const openEdit = (rec) => {
  editingRec.value = rec
  title.value = rec.title
  txType.value = rec.type
  amount.value = rec.amount
  accountId.value = rec.account_id || activeAccounts.value[0]?.id || ''
  fromAccountId.value = rec.from_account_id || activeAccounts.value[0]?.id || ''
  toAccountId.value = rec.to_account_id || activeAccounts.value[1]?.id || activeAccounts.value[0]?.id || ''
  categoryId.value = rec.category_id || ''
  if (rec.type !== 'transfer') {
    syncCategoryForCurrentType()
  }
  frequency.value = rec.frequency || 'monthly'
  nextDueDate.value = rec.next_due_date || todayDate.value
  errorMsg.value = ''
  pickerTarget.value = null
  showForm.value = true
}

const handleSave = () => {
  if (isSameTransferAccount.value || isMissingAccount.value) return
  errorMsg.value = ''
  if (txType.value !== 'transfer') {
    syncCategoryForCurrentType()
  }
  const payload = {
    title: title.value,
    type: txType.value,
    amount: amount.value,
    account_id: txType.value === 'transfer' ? null : accountId.value,
    from_account_id: txType.value === 'transfer' ? fromAccountId.value : null,
    to_account_id: txType.value === 'transfer' ? toAccountId.value : null,
    category_id: txType.value === 'transfer' ? null : categoryId.value,
    frequency: frequency.value,
    next_due_date: nextDueDate.value
  }
  const onDone = () => {
    pickerTarget.value = null
    showForm.value = false
    editingRec.value = null
  }
  const onError = (err) => {
    errorMsg.value = err?.message || 'Gagal menyimpan jadwal berulang.'
  }

  if (editingRec.value) {
    emit('update', { id: editingRec.value.id, payload, onDone, onError })
  } else {
    emit('create', { payload, onDone, onError })
  }
}

const handleConfirmDelete = () => {
  if (!confirmDeleteRec.value) return
  emit('delete', confirmDeleteRec.value.id)
  confirmDeleteRec.value = null
}
</script>

<template>
  <div class="space-y-4">
    <!-- Header Info Murni (tanpa tombol tambah di atas) -->
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Transaksi Berulang</h2>
      <p class="text-xs text-[#4B647D]">Konfirmasi 1-tap saat jatuh tempo</p>
    </div>

    <div
      v-if="recurringList.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-[#4B647D]"
    >
      Belum ada jadwal transaksi berulang. Tekan tombol + di kanan bawah untuk menambahkan.
    </div>

    <div v-else class="space-y-2.5">
      <article
        v-for="rec in recurringList"
        :key="rec.id"
        class="card-elevated rounded-2xl p-4 space-y-2.5"
      >
        <div class="space-y-1.5">
          <div class="flex items-start gap-2">
            <Repeat class="w-4 h-4 text-[#0A4D7A] shrink-0 mt-0.5" aria-hidden="true" />
            <h3 class="text-sm font-bold text-[#0B2545] leading-snug break-words">
              {{ rec.title }}
            </h3>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8F3FC] text-[#0A4D7A]">
              {{ frequencyLabels[rec.frequency] || rec.frequency }}
            </span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F2F7FB] text-[#4B647D]">
              {{ typeLabels[rec.type] || rec.type }}
              <template v-if="rec.type !== 'transfer' && categoriesById.get(rec.category_id)?.name">
                &bull; {{ categoriesById.get(rec.category_id).name }}
              </template>
            </span>
            <span
              v-if="rec.is_active && rec.next_due_date <= todayDate"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF6E4] text-[#945D00]"
            >
              Jatuh Tempo
            </span>
            <span
              v-if="isInsufficientBalance(rec)"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FCEBEF] text-[#C41E3A]"
            >
              Saldo kurang
            </span>
            <span
              v-if="!rec.is_active"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F0F8] text-[#56708A]"
            >
              Dijeda
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6F0F8]">
          <div class="min-w-0">
            <p class="text-base font-bold tabular-nums text-[#0B2545]">
              {{ formatRupiah(rec.amount) }}
            </p>
            <p class="text-[11px] text-[#4B647D] break-words">
              {{ formatAccountSummary(rec) }} &bull; Berikutnya: {{ formatTanggalSingkat(rec.next_due_date) }}
            </p>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <button
              v-if="rec.is_active"
              type="button"
              :disabled="confirmingIds?.has?.(rec.id)"
              class="min-h-10 px-3 rounded-xl bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-60"
              @click="emit('confirm', rec.id)"
            >
              <Check class="w-3.5 h-3.5" aria-hidden="true" />
              <span>{{ confirmingIds?.has?.(rec.id) ? 'Mencatat...' : 'Catat' }}</span>
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-[#4B647D] hover:bg-[#E8F3FC] hover:text-[#0A4D7A] flex items-center justify-center"
              :aria-label="`Edit jadwal ${rec.title}`"
              @click="openEdit(rec)"
            >
              <Pencil class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl bg-[#F2F7FB] text-[#4B647D] hover:bg-[#E6F0F8] flex items-center justify-center"
              :aria-label="rec.is_active ? 'Jeda jadwal' : 'Aktifkan jadwal'"
              @click="emit('toggle', { id: rec.id, isActive: !rec.is_active })"
            >
              <Pause v-if="rec.is_active" class="w-4 h-4" aria-hidden="true" />
              <Play v-else class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-[#56708A] hover:bg-[#FCEBEF] hover:text-[#C41E3A] flex items-center justify-center"
              :aria-label="`Hapus jadwal ${rec.title}`"
              @click="confirmDeleteRec = rec"
            >
              <Trash2 class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Floating FAB (+) kanan bawah -->
    <FloatingDockPortal>
      <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
        <div class="max-w-3xl mx-auto px-4 flex justify-end">
          <button
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
            aria-label="Tambah jadwal berulang"
            @click="openCreate"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </FloatingDockPortal>

    <!-- Bottom Sheet Tambah / Edit Jadwal Berulang (seragam dengan TransactionFormModal) -->
    <Transition name="sheet-modal">
      <div
        v-if="showForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        :aria-label="editingRec ? 'Edit Jadwal Berulang' : 'Jadwal Berulang Baru'"
        @click.self="closeFormModal"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545]">
              {{ editingRec ? 'Edit Jadwal Berulang' : 'Jadwal Berulang Baru' }}
            </h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8]"
              aria-label="Tutup form jadwal berulang"
              @click="closeFormModal"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            <form
              id="cataty-recurring-form"
              class="flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-3.5"
              @submit.prevent="handleSave"
            >
              <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
                {{ errorMsg }}
              </div>

              <!-- 1. Akun (Speed-first, sama dengan TransactionFormModal) -->
              <template v-if="txType === 'transfer'">
                <div class="space-y-1.5">
                  <span class="block text-[11px] font-semibold text-[#4B647D]">Rute Akun</span>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      class="flex-1 min-w-0 min-h-12 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] text-left transition-colors"
                      aria-label="Pilih akun asal transfer berulang"
                      @click="pickerTarget = 'from'"
                    >
                      <p class="text-[10px] font-medium text-[#56708A]">Dari</p>
                      <p class="text-xs font-bold text-[#0B2545] truncate">
                        {{ getAccountLabel(fromAccountId) }}
                      </p>
                    </button>

                    <button
                      type="button"
                      class="shrink-0 w-10 h-10 rounded-full bg-[#E8F3FC] text-[#0A4D7A] hover:bg-[#D5E2EE] flex items-center justify-center"
                      aria-label="Tukar akun asal dan tujuan"
                      @click="swapTransferAccounts"
                    >
                      <ArrowLeftRight class="w-4 h-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      class="flex-1 min-w-0 min-h-12 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] text-left transition-colors"
                      aria-label="Pilih akun tujuan transfer berulang"
                      @click="pickerTarget = 'to'"
                    >
                      <p class="text-[10px] font-medium text-[#56708A]">Ke</p>
                      <p class="text-xs font-bold text-[#0B2545] truncate">
                        {{ getAccountLabel(toAccountId) }}
                      </p>
                    </button>
                  </div>
                  <p v-if="isSameTransferAccount" role="alert" class="text-[11px] font-semibold text-[#C41E3A]">
                    Akun asal dan tujuan tidak boleh sama.
                  </p>
                </div>
              </template>

              <div v-else class="space-y-1">
                <span class="block text-[11px] font-semibold text-[#4B647D]">
                  {{ txType === 'income' ? 'Akun Tujuan' : 'Dari Akun' }}
                </span>
                <button
                  type="button"
                  aria-label="Pilih akun transaksi berulang"
                  class="w-full min-h-11 px-3.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] flex items-center justify-between gap-2 text-left transition-colors"
                  @click="pickerTarget = 'single'"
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

              <!-- 2. Nominal (autofocus setelah pilih akun) -->
              <div class="space-y-1">
                <label for="rec-amount" class="block text-[11px] font-semibold text-[#4B647D]">
                  {{ txType === 'transfer' ? 'Nominal Transfer' : 'Nominal' }}
                </label>
                <CurrencyInput id="rec-amount" v-model="amount" aria-label="Nominal transaksi berulang" required />
              </div>

              <!-- 3. Judul -->
              <div class="space-y-1">
                <label for="rec-title" class="block text-[11px] font-semibold text-[#4B647D]">Judul Jadwal</label>
                <input
                  id="rec-title"
                  v-model="title"
                  type="text"
                  required
                  placeholder="Contoh: Kos Bulanan, Wi-Fi, Gaji"
                  class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                />
              </div>

              <!-- 4. Kategori (khusus Keluar/Masuk) -->
              <div v-if="txType !== 'transfer'" class="space-y-1">
                <label for="rec-category" class="block text-[11px] font-semibold text-[#4B647D]">Kategori</label>
                <select
                  id="rec-category"
                  :key="txType"
                  v-model="categoryId"
                  aria-label="Kategori transaksi berulang"
                  class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                >
                  <option v-for="cat in selectableCategories" :key="cat.id" :value="cat.id">
                    {{ cat.displayName }}
                  </option>
                </select>
              </div>

              <!-- 5. Frekuensi & Jatuh Tempo -->
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1">
                  <label for="rec-freq" class="block text-[11px] font-semibold text-[#4B647D]">Frekuensi</label>
                  <select
                    id="rec-freq"
                    v-model="frequency"
                    aria-label="Frekuensi transaksi berulang"
                    class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                  >
                    <option value="daily">Harian</option>
                    <option value="weekly">Mingguan</option>
                    <option value="monthly">Bulanan</option>
                    <option value="yearly">Tahunan</option>
                  </select>
                </div>
                <div class="space-y-1">
                  <label for="rec-due" class="block text-[11px] font-semibold text-[#4B647D]">Jatuh Tempo</label>
                  <input
                    id="rec-due"
                    v-model="nextDueDate"
                    type="date"
                    aria-label="Tanggal jatuh tempo berikutnya"
                    required
                    class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                  />
                </div>
              </div>
            </form>

            <!-- Account Picker Bottom Sheet (tepat di atas Floating Bottom Dock) -->
            <AccountPickerSheet
              :open="Boolean(pickerTarget)"
              :title="pickerTitle"
              :step-label="pickerStepLabel"
              :accounts="selectableAccounts"
              :account-balances="accountBalances"
              :selected-id="pickerSelectedId"
              :disabled-id="pickerTarget === 'to' ? fromAccountId : ''"
              @select="handlePickAccount"
              @close="pickerTarget = null"
            />
          </div>

          <!-- Floating Bottom Dock: Tab 3 Kolom (kiri) + Tombol Simpan (kanan) — sama persis dengan TransactionFormModal -->
          <div class="relative z-30 shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-white/95 backdrop-blur-md border-t border-[#E6F0F8]">
            <div class="flex items-center gap-2">
              <div
                v-if="!editingRec"
                role="tablist"
                aria-label="Jenis jadwal berulang"
                class="flex-1 min-w-0 h-12 p-1 rounded-full bg-[#F2F7FB] border border-[#D5E2EE] grid grid-cols-3 gap-0.5"
              >
                <button
                  v-for="tab in typeTabs"
                  :key="tab.id"
                  type="button"
                  role="tab"
                  :aria-selected="txType === tab.id"
                  class="rounded-full text-[11px] font-bold transition-colors truncate px-1"
                  :class="txType === tab.id ? tab.activeClass : 'text-[#4B647D] hover:text-[#0B2545]'"
                  @click="txType = tab.id"
                >
                  {{ tab.label }}
                </button>
              </div>

              <div v-else class="flex-1 min-w-0 pl-1">
                <p class="text-[10px] font-medium text-[#56708A]">{{ typeLabels[txType] || txType }}</p>
                <p class="text-sm font-bold tabular-nums text-[#0B2545] truncate">
                  {{ formatRupiah(amount) }}
                </p>
              </div>

              <button
                type="submit"
                form="cataty-recurring-form"
                :disabled="isSameTransferAccount || isMissingAccount"
                class="shrink-0 h-12 px-5 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold shadow-md shadow-[#0A4D7A]/25 disabled:opacity-50 transition-all inline-flex items-center gap-1.5"
              >
                <Check class="w-4 h-4" :stroke-width="2.5" aria-hidden="true" />
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Confirm Delete Recurring -->
    <Transition name="sheet-modal">
      <div
        v-if="confirmDeleteRec"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Konfirmasi hapus jadwal berulang"
        @click.self="confirmDeleteRec = null"
      >
        <div class="modal-panel w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
          <h3 class="text-base font-bold text-[#0B2545]">Hapus Jadwal Berulang?</h3>
          <p class="text-xs text-[#4B647D] leading-relaxed">
            Jadwal <strong class="text-[#0B2545]">{{ confirmDeleteRec.title }}</strong> akan dihapus. Transaksi yang sudah tercatat sebelumnya tetap aman.
          </p>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="min-h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
              @click="confirmDeleteRec = null"
            >
              Batal
            </button>
            <button
              type="button"
              class="min-h-11 px-4 rounded-full bg-[#C41E3A] hover:bg-[#A61730] text-white text-xs font-bold"
              @click="handleConfirmDelete"
            >
              Ya, Hapus
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
