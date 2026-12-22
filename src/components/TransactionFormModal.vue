<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import {
  X,
  Plus,
  Trash2,
  Sparkles,
  Layers,
  ChevronDown,
  ChevronUp,
  ArrowLeftRight,
  Wallet,
  LayoutGrid,
  List,
  Check
} from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah, getJakartaDateInput } from '../utils/format.js'
import { sortAccountsByUsage } from '../utils/ledgerEngine.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  initialType: { type: String, default: 'expense' },
  defaultDate: { type: String, default: '' },
  editTransaction: { type: Object, default: null },
  editItems: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  categories: { type: Array, default: () => [] },
  merchants: { type: Array, default: () => [] },
  transactions: { type: Array, default: () => [] },
  transactionItems: { type: Array, default: () => [] },
  suggestFn: { type: Function, default: () => [] }
})

const emit = defineEmits(['close', 'submit', 'create-merchant'])

const requestClose = () => {
  if (isSaving.value) return
  if (accountPickerTarget.value) {
    accountPickerTarget.value = null
    return
  }
  emit('close')
}

useModalBehavior(
  () => props.open,
  requestClose
)

const txType = ref('expense')
const isMultiItem = ref(false)
const showAdvanced = ref(false)
const title = ref('')
const transactionDate = ref(getJakartaDateInput())
const accountId = ref('')
const fromAccountId = ref('')
const toAccountId = ref('')
const transferAmount = ref(0)
const merchantId = ref('')
const newMerchantName = ref('')
const showNewMerchant = ref(false)
const note = ref('')
const items = ref([{ description: '', category_id: '', amount: 0 }])
const errorMsg = ref('')
const isSaving = ref(false)
const showSuggestions = ref(false)
const accountPickerTarget = ref(null) // null | 'account' | 'from' | 'to'
const accountPickerMode = ref('grid') // 'grid' | 'list'
let saveSeq = 0
let suppressPickerOnTypeSwitch = false

const activeAccounts = computed(() =>
  sortAccountsByUsage(
    props.accounts.filter((a) => a.is_active),
    props.transactions
  )
)
const activeMerchants = computed(() => props.merchants.filter((m) => m.is_active))
const activeCategoriesByType = computed(() =>
  props.categories.filter((c) => c.is_active && c.type === txType.value)
)

const accountsMap = computed(() => new Map(props.accounts.map((a) => [a.id, a])))

const selectableAccounts = computed(() => {
  const tx = props.editTransaction
  if (!tx) return activeAccounts.value
  const refIds = new Set([tx.account_id, tx.from_account_id, tx.to_account_id].filter(Boolean))
  return sortAccountsByUsage(
    props.accounts.filter((a) => a.is_active || refIds.has(a.id)),
    props.transactions
  )
})

const selectableMerchants = computed(() => {
  const tx = props.editTransaction
  if (!tx?.merchant_id) return activeMerchants.value
  return props.merchants.filter((m) => m.is_active || m.id === tx.merchant_id)
})

const selectableCategories = computed(() => {
  const tx = props.editTransaction
  const refIds = new Set(
    tx ? [...props.editItems, ...items.value].map((i) => i.category_id).filter(Boolean) : []
  )
  return props.categories.filter(
    (c) => c.type === txType.value && (c.is_active || refIds.has(c.id))
  )
})

const defaultCategoryId = computed(() => {
  const uncat = activeCategoriesByType.value.find((c) => c.system_key === 'uncategorized')
  return uncat?.id || activeCategoriesByType.value[0]?.id || ''
})

const computedTotal = computed(() => {
  if (txType.value === 'transfer') return transferAmount.value
  return items.value.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
})

const getAccountBalance = (id) => {
  if (!props.accountBalances || typeof props.accountBalances.get !== 'function') return 0
  return props.accountBalances.get(id) ?? 0
}

const getAccountLabel = (id) => {
  const acc = accountsMap.value.get(id)
  if (!acc) return 'Pilih akun'
  return acc.is_active ? acc.name : `${acc.name} (Diarsipkan)`
}

const accountPickerTitle = computed(() => {
  if (accountPickerTarget.value === 'from') return 'Dari Akun Mana?'
  if (accountPickerTarget.value === 'to') return 'Ke Akun Mana?'
  return txType.value === 'income' ? 'Masuk ke Akun Mana?' : 'Dari Akun Mana?'
})

const selectedPickerAccountId = computed(() => {
  if (accountPickerTarget.value === 'from') return fromAccountId.value
  if (accountPickerTarget.value === 'to') return toAccountId.value
  return accountId.value
})

const focusAmountInput = () => {
  nextTick(() => {
    const id = txType.value === 'transfer' ? 'tx-transfer-amount' : 'tx-amount-main'
    const el = document.getElementById(id)
    if (el && typeof el.focus === 'function') {
      el.focus()
    }
  })
}

const selectAccountFromPicker = (id) => {
  if (accountPickerTarget.value === 'from') {
    fromAccountId.value = id
    // Saat membuat transaksi Transfer baru, langsung lanjut ke langkah ke-2: pilih akun tujuan
    if (!props.editTransaction && activeAccounts.value.length > 1) {
      accountPickerTarget.value = 'to'
      return
    }
    accountPickerTarget.value = null
    focusAmountInput()
  } else if (accountPickerTarget.value === 'to') {
    toAccountId.value = id
    accountPickerTarget.value = null
    focusAmountInput()
  } else {
    accountId.value = id
    accountPickerTarget.value = null
    focusAmountInput()
  }
}

const swapTransferAccounts = () => {
  const prevFrom = fromAccountId.value
  fromAccountId.value = toAccountId.value
  toAccountId.value = prevFrom
}

const suggestions = computed(() => {
  if (props.editTransaction || !showSuggestions.value || !title.value.trim()) return []
  return props.suggestFn(title.value, 4)
})

// Chip rekomendasi cepat langsung terlihat tanpa harus mengetik judul dulu
const quickChips = computed(() => {
  if (props.editTransaction || txType.value === 'transfer') return []
  const source = props.transactions || []
  if (source.length === 0) return []

  const itemsByTx = new Map()
  for (const item of props.transactionItems || []) {
    if (!itemsByTx.has(item.transaction_id)) itemsByTx.set(item.transaction_id, [])
    itemsByTx.get(item.transaction_id).push(item)
  }

  const seen = new Set()
  const list = []
  const sorted = source
    .filter((tx) => !tx.deleted_at && tx.type === txType.value && String(tx.title || '').trim())
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))

  for (const tx of sorted) {
    const key = String(tx.title).trim().toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    list.push({
      sourceTransactionId: tx.id,
      type: tx.type,
      title: tx.title,
      account_id: tx.account_id,
      from_account_id: tx.from_account_id,
      to_account_id: tx.to_account_id,
      merchant_id: tx.merchant_id,
      total_amount: tx.total_amount,
      items: (itemsByTx.get(tx.id) || []).map((i) => ({
        description: i.description,
        category_id: i.category_id,
        amount: i.amount
      }))
    })
    if (list.length >= 6) break
  }
  return list
})

const buildDefaultDateTime = () => {
  const nowJakarta = getJakartaDateInput()
  const timePart = nowJakarta.slice(11, 16) || '12:00'
  const datePart =
    props.defaultDate && /^\d{4}-\d{2}-\d{2}$/.test(props.defaultDate)
      ? props.defaultDate
      : nowJakarta.slice(0, 10)
  return `${datePart}T${timePart}`
}

const resetForm = () => {
  saveSeq += 1
  errorMsg.value = ''
  isSaving.value = false
  showNewMerchant.value = false
  newMerchantName.value = ''
  showSuggestions.value = false
  accountPickerMode.value = 'grid'

  if (props.editTransaction) {
    const tx = props.editTransaction
    txType.value = tx.type
    title.value = tx.title
    transactionDate.value = String(tx.transaction_date).slice(0, 16)
    accountId.value = tx.account_id || ''
    fromAccountId.value = tx.from_account_id || ''
    toAccountId.value = tx.to_account_id || ''
    transferAmount.value = tx.type === 'transfer' ? tx.total_amount : 0
    merchantId.value = tx.merchant_id || ''
    note.value = tx.note || ''
    const mappedItems = props.editItems.map((i) => ({
      description: i.description,
      category_id: i.category_id,
      amount: i.amount
    }))
    isMultiItem.value = mappedItems.length > 1
    showAdvanced.value = Boolean(tx.merchant_id || tx.note || mappedItems.length > 1)
    accountPickerTarget.value = null
    items.value =
      mappedItems.length > 0
        ? mappedItems
        : [{ description: tx.title, category_id: defaultCategoryId.value, amount: 0 }]
    return
  }

  txType.value = props.initialType || 'expense'
  isMultiItem.value = false
  showAdvanced.value = false
  title.value = ''
  transactionDate.value = buildDefaultDateTime()
  accountId.value = activeAccounts.value[0]?.id || ''
  fromAccountId.value = activeAccounts.value[0]?.id || ''
  toAccountId.value = activeAccounts.value[1]?.id || activeAccounts.value[0]?.id || ''
  transferAmount.value = 0
  merchantId.value = ''
  note.value = ''
  items.value = [{ description: '', category_id: defaultCategoryId.value, amount: 0 }]

  // Otomatis tampilkan pemilih akun dulu saat membuat transaksi baru (bila akun > 1)
  if (activeAccounts.value.length > 1) {
    accountPickerTarget.value = txType.value === 'transfer' ? 'from' : 'account'
  } else {
    accountPickerTarget.value = null
    focusAmountInput()
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) resetForm()
    else accountPickerTarget.value = null
  },
  { immediate: true }
)

watch(txType, (nextType, prevType) => {
  if (props.editTransaction) return
  if (nextType !== 'transfer') {
    items.value = items.value.map((item) => {
      const validCat = activeCategoriesByType.value.some((c) => c.id === item.category_id)
      return {
        ...item,
        category_id: validCat ? item.category_id : defaultCategoryId.value
      }
    })
  }
  const crossedTransferBoundary = (nextType === 'transfer') !== (prevType === 'transfer')
  if (accountPickerTarget.value) {
    // Picker masih terbuka: sesuaikan target & judulnya
    accountPickerTarget.value = nextType === 'transfer' ? 'from' : 'account'
  } else if (
    !suppressPickerOnTypeSwitch &&
    props.open &&
    crossedTransferBoundary &&
    activeAccounts.value.length > 1
  ) {
    // Picker sudah tertutup, lalu pindah antara Keluar/Masuk ↔ Transfer: buka picker lagi
    accountPickerTarget.value = nextType === 'transfer' ? 'from' : 'account'
  }
  suppressPickerOnTypeSwitch = false
})

const addItemRow = () => {
  items.value.push({
    description: '',
    category_id: defaultCategoryId.value,
    amount: 0
  })
}

const removeItemRow = (index) => {
  if (items.value.length <= 1) return
  items.value.splice(index, 1)
}

const toggleMultiItem = () => {
  isMultiItem.value = !isMultiItem.value
  if (!isMultiItem.value && items.value.length > 1) {
    items.value = [items.value[0]]
  } else if (isMultiItem.value && items.value.length === 1) {
    addItemRow()
  }
}

const applySuggestion = (sug) => {
  const activeAccIds = new Set(activeAccounts.value.map((a) => a.id))
  const activeMercIds = new Set(activeMerchants.value.map((m) => m.id))
  const targetActiveCats = props.categories.filter((c) => c.is_active && c.type === sug.type)
  const targetCatIds = new Set(targetActiveCats.map((c) => c.id))
  const fallbackCatId =
    targetActiveCats.find((c) => c.system_key === 'uncategorized')?.id ||
    targetActiveCats[0]?.id ||
    ''

  if (txType.value !== sug.type) suppressPickerOnTypeSwitch = true
  txType.value = sug.type
  title.value = sug.title
  if (sug.type === 'transfer') {
    if (sug.from_account_id && activeAccIds.has(sug.from_account_id)) {
      fromAccountId.value = sug.from_account_id
    }
    if (sug.to_account_id && activeAccIds.has(sug.to_account_id)) {
      toAccountId.value = sug.to_account_id
    }
    transferAmount.value = sug.total_amount || 0
  } else {
    if (sug.account_id && activeAccIds.has(sug.account_id)) {
      accountId.value = sug.account_id
    }
    merchantId.value = sug.merchant_id && activeMercIds.has(sug.merchant_id) ? sug.merchant_id : ''
    if (sug.items && sug.items.length > 0) {
      isMultiItem.value = sug.items.length > 1
      items.value = sug.items.map((i) => ({
        ...i,
        category_id: targetCatIds.has(i.category_id) ? i.category_id : fallbackCatId
      }))
      if (sug.items.length > 1 || sug.merchant_id) {
        showAdvanced.value = true
      }
    }
  }
  showSuggestions.value = false
}

const handleQuickAddMerchant = async () => {
  const name = newMerchantName.value.trim()
  if (!name) return
  emit('create-merchant', {
    name,
    onCreated: (created) => {
      if (created?.id) merchantId.value = created.id
      newMerchantName.value = ''
      showNewMerchant.value = false
    }
  })
}

const typeTabs = [
  { id: 'expense', label: 'Keluar', activeClass: 'bg-[#C41E3A] text-white shadow-xs' },
  { id: 'income', label: 'Masuk', activeClass: 'bg-[#0B7A4B] text-white shadow-xs' },
  { id: 'transfer', label: 'Transfer', activeClass: 'bg-[#0A4D7A] text-white shadow-xs' }
]

const headerAccentClass = computed(() => {
  if (txType.value === 'income') return 'text-[#0B7A4B]'
  if (txType.value === 'expense') return 'text-[#C41E3A]'
  return 'text-[#0A4D7A]'
})

const handleSubmit = () => {
  if (isSaving.value) return
  errorMsg.value = ''
  isSaving.value = true

  let payload
  if (txType.value === 'transfer') {
    const fromName = accountsMap.value.get(fromAccountId.value)?.name || 'Asal'
    const toName = accountsMap.value.get(toAccountId.value)?.name || 'Tujuan'
    payload = {
      type: 'transfer',
      title: title.value.trim() || `Transfer ${fromName} → ${toName}`,
      transaction_date: transactionDate.value,
      from_account_id: fromAccountId.value,
      to_account_id: toAccountId.value,
      total_amount: transferAmount.value,
      note: note.value.trim() || null
    }
  } else {
    const preparedItems = items.value.map((item, index) => ({
      description:
        item.description.trim() ||
        (!isMultiItem.value && index === 0 ? title.value.trim() : ''),
      category_id: item.category_id,
      amount: Number(item.amount) || 0
    }))
    payload = {
      type: txType.value,
      title: title.value.trim(),
      transaction_date: transactionDate.value,
      account_id: accountId.value,
      merchant_id: merchantId.value || null,
      note: note.value.trim() || null,
      items: preparedItems
    }
  }

  const currentSeq = ++saveSeq
  emit('submit', {
    id: props.editTransaction?.id || null,
    payload,
    onDone: () => {
      if (currentSeq !== saveSeq || !props.open) return
      isSaving.value = false
      emit('close')
    },
    onError: (err) => {
      if (currentSeq !== saveSeq || !props.open) return
      isSaving.value = false
      errorMsg.value = err?.message || 'Gagal menyimpan transaksi.'
    }
  })
}
</script>

<template>
  <Transition name="sheet-modal">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      :aria-label="editTransaction ? 'Edit Transaksi' : 'Catat Transaksi Baru'"
      @click.self="requestClose"
    >
      <div
        class="modal-panel relative w-full sm:max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
      >
        <!-- Modal Header -->
        <div class="px-5 py-3.5 border-b border-[#E6F0F8] flex items-center justify-between bg-[#F2F7FB]/80 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <h2 class="text-base font-bold text-[#0B2545] truncate">
              {{ editTransaction ? 'Edit Transaksi' : 'Catat Transaksi' }}
            </h2>
            <span
              class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#D5E2EE] shrink-0"
              :class="headerAccentClass"
            >
              {{ txType === 'income' ? 'Masuk' : txType === 'expense' ? 'Keluar' : 'Transfer' }}
            </span>
          </div>
          <button
            type="button"
            :disabled="isSaving"
            class="min-h-11 min-w-11 -mr-2 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8] disabled:opacity-50"
            aria-label="Tutup form transaksi"
            @click="requestClose"
          >
            <X class="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <!-- Modal Body Wrapper (Account Picker duduk di dalam area ini, tepat di atas bottom dock) -->
        <div class="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <form
            id="cataty-tx-form"
            class="flex-1 overflow-y-auto px-5 pt-4 pb-6 space-y-3.5"
            @submit.prevent="handleSubmit"
          >
          <!-- Error Banner -->
          <div
            v-if="errorMsg"
            role="alert"
            class="p-3 rounded-xl bg-[#FCEBEF] border border-[#C41E3A]/30 text-xs font-medium text-[#C41E3A]"
          >
            {{ errorMsg }}
          </div>

          <!-- 1. Tanggal & Waktu (otomatis ikut Date Slider) -->
          <div class="space-y-1">
            <label for="tx-date" class="block text-[11px] font-semibold text-[#4B647D]">
              Tanggal &amp; Waktu
            </label>
            <input
              id="tx-date"
              v-model="transactionDate"
              type="datetime-local"
              required
              class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
            />
          </div>

          <!-- MODE TRANSFER (super ringkas) -->
          <template v-if="txType === 'transfer'">
            <div class="space-y-1.5">
              <span class="block text-[11px] font-semibold text-[#4B647D]">Rute Akun</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="flex-1 min-w-0 min-h-12 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] text-left transition-colors"
                  aria-label="Pilih akun asal transfer"
                  @click="accountPickerTarget = 'from'"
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
                  aria-label="Pilih akun tujuan transfer"
                  @click="accountPickerTarget = 'to'"
                >
                  <p class="text-[10px] font-medium text-[#56708A]">Ke</p>
                  <p class="text-xs font-bold text-[#0B2545] truncate">
                    {{ getAccountLabel(toAccountId) }}
                  </p>
                </button>
              </div>
            </div>

            <div class="space-y-1">
              <label for="tx-transfer-amount" class="block text-[11px] font-semibold text-[#4B647D]">
                Nominal Transfer
              </label>
              <CurrencyInput id="tx-transfer-amount" v-model="transferAmount" required />
            </div>

            <div class="space-y-1">
              <label for="tx-note-transfer" class="block text-[11px] font-semibold text-[#4B647D]">
                Catatan (Opsional)
              </label>
              <input
                id="tx-note-transfer"
                v-model="note"
                type="text"
                placeholder="Contoh: Top up e-wallet mingguan"
                class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              />
            </div>
          </template>

          <!-- MODE PENGELUARAN / PEMASUKAN (speed-first order) -->
          <template v-else>
            <!-- 2. Akun (tap buka Grid 3 kolom) -->
            <div class="space-y-1">
              <span class="block text-[11px] font-semibold text-[#4B647D]">
                {{ txType === 'income' ? 'Akun Tujuan' : 'Dari Akun' }}
              </span>
              <button
                type="button"
                class="w-full min-h-11 px-3.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] hover:border-[#2B8CE8] flex items-center justify-between gap-2 text-left transition-colors"
                :aria-label="`Pilih akun: ${getAccountLabel(accountId)}`"
                @click="accountPickerTarget = 'account'"
              >
                <span class="flex items-center gap-2 min-w-0">
                  <Wallet class="w-4 h-4 text-[#0A4D7A] shrink-0" aria-hidden="true" />
                  <span class="text-sm font-semibold text-[#0B2545] truncate">
                    {{ getAccountLabel(accountId) }}
                  </span>
                </span>
                <ChevronDown class="w-4 h-4 text-[#56708A] shrink-0" aria-hidden="true" />
              </button>
            </div>

            <!-- 3. Nominal Utama (single item) -->
            <div v-if="!isMultiItem && items[0]" class="space-y-1">
              <label for="tx-amount-main" class="block text-[11px] font-semibold text-[#4B647D]">
                Nominal
              </label>
              <CurrencyInput
                id="tx-amount-main"
                v-model="items[0].amount"
                aria-label="Nominal transaksi"
                required
              />
            </div>

            <!-- 4. Judul + Chip Rekomendasi Histori -->
            <div class="relative space-y-1.5">
              <label for="tx-title" class="block text-[11px] font-semibold text-[#4B647D]">
                Judul Transaksi
              </label>
              <input
                id="tx-title"
                v-model="title"
                type="text"
                required
                placeholder="Contoh: Makan siang, Kopi, Gaji"
                class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                @focus="showSuggestions = true"
                @input="showSuggestions = true"
                @blur="showSuggestions = false"
              />

              <!-- Chip rekomendasi cepat (muncul langsung tanpa mengetik) -->
              <div
                v-if="quickChips.length > 0 && !showSuggestions"
                class="flex flex-wrap gap-1.5 pt-0.5"
              >
                <button
                  v-for="chip in quickChips"
                  :key="chip.sourceTransactionId"
                  type="button"
                  class="min-h-8 px-2.5 rounded-full bg-[#E8F3FC] hover:bg-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A] transition-colors truncate max-w-[160px]"
                  @click="applySuggestion(chip)"
                >
                  {{ chip.title }}
                </button>
              </div>

              <!-- Dropdown saran saat mengetik judul -->
              <div
                v-if="suggestions.length > 0"
                class="mt-1 bg-white border border-[#D5E2EE] rounded-xl shadow-md divide-y divide-[#E6F0F8] overflow-hidden"
              >
                <div class="px-3 py-1.5 bg-[#E8F3FC] flex items-center gap-1.5 text-[11px] font-semibold text-[#0E5A9C]">
                  <Sparkles class="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Rekomendasi Histori (tap untuk isi)</span>
                </div>
                <button
                  v-for="sug in suggestions"
                  :key="sug.sourceTransactionId"
                  type="button"
                  class="w-full px-3 py-2.5 text-left hover:bg-[#F2F7FB] flex items-center justify-between gap-2 text-xs"
                  @mousedown.prevent="applySuggestion(sug)"
                  @click="applySuggestion(sug)"
                >
                  <div class="min-w-0">
                    <p class="font-semibold text-[#0B2545] truncate">{{ sug.title }}</p>
                    <p class="text-[11px] text-[#56708A]">
                      {{ sug.type === 'transfer' ? 'Transfer' : sug.items.length > 1 ? `${sug.items.length} item` : 'Single item' }}
                    </p>
                  </div>
                  <span class="font-semibold tabular-nums text-[#0A4D7A] shrink-0">
                    {{ formatRupiah(sug.total_amount) }}
                  </span>
                </button>
              </div>
            </div>

            <!-- 5. Kategori (single item) -->
            <div v-if="!isMultiItem && items[0]" class="space-y-1">
              <label for="tx-category-main" class="block text-[11px] font-semibold text-[#4B647D]">
                Kategori
              </label>
              <select
                id="tx-category-main"
                v-model="items[0].category_id"
                required
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              >
                <option v-for="cat in selectableCategories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}{{ !cat.is_active ? ' (Diarsipkan)' : '' }}
                </option>
              </select>
            </div>

            <!-- 6. Lipatan Opsi Lainnya (Merchant, Multi-Item, Catatan) -->
            <div class="pt-1">
              <button
                type="button"
                class="w-full min-h-10 px-3 rounded-xl bg-[#F2F7FB] hover:bg-[#E6F0F8] text-xs font-semibold text-[#4B647D] flex items-center justify-between transition-colors"
                :aria-expanded="showAdvanced"
                @click="showAdvanced = !showAdvanced"
              >
                <span>
                  {{ showAdvanced ? 'Sembunyikan Opsi Lainnya' : '+ Opsi Lainnya (Merchant, Multi-Item, Catatan)' }}
                </span>
                <ChevronUp v-if="showAdvanced" class="w-4 h-4 shrink-0" aria-hidden="true" />
                <ChevronDown v-else class="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <Transition name="collapse-fade">
                <div v-if="showAdvanced" class="pt-3 space-y-3">
                  <!-- Merchant -->
                  <div class="space-y-1.5">
                    <div class="flex items-center justify-between">
                      <label for="tx-merchant" class="block text-[11px] font-semibold text-[#4B647D]">
                        Merchant (Opsional)
                      </label>
                      <button
                        type="button"
                        class="text-[11px] font-semibold text-[#0A4D7A] hover:underline"
                        @click="showNewMerchant = !showNewMerchant"
                      >
                        {{ showNewMerchant ? 'Batal' : '+ Baru' }}
                      </button>
                    </div>
                    <div v-if="showNewMerchant" class="flex gap-1.5">
                      <input
                        v-model="newMerchantName"
                        type="text"
                        aria-label="Nama merchant baru"
                        placeholder="Nama toko/pihak"
                        class="flex-1 min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-xs"
                        @keydown.enter.prevent="handleQuickAddMerchant"
                      />
                      <button
                        type="button"
                        class="min-h-11 px-3 rounded-xl bg-[#0A4D7A] text-white text-xs font-semibold"
                        @click="handleQuickAddMerchant"
                      >
                        Simpan
                      </button>
                    </div>
                    <select
                      v-else
                      id="tx-merchant"
                      v-model="merchantId"
                      class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                    >
                      <option value="">-- Tanpa Merchant --</option>
                      <option v-for="m in selectableMerchants" :key="m.id" :value="m.id">
                        {{ m.name }}{{ !m.is_active ? ' (Diarsipkan)' : '' }}
                      </option>
                    </select>
                  </div>

                  <!-- Multi-Item Toggle -->
                  <div class="flex items-center justify-between">
                    <span class="text-[11px] font-semibold text-[#4B647D]">Pecah ke Banyak Item</span>
                    <button
                      type="button"
                      class="min-h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      :class="
                        isMultiItem
                          ? 'border-[#0A4D7A] bg-[#0A4D7A] text-white'
                          : 'border-[#D5E2EE] bg-[#E8F3FC] text-[#0A4D7A]'
                      "
                      @click="toggleMultiItem"
                    >
                      <Layers class="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{{ isMultiItem ? 'Multi-Item Aktif' : 'Aktifkan Multi-Item' }}</span>
                    </button>
                  </div>

                  <!-- Multi-Item Rows -->
                  <div v-if="isMultiItem" class="space-y-2.5">
                    <div
                      v-for="(item, idx) in items"
                      :key="idx"
                      class="p-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] space-y-2"
                    >
                      <div class="flex items-center justify-between gap-2">
                        <input
                          v-model="item.description"
                          type="text"
                          required
                          :placeholder="`Nama item ke-${idx + 1}`"
                          class="flex-1 min-h-10 px-3 rounded-lg bg-white border border-[#D5E2EE] text-xs text-[#0B2545]"
                        />
                        <button
                          v-if="items.length > 1"
                          type="button"
                          class="min-h-10 min-w-10 rounded-lg text-[#C41E3A] hover:bg-[#FCEBEF] flex items-center justify-center"
                          :aria-label="`Hapus item ke-${idx + 1}`"
                          @click="removeItemRow(idx)"
                        >
                          <Trash2 class="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          v-model="item.category_id"
                          required
                          aria-label="Kategori item"
                          class="w-full min-h-11 px-3 rounded-xl bg-white border border-[#D5E2EE] text-xs text-[#0B2545]"
                        >
                          <option v-for="cat in selectableCategories" :key="cat.id" :value="cat.id">
                            {{ cat.name }}{{ !cat.is_active ? ' (Diarsipkan)' : '' }}
                          </option>
                        </select>
                        <CurrencyInput
                          v-model="item.amount"
                          :aria-label="`Nominal item ke-${idx + 1}`"
                          required
                        />
                      </div>
                    </div>

                    <div class="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        class="flex-1 min-h-10 rounded-xl border border-dashed border-[#93BFE4] text-[#0A4D7A] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#E8F3FC]"
                        @click="addItemRow"
                      >
                        <Plus class="w-4 h-4" aria-hidden="true" />
                        <span>Tambah Item</span>
                      </button>
                      <div class="text-right px-1 shrink-0">
                        <p class="text-[10px] text-[#56708A]">Total</p>
                        <p class="text-xs font-bold tabular-nums text-[#0B2545]">
                          {{ formatRupiah(computedTotal) }}
                        </p>
                      </div>
                    </div>
                  </div>

                  <!-- Catatan -->
                  <div class="space-y-1">
                    <label for="tx-note" class="block text-[11px] font-semibold text-[#4B647D]">
                      Catatan (Opsional)
                    </label>
                    <input
                      id="tx-note"
                      v-model="note"
                      type="text"
                      placeholder="Keterangan tambahan"
                      class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
                    />
                  </div>
                </div>
              </Transition>
            </div>
          </template>
          </form>

          <!-- Account Picker Bottom Sheet (Tepat di atas Floating Bottom Dock) -->
          <Transition name="sheet-modal">
            <div
              v-if="accountPickerTarget"
              class="absolute inset-0 z-20 flex items-end bg-[#0B2545]/35"
              @click.self="accountPickerTarget = null"
            >
              <div class="w-full max-h-[85%] bg-white rounded-t-3xl shadow-2xl flex flex-col overflow-hidden border-t border-[#D5E2EE]">
                <div class="px-4 py-3 border-b border-[#E6F0F8] flex items-center justify-between gap-2 bg-[#F2F7FB]">
                  <div class="flex items-center gap-2 min-w-0">
                    <h3 class="text-sm font-bold text-[#0B2545] truncate">{{ accountPickerTitle }}</h3>
                    <span
                      v-if="txType === 'transfer' && (accountPickerTarget === 'from' || accountPickerTarget === 'to')"
                      class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F3FC] text-[#0A4D7A] shrink-0"
                    >
                      {{ accountPickerTarget === 'from' ? '1/2' : '2/2' }}
                    </span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      class="min-h-9 min-w-9 rounded-lg border border-[#D5E2EE] bg-white text-[#0A4D7A] hover:bg-[#E8F3FC] flex items-center justify-center"
                      :aria-label="accountPickerMode === 'grid' ? 'Ubah ke tampilan daftar' : 'Ubah ke tampilan grid'"
                      @click="accountPickerMode = accountPickerMode === 'grid' ? 'list' : 'grid'"
                    >
                      <List v-if="accountPickerMode === 'grid'" class="w-4 h-4" aria-hidden="true" />
                      <LayoutGrid v-else class="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      class="min-h-9 min-w-9 rounded-lg text-[#4B647D] hover:bg-[#E6F0F8] flex items-center justify-center"
                      aria-label="Tutup pilihan akun"
                      @click="accountPickerTarget = null"
                    >
                      <X class="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div class="p-4 overflow-y-auto">
                  <!-- Grid 3 Kolom -->
                  <div v-if="accountPickerMode === 'grid'" class="grid grid-cols-3 gap-2">
                    <button
                      v-for="acc in selectableAccounts"
                      :key="acc.id"
                      type="button"
                      class="min-h-14 px-2 py-2.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center gap-0.5"
                      :class="
                        selectedPickerAccountId === acc.id
                          ? 'bg-[#0A4D7A] border-[#0A4D7A] text-white'
                          : accountPickerTarget === 'to' && fromAccountId === acc.id
                            ? 'bg-[#F2F7FB] border-[#D5E2EE] text-[#56708A] opacity-60'
                            : 'bg-white border-[#D5E2EE] text-[#0B2545] hover:bg-[#E8F3FC]'
                      "
                      @click="selectAccountFromPicker(acc.id)"
                    >
                      <span class="text-xs font-bold leading-tight line-clamp-2">{{ acc.name }}</span>
                      <span
                        v-if="accountPickerTarget === 'to' && fromAccountId === acc.id"
                        class="text-[9px] font-medium"
                      >
                        Asal
                      </span>
                    </button>
                  </div>

                  <!-- Mode Daftar (Dropdown-like) -->
                  <div v-else class="divide-y divide-[#E6F0F8] border border-[#D5E2EE] rounded-2xl overflow-hidden">
                    <button
                      v-for="acc in selectableAccounts"
                      :key="acc.id"
                      type="button"
                      class="w-full min-h-12 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors"
                      :class="
                        selectedPickerAccountId === acc.id
                          ? 'bg-[#E8F3FC] text-[#0A4D7A]'
                          : 'bg-white text-[#0B2545] hover:bg-[#F2F7FB]'
                      "
                      @click="selectAccountFromPicker(acc.id)"
                    >
                      <span class="text-xs font-bold truncate">
                        {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
                        <span
                          v-if="accountPickerTarget === 'to' && fromAccountId === acc.id"
                          class="text-[10px] font-medium text-[#56708A] ml-1"
                        >
                          (Asal)
                        </span>
                      </span>
                      <span class="text-xs font-semibold tabular-nums text-[#4B647D] shrink-0">
                        {{ formatRupiah(getAccountBalance(acc.id)) }}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Transition>
        </div>

        <!-- Floating Bottom Dock: Tab 3 Kolom (kiri) + Tombol Simpan (kanan) — selalu di atas Account Picker -->
        <div class="relative z-30 shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-white/95 backdrop-blur-md border-t border-[#E6F0F8]">
          <div class="flex items-center gap-2">
            <!-- Segmented 3-col tab (hanya saat buat baru) -->
            <div
              v-if="!editTransaction"
              role="tablist"
              aria-label="Jenis transaksi"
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

            <!-- Saat edit, tampilkan ringkasan Total Nominal di kiri -->
            <div v-else class="flex-1 min-w-0 pl-1">
              <p class="text-[10px] font-medium text-[#56708A]">Total Nominal</p>
              <p class="text-sm font-bold tabular-nums text-[#0B2545] truncate">
                {{ formatRupiah(computedTotal) }}
              </p>
            </div>

            <button
              type="submit"
              form="cataty-tx-form"
              :disabled="isSaving"
              class="shrink-0 h-12 px-5 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold shadow-md shadow-[#0A4D7A]/25 disabled:opacity-60 transition-all inline-flex items-center gap-1.5"
            >
              <Check class="w-4 h-4" :stroke-width="2.5" aria-hidden="true" />
              <span>{{ isSaving ? 'Menyimpan' : 'Simpan' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
