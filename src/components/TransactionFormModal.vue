<script setup>
import { ref, computed, watch } from 'vue'
import { X, Plus, Trash2, Sparkles, Layers } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah, getJakartaDateInput } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  initialType: { type: String, default: 'expense' },
  editTransaction: { type: Object, default: null },
  editItems: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] },
  merchants: { type: Array, default: () => [] },
  suggestFn: { type: Function, default: () => [] }
})

const emit = defineEmits(['close', 'submit', 'create-merchant'])

const requestClose = () => {
  if (isSaving.value) return
  emit('close')
}

useModalBehavior(
  () => props.open,
  requestClose
)

const txType = ref('expense')
const isMultiItem = ref(false)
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
const items = ref([])
const errorMsg = ref('')
const isSaving = ref(false)
const showSuggestions = ref(false)
let saveSeq = 0

const activeAccounts = computed(() => props.accounts.filter((a) => a.is_active))
const activeMerchants = computed(() => props.merchants.filter((m) => m.is_active))
const activeCategoriesByType = computed(() =>
  props.categories.filter((c) => c.is_active && c.type === txType.value)
)

const selectableAccounts = computed(() => {
  const tx = props.editTransaction
  if (!tx) return activeAccounts.value
  const refIds = new Set([tx.account_id, tx.from_account_id, tx.to_account_id].filter(Boolean))
  return props.accounts.filter((a) => a.is_active || refIds.has(a.id))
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

const suggestions = computed(() => {
  if (props.editTransaction || !showSuggestions.value) return []
  return props.suggestFn(title.value, 4)
})

const resetForm = () => {
  saveSeq += 1
  errorMsg.value = ''
  isSaving.value = false
  showNewMerchant.value = false
  newMerchantName.value = ''
  showSuggestions.value = false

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
    items.value =
      mappedItems.length > 0
        ? mappedItems
        : [{ description: tx.title, category_id: defaultCategoryId.value, amount: 0 }]
    return
  }

  txType.value = props.initialType || 'expense'
  isMultiItem.value = false
  title.value = ''
  transactionDate.value = getJakartaDateInput()
  accountId.value = activeAccounts.value[0]?.id || ''
  fromAccountId.value = activeAccounts.value[0]?.id || ''
  toAccountId.value = activeAccounts.value[1]?.id || activeAccounts.value[0]?.id || ''
  transferAmount.value = 0
  merchantId.value = ''
  note.value = ''
  items.value = [{ description: '', category_id: defaultCategoryId.value, amount: 0 }]
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) resetForm()
  }
)

watch(txType, () => {
  if (props.editTransaction) return
  if (txType.value !== 'transfer') {
    items.value = items.value.map((item) => {
      const validCat = activeCategoriesByType.value.some((c) => c.id === item.category_id)
      return {
        ...item,
        category_id: validCat ? item.category_id : defaultCategoryId.value
      }
    })
  }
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

const handleSubmit = () => {
  if (isSaving.value) return
  errorMsg.value = ''
  isSaving.value = true

  let payload
  if (txType.value === 'transfer') {
    payload = {
      type: 'transfer',
      title: title.value.trim() || 'Transfer Antar Akun',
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
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      :aria-label="editTransaction ? 'Edit Transaksi' : 'Catat Transaksi Baru'"
      @click.self="requestClose"
    >
      <div
        class="modal-panel w-full sm:max-w-lg max-h-[92dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden"
      >
      <!-- Modal Header -->
      <div class="px-5 py-4 border-b border-sky-100 flex items-center justify-between bg-sky-50/60">
        <h2 class="text-base font-bold text-slate-900">
          {{ editTransaction ? 'Edit Transaksi' : 'Catat Transaksi' }}
        </h2>
        <button
          type="button"
          :disabled="isSaving"
          class="min-h-11 min-w-11 -mr-2 rounded-xl flex items-center justify-center text-slate-600 hover:bg-sky-100 disabled:opacity-50"
          aria-label="Tutup form transaksi"
          @click="requestClose"
        >
          <X class="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <!-- Modal Body -->
      <form class="flex-1 overflow-y-auto p-5 safe-bottom-sheet space-y-4" @submit.prevent="handleSubmit">
        <!-- Segmented Type Tabs -->
        <div
          v-if="!editTransaction"
          class="grid grid-cols-3 gap-1.5 p-1 bg-sky-50 border border-sky-100 rounded-xl"
          role="tablist"
          aria-label="Jenis transaksi"
        >
          <button
            v-for="tab in [
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer' }
            ]"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="txType === tab.id"
            class="min-h-10 rounded-lg text-xs font-semibold transition-colors"
            :class="
              txType === tab.id
                ? 'bg-sky-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-sky-700'
            "
            @click="txType = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Error Banner -->
        <div
          v-if="errorMsg"
          role="alert"
          class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700"
        >
          {{ errorMsg }}
        </div>

        <!-- Judul + Auto-fill -->
        <div class="relative space-y-1.5">
          <label for="tx-title" class="block text-xs font-semibold text-slate-700">
            Judul Transaksi
          </label>
          <input
            id="tx-title"
            v-model="title"
            type="text"
            required
            placeholder="Contoh: Makan siang, Gaji, Belanja Mirota"
            class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
            @focus="showSuggestions = true"
            @input="showSuggestions = true"
            @blur="showSuggestions = false"
          />

          <!-- Auto-fill Suggestions -->
          <div
            v-if="suggestions.length > 0"
            class="mt-1 bg-white border border-sky-200 rounded-xl shadow-md divide-y divide-sky-50 overflow-hidden"
          >
            <div class="px-3 py-1.5 bg-sky-50 flex items-center gap-1.5 text-[11px] font-semibold text-sky-800">
              <Sparkles class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rekomendasi Histori (tap untuk isi)</span>
            </div>
            <button
              v-for="sug in suggestions"
              :key="sug.sourceTransactionId"
              type="button"
              class="w-full px-3 py-2.5 text-left hover:bg-sky-50 flex items-center justify-between gap-2 text-xs"
              @mousedown.prevent="applySuggestion(sug)"
              @click="applySuggestion(sug)"
            >
              <div>
                <p class="font-semibold text-slate-900">{{ sug.title }}</p>
                <p class="text-[11px] text-slate-500">
                  {{ sug.type === 'transfer' ? 'Transfer' : sug.items.length > 1 ? `${sug.items.length} item` : 'Single item' }}
                </p>
              </div>
              <span class="font-semibold tabular-nums text-sky-700">
                {{ formatRupiah(sug.total_amount) }}
              </span>
            </button>
          </div>
        </div>

        <!-- Tanggal -->
        <div class="space-y-1.5">
          <label for="tx-date" class="block text-xs font-semibold text-slate-700">
            Tanggal &amp; Waktu
          </label>
          <input
            id="tx-date"
            v-model="transactionDate"
            type="datetime-local"
            required
            class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
          />
        </div>

        <!-- Mode Transfer -->
        <template v-if="txType === 'transfer'">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label for="tx-from" class="block text-xs font-semibold text-slate-700">Dari Akun</label>
              <select
                id="tx-from"
                v-model="fromAccountId"
                required
                class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option v-for="acc in selectableAccounts" :key="acc.id" :value="acc.id">
                  {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
                </option>
              </select>
            </div>
            <div class="space-y-1.5">
              <label for="tx-to" class="block text-xs font-semibold text-slate-700">Ke Akun</label>
              <select
                id="tx-to"
                v-model="toAccountId"
                required
                class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option v-for="acc in selectableAccounts" :key="acc.id" :value="acc.id">
                  {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
                </option>
              </select>
            </div>
          </div>

          <div class="space-y-1.5">
            <label for="tx-transfer-amount" class="block text-xs font-semibold text-slate-700">
              Nominal Transfer
            </label>
            <CurrencyInput id="tx-transfer-amount" v-model="transferAmount" required />
          </div>
        </template>

        <!-- Mode Income / Expense -->
        <template v-else>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label for="tx-account" class="block text-xs font-semibold text-slate-700">
                {{ txType === 'income' ? 'Akun Tujuan' : 'Akun Sumber' }}
              </label>
              <select
                id="tx-account"
                v-model="accountId"
                required
                class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option v-for="acc in selectableAccounts" :key="acc.id" :value="acc.id">
                  {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
                </option>
              </select>
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between">
                <label for="tx-merchant" class="block text-xs font-semibold text-slate-700">
                  Merchant (Opsional)
                </label>
                <button
                  type="button"
                  class="text-[11px] font-semibold text-sky-700 hover:underline"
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
                  class="flex-1 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  @keydown.enter.prevent="handleQuickAddMerchant"
                />
                <button
                  type="button"
                  class="min-h-11 px-3 rounded-xl bg-sky-700 text-white text-xs font-semibold"
                  @click="handleQuickAddMerchant"
                >
                  Simpan
                </button>
              </div>
              <select
                v-else
                id="tx-merchant"
                v-model="merchantId"
                class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">-- Tanpa Merchant --</option>
                <option v-for="m in selectableMerchants" :key="m.id" :value="m.id">
                  {{ m.name }}{{ !m.is_active ? ' (Diarsipkan)' : '' }}
                </option>
              </select>
            </div>
          </div>

          <!-- Toggle Single / Multi-item -->
          <div class="flex items-center justify-between pt-1">
            <span class="text-xs font-semibold text-slate-700">Rincian Item</span>
            <button
              type="button"
              class="min-h-9 px-3 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-sky-100"
              @click="toggleMultiItem"
            >
              <Layers class="w-3.5 h-3.5" aria-hidden="true" />
              <span>{{ isMultiItem ? 'Mode Multi-Item' : 'Aktifkan Multi-Item' }}</span>
            </button>
          </div>

          <!-- Item Rows -->
          <div class="space-y-2.5">
            <div
              v-for="(item, idx) in items"
              :key="idx"
              class="p-3 rounded-xl bg-sky-50/50 border border-sky-100 space-y-2.5"
            >
              <div v-if="isMultiItem" class="flex items-center justify-between gap-2">
                <input
                  v-model="item.description"
                  type="text"
                  required
                  :placeholder="`Nama item ke-${idx + 1}`"
                  class="flex-1 min-h-10 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                />
                <button
                  v-if="items.length > 1"
                  type="button"
                  class="min-h-10 min-w-10 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center"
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
                  class="w-full min-h-11 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option v-for="cat in selectableCategories" :key="cat.id" :value="cat.id">
                    {{ cat.name }}{{ !cat.is_active ? ' (Diarsipkan)' : '' }}
                  </option>
                </select>
                <CurrencyInput
                  v-model="item.amount"
                  :aria-label="isMultiItem ? `Nominal item ke-${idx + 1}` : 'Nominal transaksi'"
                  required
                />
              </div>
            </div>

            <button
              v-if="isMultiItem"
              type="button"
              class="w-full min-h-11 rounded-xl border border-dashed border-sky-300 text-sky-700 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-sky-50"
              @click="addItemRow"
            >
              <Plus class="w-4 h-4" aria-hidden="true" />
              <span>Tambah Baris Item</span>
            </button>
          </div>
        </template>

        <!-- Catatan -->
        <div class="space-y-1.5">
          <label for="tx-note" class="block text-xs font-semibold text-slate-700">
            Catatan (Opsional)
          </label>
          <input
            id="tx-note"
            v-model="note"
            type="text"
            placeholder="Keterangan tambahan"
            class="w-full min-h-11 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
          />
        </div>

        <!-- Footer Total & Submit -->
        <div class="pt-3 border-t border-sky-100 flex items-center justify-between gap-3">
          <div>
            <p class="text-[11px] text-slate-500">Total Nominal</p>
            <p class="text-base font-bold tabular-nums text-slate-900">
              {{ formatRupiah(computedTotal) }}
            </p>
          </div>
          <button
            type="submit"
            :disabled="isSaving"
            class="min-h-11 px-6 rounded-xl bg-sky-700 text-white text-sm font-semibold hover:bg-sky-800 active:scale-[0.98] disabled:opacity-60 transition-all"
          >
            {{ isSaving ? 'Menyimpan...' : editTransaction ? 'Simpan Perubahan' : 'Simpan' }}
          </button>
        </div>
      </form>
      </div>
    </div>
  </Transition>
</template>
