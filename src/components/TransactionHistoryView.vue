<script setup>
import { ref, computed, watch } from 'vue'
import {
  Search,
  Filter,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  NotebookPen,
  Sparkles
} from '@lucide/vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  transactions: { type: Array, default: () => [] },
  transactionItems: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] },
  merchants: { type: Array, default: () => [] },
  presetFilter: { type: Object, default: null },
  showControls: { type: Boolean, default: true },
  showDevSeedButton: { type: Boolean, default: false },
  emptyTitle: { type: String, default: 'Belum ada transaksi' },
  emptySubtitle: { type: String, default: '' }
})

const emit = defineEmits(['edit', 'delete', 'clear-preset', 'seed-dev'])

const searchQuery = ref('')
const debouncedSearch = ref('')
let searchTimer = null

watch(searchQuery, (val) => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    debouncedSearch.value = val
    visibleLimit.value = 30
  }, 150)
})

const showFilters = ref(false)
const filterType = ref('')
const filterAccountId = ref('')
const filterCategoryId = ref('')
const filterMerchantId = ref('')
const filterStartDate = ref('')
const filterEndDate = ref('')
const visibleLimit = ref(30)
const confirmDeleteTx = ref(null)
const expandedTxIds = ref(new Set())

useModalBehavior(
  () => Boolean(confirmDeleteTx.value),
  () => {
    confirmDeleteTx.value = null
  }
)

const toggleExpand = (id) => {
  const next = new Set(expandedTxIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedTxIds.value = next
}

const canExpand = (tx) => {
  const txItems = itemsByTx.value.get(tx.id) || []
  return txItems.length > 1 || Boolean(tx.note) || tx.type === 'transfer'
}

watch(
  () => props.presetFilter,
  (preset) => {
    if (!preset) return
    filterType.value = preset.type || ''
    filterAccountId.value = preset.accountId || ''
    filterCategoryId.value = preset.categoryId || ''
    filterMerchantId.value = preset.merchantId || ''
    filterStartDate.value = preset.startDate || ''
    filterEndDate.value = preset.endDate || ''
    if (props.showControls) showFilters.value = true
  },
  { immediate: true }
)

const accountsMap = computed(() => new Map(props.accounts.map((a) => [a.id, a])))
const categoriesMap = computed(() => new Map(props.categories.map((c) => [c.id, c])))
const merchantsMap = computed(() => new Map(props.merchants.map((m) => [m.id, m])))

const itemsByTx = computed(() => {
  const map = new Map()
  for (const item of props.transactionItems) {
    if (!map.has(item.transaction_id)) map.set(item.transaction_id, [])
    map.get(item.transaction_id).push(item)
  }
  return map
})

const filteredTransactions = computed(() => {
  const q = debouncedSearch.value.trim().toLowerCase()

  return props.transactions
    .filter((tx) => {
      if (tx.deleted_at) return false
      if (filterType.value && tx.type !== filterType.value) return false

      if (filterAccountId.value) {
        const matchAcc =
          tx.account_id === filterAccountId.value ||
          tx.from_account_id === filterAccountId.value ||
          tx.to_account_id === filterAccountId.value
        if (!matchAcc) return false
      }

      if (filterMerchantId.value && tx.merchant_id !== filterMerchantId.value) return false

      const datePart = String(tx.transaction_date).slice(0, 10)
      if (filterStartDate.value && datePart < filterStartDate.value) return false
      if (filterEndDate.value && datePart > filterEndDate.value) return false

      const txItems = itemsByTx.value.get(tx.id) || []
      if (filterCategoryId.value) {
        const hasCat = txItems.some((i) => i.category_id === filterCategoryId.value)
        if (!hasCat) return false
      }

      if (q) {
        const merchantName = merchantsMap.value.get(tx.merchant_id)?.name?.toLowerCase() || ''
        const titleMatch = String(tx.title || '').toLowerCase().includes(q)
        const merchantMatch = merchantName.includes(q)
        const itemMatch = txItems.some((i) =>
          String(i.description || '').toLowerCase().includes(q)
        )
        if (!titleMatch && !merchantMatch && !itemMatch) return false
      }

      return true
    })
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))
})

const visibleTransactions = computed(() =>
  filteredTransactions.value.slice(0, visibleLimit.value)
)

watch(
  [filterType, filterAccountId, filterCategoryId, filterMerchantId, filterStartDate, filterEndDate],
  () => {
    visibleLimit.value = 30
  }
)

const hasActiveFilters = computed(
  () =>
    Boolean(
      filterType.value ||
        filterAccountId.value ||
        filterCategoryId.value ||
        filterMerchantId.value ||
        filterStartDate.value ||
        filterEndDate.value
    )
)

const resetFilters = () => {
  filterType.value = ''
  filterAccountId.value = ''
  filterCategoryId.value = ''
  filterMerchantId.value = ''
  filterStartDate.value = ''
  filterEndDate.value = ''
  emit('clear-preset')
}

const isEditableTx = (tx) => tx.type !== 'adjustment' && tx.source_type !== 'debt'

const getCategorySummary = (tx) => {
  if (tx.type === 'transfer') {
    const fromName = accountsMap.value.get(tx.from_account_id)?.name || 'Asal'
    const toName = accountsMap.value.get(tx.to_account_id)?.name || 'Tujuan'
    return `${fromName} → ${toName}`
  }
  if (tx.type === 'adjustment') {
    return 'Penyesuaian Reconcile'
  }
  const txItems = itemsByTx.value.get(tx.id) || []
  if (txItems.length === 0) return '-'
  if (txItems.length === 1) {
    return categoriesMap.value.get(txItems[0].category_id)?.name || '-'
  }
  return `Multi-item (${txItems.length})`
}

const confirmDelete = () => {
  if (!confirmDeleteTx.value) return
  emit('delete', confirmDeleteTx.value.id)
  confirmDeleteTx.value = null
}
</script>

<template>
  <div class="space-y-3">
    <!-- Search & Filter Bar -->
    <div v-if="showControls" class="bg-white border border-sky-100 rounded-2xl p-3 space-y-2.5">
      <div class="flex items-center gap-2">
        <div class="relative flex-1">
          <Search
            class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Cari judul, item, atau merchant..."
            aria-label="Cari transaksi"
            class="w-full min-h-11 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white"
          />
        </div>
        <button
          type="button"
          class="min-h-11 min-w-11 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors"
          :class="
            showFilters || hasActiveFilters
              ? 'bg-sky-700 border-sky-700 text-white'
              : 'bg-sky-50 border-sky-100 text-sky-800 hover:bg-sky-100'
          "
          aria-label="Filter transaksi"
          :aria-expanded="showFilters"
          @click="showFilters = !showFilters"
        >
          <Filter class="w-4 h-4" aria-hidden="true" />
          <span class="hidden sm:inline">Filter</span>
        </button>
      </div>

      <!-- Expanded Filter Panel -->
      <Transition name="collapse-fade">
        <div v-if="showFilters" class="pt-2 border-t border-sky-100 space-y-2.5">
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <select
            v-model="filterType"
            aria-label="Filter tipe transaksi"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            <option value="">Semua Tipe</option>
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
            <option value="transfer">Transfer</option>
            <option value="adjustment">Penyesuaian</option>
          </select>

          <select
            v-model="filterAccountId"
            aria-label="Filter akun"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            <option value="">Semua Akun</option>
            <option v-for="acc in accounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
            </option>
          </select>

          <select
            v-model="filterCategoryId"
            aria-label="Filter kategori"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            <option value="">Semua Kategori</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }} ({{ cat.type === 'income' ? 'Masuk' : 'Keluar' }}){{ !cat.is_active ? ' (Diarsipkan)' : '' }}
            </option>
          </select>

          <select
            v-model="filterMerchantId"
            aria-label="Filter merchant"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          >
            <option value="">Semua Merchant</option>
            <option v-for="m in merchants" :key="m.id" :value="m.id">
              {{ m.name }}{{ !m.is_active ? ' (Diarsipkan)' : '' }}
            </option>
          </select>

          <input
            v-model="filterStartDate"
            type="date"
            aria-label="Dari tanggal"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
          <input
            v-model="filterEndDate"
            type="date"
            aria-label="Sampai tanggal"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>

        <div class="flex justify-end">
          <button
            v-if="hasActiveFilters"
            type="button"
            class="text-xs font-semibold text-sky-700 hover:underline"
            @click="resetFilters"
          >
            Reset Filter
          </button>
        </div>
      </div>
      </Transition>
    </div>

    <!-- Transaction List -->
    <div
      v-if="visibleTransactions.length === 0"
      class="card-elevated rounded-2xl py-12 px-6 text-center space-y-3"
    >
      <div class="relative mx-auto w-14 h-14 flex items-center justify-center" aria-hidden="true">
        <div class="w-14 h-14 rounded-2xl bg-[#E8F3FC] text-[#0A4D7A] flex items-center justify-center">
          <NotebookPen class="w-7 h-7" :stroke-width="1.8" />
        </div>
        <span
          class="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#F5B82E] border-2 border-white flex items-center justify-center text-[#0B2545]"
        >
          <Sparkles class="w-2.5 h-2.5" :stroke-width="2.5" />
        </span>
      </div>
      <div class="space-y-1">
        <p class="text-sm font-bold text-[#0B2545]">{{ emptyTitle }}</p>
        <p class="text-xs text-[#4B647D] max-w-[260px] mx-auto leading-relaxed">
          {{
            emptySubtitle ||
              (hasActiveFilters || searchQuery
                ? 'Tidak ada transaksi yang cocok dengan filter.'
                : 'Tekan tombol + di kanan bawah untuk mulai mencatat.')
          }}
        </p>
      </div>
      <button
        v-if="showDevSeedButton"
        type="button"
        class="mt-1 inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-full bg-[#E6F0F8] hover:bg-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A] transition-colors"
        @click="emit('seed-dev')"
      >
        <span>Muat Data Contoh (Dev)</span>
      </button>
    </div>

    <div v-else class="card-elevated rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
      <article v-for="tx in visibleTransactions" :key="tx.id">
        <div class="flex items-center gap-3 px-3.5 py-3">
          <button
            type="button"
            class="flex items-center gap-3 min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[#2B8CE8] focus-visible:outline-offset-2 rounded-xl"
            :aria-expanded="expandedTxIds.has(tx.id)"
            :aria-label="`Rincian transaksi ${tx.title}`"
            @click="toggleExpand(tx.id)"
          >
            <div
              class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              :class="
                tx.type === 'income'
                  ? 'bg-[#E6F6EE] text-[#0B7A4B]'
                  : tx.type === 'expense'
                    ? 'bg-[#FCEBEF] text-[#C41E3A]'
                    : tx.type === 'transfer'
                      ? 'bg-[#E8F3FC] text-[#0E5A9C]'
                      : 'bg-[#FEF6E4] text-[#945D00]'
              "
              aria-hidden="true"
            >
              <ArrowDownLeft v-if="tx.type === 'income'" class="w-5 h-5" />
              <ArrowUpRight v-else-if="tx.type === 'expense'" class="w-5 h-5" />
              <ArrowLeftRight v-else-if="tx.type === 'transfer'" class="w-5 h-5" />
              <SlidersHorizontal v-else class="w-5 h-5" />
            </div>

            <div class="min-w-0 flex-1 space-y-0.5">
              <h3 class="text-sm font-semibold text-[#0B2545] leading-snug truncate">
                {{ tx.title }}
              </h3>
              <p class="text-[11px] text-[#4B647D] truncate">
                {{ getCategorySummary(tx) }}
                <template v-if="tx.account_id && accountsMap.get(tx.account_id)">
                  &middot; {{ accountsMap.get(tx.account_id).name }}
                </template>
                <template v-else-if="showControls">
                  &middot; {{ formatTanggalSingkat(tx.transaction_date) }}
                </template>
              </p>
            </div>

            <div class="text-right shrink-0 space-y-0.5 pl-1">
              <p
                class="text-sm font-bold tabular-nums whitespace-nowrap"
                :class="
                  tx.type === 'income'
                    ? 'text-[#0B7A4B]'
                    : tx.type === 'expense'
                      ? 'text-[#C41E3A]'
                      : tx.type === 'transfer'
                        ? 'text-[#0E5A9C]'
                        : 'text-[#4B647D]'
                "
              >
                {{
                  tx.type === 'income'
                    ? `+${formatRupiah(tx.total_amount)}`
                    : tx.type === 'expense'
                      ? `-${formatRupiah(tx.total_amount)}`
                      : formatRupiah(tx.total_amount, { withSign: tx.type === 'adjustment' })
                }}
              </p>
              <p
                v-if="canExpand(tx) && tx.type !== 'transfer'"
                class="text-[10px] font-medium text-[#56708A] inline-flex items-center gap-0.5 justify-end"
              >
                <span>Rincian</span>
                <ChevronUp v-if="expandedTxIds.has(tx.id)" class="w-3 h-3" aria-hidden="true" />
                <ChevronDown v-else class="w-3 h-3" aria-hidden="true" />
              </p>
            </div>
          </button>
        </div>

        <!-- Expandable Multi-Item / Transfer / Note / Actions Drawer -->
        <Transition name="collapse-fade">
          <div
            v-if="expandedTxIds.has(tx.id)"
            class="px-3.5 pb-3 pt-0.5"
          >
            <div class="p-3 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] space-y-2 text-xs">
              <p class="text-[11px] text-[#4B647D]">
                {{ formatTanggalSingkat(tx.transaction_date) }}
                <template v-if="tx.merchant_id && merchantsMap.get(tx.merchant_id)">
                  &middot; {{ merchantsMap.get(tx.merchant_id).name }}
                </template>
              </p>

              <div
                v-for="item in itemsByTx.get(tx.id) || []"
                :key="item.id"
                class="flex items-center justify-between gap-2"
              >
                <div class="min-w-0">
                  <p class="font-medium text-[#0B2545] break-words">{{ item.description }}</p>
                  <p class="text-[10px] text-[#56708A]">
                    {{ categoriesMap.get(item.category_id)?.name || '-' }}
                  </p>
                </div>
                <span class="font-semibold tabular-nums text-[#0B2545] shrink-0">
                  {{ formatRupiah(item.amount) }}
                </span>
              </div>

              <p v-if="tx.type === 'transfer'" class="text-[11px] text-[#0E5A9C] font-medium">
                Rute: {{ getCategorySummary(tx) }}
              </p>
              <p v-if="tx.note" class="text-[11px] text-[#4B647D] italic">
                Catatan: {{ tx.note }}
              </p>

              <div
                v-if="isEditableTx(tx)"
                class="flex items-center justify-end gap-2 pt-2 border-t border-[#D5E2EE]"
              >
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-lg bg-white border border-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A] hover:bg-[#E8F3FC] inline-flex items-center gap-1"
                  :aria-label="`Edit transaksi ${tx.title}`"
                  @click="emit('edit', { transaction: tx, items: itemsByTx.get(tx.id) || [] })"
                >
                  <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  class="min-h-9 px-3 rounded-lg bg-white border border-[#D5E2EE] text-[11px] font-semibold text-[#C41E3A] hover:bg-[#FCEBEF] inline-flex items-center gap-1"
                  :aria-label="`Hapus transaksi ${tx.title}`"
                  @click="confirmDeleteTx = tx"
                >
                  <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </article>
    </div>

    <button
      v-if="filteredTransactions.length > visibleLimit"
      type="button"
      class="w-full min-h-11 rounded-xl bg-white border border-[#D5E2EE] text-xs font-semibold text-[#0A4D7A] hover:bg-[#E8F3FC]"
      @click="visibleLimit += 30"
    >
      Muat Lebih Banyak ({{ filteredTransactions.length - visibleLimit }} tersisa)
    </button>

    <!-- Confirm Delete Dialog -->
    <div
      v-if="confirmDeleteTx"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi hapus transaksi"
      @click.self="confirmDeleteTx = null"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <div class="space-y-1">
          <h3 class="text-base font-bold text-slate-900">Hapus Transaksi?</h3>
          <p class="text-xs text-slate-600 leading-relaxed">
            Transaksi <strong>{{ confirmDeleteTx.title }}</strong> senilai
            <strong class="tabular-nums">{{ formatRupiah(confirmDeleteTx.total_amount) }}</strong>
            akan dihapus dan saldo akun akan diperbarui.
          </p>
        </div>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            @click="confirmDeleteTx = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-rose-700 text-xs font-semibold text-white hover:bg-rose-800"
            @click="confirmDelete"
          >
            Ya, Hapus
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
