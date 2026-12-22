<script setup>
import { ref, computed, watch } from 'vue'
import {
  ChevronRight,
  ChevronLeft,
  Calendar,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  X
} from '@lucide/vue'
import {
  formatRupiah,
  getMonthEndDate,
  formatBulanSingkat,
  formatBulanTahun,
  formatTanggalSingkat,
  shiftMonthKey
} from '../utils/format.js'
import { useClock } from '../composables/useClock.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'
import {
  computeSummaryMetrics,
  computeCategoryBreakdown,
  computeMonthlyTrend,
  computeMonthlyBalanceStatement
} from '../utils/ledgerEngine.js'
import BudgetsView from './BudgetsView.vue'

const CATEGORY_HISTORY_PAGE_SIZE = 15
const DONUT_RADIUS = 64
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

const props = defineProps({
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  transactions: { type: Array, default: () => [] },
  transactionItems: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] },
  budgets: { type: Array, default: () => [] },
  receivables: { type: Array, default: () => [] },
  debts: { type: Array, default: () => [] }
})

const emit = defineEmits(['select-category', 'upsert-budget', 'delete-budget'])

const { currentMonthKey } = useClock()
const reportTab = ref('summary') // 'summary' | 'monthly' | 'budgets'
const periodMode = ref('month') // 'month' | 'year' | 'custom'
const selectedMonthKey = ref(currentMonthKey.value)
const periodPickerOpen = ref(false)
const breakdownType = ref('expense')

const customStart = ref(`${currentMonthKey.value}-01`)
const customEnd = ref(getMonthEndDate(currentMonthKey.value))
const selectedTrendMonth = ref(currentMonthKey.value)
const budgetsViewRef = ref(null)

// Bottom Sheet Rincian Kategori
const selectedCategoryRow = ref(null)
const visibleCategoryCount = ref(CATEGORY_HISTORY_PAGE_SIZE)

useModalBehavior(
  () => Boolean(selectedCategoryRow.value),
  () => {
    selectedCategoryRow.value = null
  }
)

watch(currentMonthKey, (nextKey, prevKey) => {
  if (selectedMonthKey.value === prevKey) {
    selectedMonthKey.value = nextKey
  }
  if (customStart.value === `${prevKey}-01`) {
    customStart.value = `${nextKey}-01`
    customEnd.value = getMonthEndDate(nextKey)
  }
  if (selectedTrendMonth.value === prevKey) {
    selectedTrendMonth.value = nextKey
  }
})

const accountsMap = computed(() => new Map(props.accounts.map((a) => [a.id, a])))

const dateRange = computed(() => {
  if (periodMode.value === 'year') {
    const year = selectedMonthKey.value.slice(0, 4)
    return { startDate: `${year}-01-01`, endDate: `${year}-12-31` }
  }
  if (periodMode.value === 'custom') {
    return { startDate: customStart.value, endDate: customEnd.value }
  }
  return {
    startDate: `${selectedMonthKey.value}-01`,
    endDate: getMonthEndDate(selectedMonthKey.value)
  }
})

const periodLabel = computed(() => {
  if (periodMode.value === 'year') {
    return `Tahun ${selectedMonthKey.value.slice(0, 4)}`
  }
  if (periodMode.value === 'custom') {
    return `${formatTanggalSingkat(customStart.value)} – ${formatTanggalSingkat(customEnd.value)}`
  }
  return formatBulanTahun(selectedMonthKey.value)
})

const isCurrentMonthSelected = computed(
  () => periodMode.value === 'month' && selectedMonthKey.value === currentMonthKey.value
)

const stepPeriod = (delta) => {
  if (periodMode.value === 'year') {
    const nextYear = Number(selectedMonthKey.value.slice(0, 4)) + delta
    selectedMonthKey.value = `${nextYear}-${selectedMonthKey.value.slice(5, 7)}`
    return
  }
  if (periodMode.value === 'custom') {
    periodMode.value = 'month'
  }
  selectedMonthKey.value = shiftMonthKey(selectedMonthKey.value, delta)
}

const jumpToThisMonth = () => {
  periodMode.value = 'month'
  selectedMonthKey.value = currentMonthKey.value
  periodPickerOpen.value = false
}

const summary = computed(() =>
  computeSummaryMetrics({
    accounts: props.accounts,
    accountBalances: props.accountBalances,
    receivables: props.receivables,
    debts: props.debts,
    transactions: props.transactions,
    startDate: dateRange.value.startDate,
    endDate: dateRange.value.endDate
  })
)

const breakdown = computed(() =>
  computeCategoryBreakdown({
    transactions: props.transactions,
    transactionItems: props.transactionItems,
    categories: props.categories,
    type: breakdownType.value,
    startDate: dateRange.value.startDate,
    endDate: dateRange.value.endDate
  })
)

const breakdownTotal = computed(() =>
  breakdown.value.reduce((sum, item) => sum + item.total, 0)
)

const donutSegments = computed(() => {
  const total = breakdownTotal.value
  if (total <= 0) return []
  let cumulative = 0
  return breakdown.value.map((row) => {
    const ratio = row.total / total
    const dash = ratio * DONUT_CIRCUMFERENCE
    const offset = -cumulative * DONUT_CIRCUMFERENCE
    cumulative += ratio
    return {
      ...row,
      pct: Math.round(ratio * 100),
      dashArray: `${dash} ${DONUT_CIRCUMFERENCE - dash}`,
      dashOffset: offset
    }
  })
})

const currentMonthExpenseBreakdown = computed(() =>
  computeCategoryBreakdown({
    transactions: props.transactions,
    transactionItems: props.transactionItems,
    categories: props.categories,
    type: 'expense',
    startDate: `${currentMonthKey.value}-01`,
    endDate: getMonthEndDate(currentMonthKey.value)
  })
)

const monthlyStatements = computed(() =>
  computeMonthlyBalanceStatement({
    accounts: props.accounts,
    transactions: props.transactions,
    endMonthKey: currentMonthKey.value,
    months: 12
  })
)

const monthlyTrend = computed(() =>
  computeMonthlyTrend({
    transactions: props.transactions,
    months: 6,
    endMonthKey: currentMonthKey.value
  })
)

const selectedTrendRow = computed(
  () =>
    monthlyTrend.value.find((m) => m.monthKey === selectedTrendMonth.value) ||
    monthlyTrend.value[monthlyTrend.value.length - 1] ||
    null
)

const maxTrendValue = computed(() => {
  let max = 1
  for (const row of monthlyTrend.value) {
    if (row.income > max) max = row.income
    if (row.expense > max) max = row.expense
  }
  return max
})

const openCategorySheet = (row) => {
  selectedCategoryRow.value = {
    ...row,
    type: breakdownType.value,
    startDate: dateRange.value.startDate,
    endDate: dateRange.value.endDate
  }
  visibleCategoryCount.value = CATEGORY_HISTORY_PAGE_SIZE
}

const categoryHistoryItems = computed(() => {
  const target = selectedCategoryRow.value
  if (!target) return []

  const itemsByTx = new Map()
  for (const item of props.transactionItems) {
    if (!itemsByTx.has(item.transaction_id)) itemsByTx.set(item.transaction_id, [])
    itemsByTx.get(item.transaction_id).push(item)
  }

  const results = []
  for (const tx of props.transactions) {
    if (tx.deleted_at || tx.type !== target.type) continue
    const d = String(tx.transaction_date || '').slice(0, 10)
    if (target.startDate && d < target.startDate) continue
    if (target.endDate && d > target.endDate) continue

    const txItems = itemsByTx.get(tx.id) || []
    const matched = txItems.filter((i) => i.category_id === target.categoryId)
    if (matched.length === 0) continue

    const matchedSum = matched.reduce((s, i) => s + (Number(i.amount) || 0), 0)
    results.push({
      id: tx.id,
      title: tx.title,
      date: tx.transaction_date,
      accountName: accountsMap.value.get(tx.account_id)?.name || '',
      amount: matchedSum,
      isMultiItem: txItems.length > 1
    })
  }

  return results.sort((a, b) => String(b.date).localeCompare(String(a.date)))
})

const visibleCategoryHistory = computed(() =>
  categoryHistoryItems.value.slice(0, visibleCategoryCount.value)
)

const remainingCategoryCount = computed(() =>
  Math.max(0, categoryHistoryItems.value.length - visibleCategoryHistory.value.length)
)

const loadMoreCategoryHistory = () => {
  if (remainingCategoryCount.value <= 0) return
  visibleCategoryCount.value += CATEGORY_HISTORY_PAGE_SIZE
}

const handleCategoryScroll = (event) => {
  const el = event?.target
  if (!el || remainingCategoryCount.value <= 0) return
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) {
    loadMoreCategoryHistory()
  }
}

const tabItems = [
  { id: 'summary', label: 'Ringkasan' },
  { id: 'monthly', label: 'Bulanan' },
  { id: 'budgets', label: 'Anggaran' }
]
</script>

<template>
  <div class="space-y-4" :class="reportTab === 'summary' ? 'pb-16' : 'pb-4'">
    <!-- TAB 1: RINGKASAN (Info murni di atas, semua kontrol floating di bawah) -->
    <template v-if="reportTab === 'summary'">
      <!-- Header Info seragam dengan Akun & Utang -->
      <div>
        <h2 class="text-base font-bold text-[#0B2545]">Laporan Keuangan</h2>
        <p class="text-xs text-[#4B647D]">Ringkasan arus kas &middot; {{ periodLabel }}</p>
      </div>

      <!-- Ringkasan 3 Kolom Sejajar (kartu putih, Hero Card Navy tetap khusus Transaksi) -->
      <div class="card-elevated rounded-2xl grid grid-cols-3 divide-x divide-[#E6F0F8] text-center py-3 px-1">
        <div class="px-1.5 min-w-0">
          <p class="text-[11px] font-medium text-[#4B647D]">Masuk</p>
          <p class="text-xs sm:text-sm font-bold tabular-nums text-[#0B7A4B] mt-0.5 break-words">
            {{ formatRupiah(summary.periodIncome) }}
          </p>
        </div>
        <div class="px-1.5 min-w-0">
          <p class="text-[11px] font-medium text-[#4B647D]">Keluar</p>
          <p class="text-xs sm:text-sm font-bold tabular-nums text-[#C41E3A] mt-0.5 break-words">
            {{ formatRupiah(summary.periodExpense) }}
          </p>
        </div>
        <div class="px-1.5 min-w-0">
          <p class="text-[11px] font-medium text-[#4B647D]">Selisih</p>
          <p
            class="text-xs sm:text-sm font-bold tabular-nums mt-0.5 break-words"
            :class="summary.netCashFlow >= 0 ? 'text-[#0A4D7A]' : 'text-[#C41E3A]'"
          >
            {{ formatRupiah(summary.netCashFlow, { withSign: true }) }}
          </p>
        </div>
      </div>

      <!-- Donut Chart SVG + Rincian Kategori (tanpa toggle kontrol di atas) -->
      <section class="card-elevated rounded-2xl p-4 space-y-3.5">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-[#0B2545]">
            Rincian {{ breakdownType === 'expense' ? 'Pengeluaran' : 'Pemasukan' }}
          </h2>
          <span class="text-[11px] font-medium text-[#56708A]">{{ periodLabel }}</span>
        </div>

        <div v-if="breakdown.length === 0" class="py-4 text-center space-y-2.5">
          <button
            type="button"
            class="mx-auto w-44 h-44 rounded-full border-[20px] border-[#E6F0F8] flex flex-col items-center justify-center text-center px-3 hover:bg-[#F2F7FB] active:scale-95 transition-all"
            :aria-label="`Ganti grafik ke ${breakdownType === 'expense' ? 'pemasukan' : 'pengeluaran'}`"
            @click="breakdownType = breakdownType === 'expense' ? 'income' : 'expense'"
          >
            <span class="text-[10px] font-semibold text-[#56708A] uppercase tracking-wide">
              {{ breakdownType === 'expense' ? 'Total Keluar' : 'Total Masuk' }}
            </span>
            <span
              class="text-sm font-bold tabular-nums mt-0.5"
              :class="breakdownType === 'expense' ? 'text-[#C41E3A]' : 'text-[#0B7A4B]'"
            >
              {{ formatRupiah(0) }}
            </span>
          </button>
          <p class="text-xs text-[#56708A]">
            Belum ada transaksi {{ breakdownType === 'expense' ? 'pengeluaran' : 'pemasukan' }} pada periode ini.
          </p>
          <button
            type="button"
            class="text-[11px] font-semibold text-[#0A4D7A] hover:underline"
            @click="breakdownType = breakdownType === 'expense' ? 'income' : 'expense'"
          >
            Ketuk grafik untuk ganti ke {{ breakdownType === 'expense' ? 'Pemasukan' : 'Pengeluaran' }}
          </button>
        </div>

        <template v-else>
          <!-- Donut Chart SVG Ringan (ketuk area grafik untuk ganti Keluar ↔ Masuk) -->
          <div class="flex flex-col items-center gap-2 py-1">
            <button
              type="button"
              class="relative w-48 h-48 rounded-full flex items-center justify-center hover:bg-[#F2F7FB]/60 active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-[#2B8CE8] focus-visible:outline-offset-2"
              :aria-label="`Ganti grafik ke ${breakdownType === 'expense' ? 'pemasukan' : 'pengeluaran'}`"
              @click="breakdownType = breakdownType === 'expense' ? 'income' : 'expense'"
            >
              <svg
                viewBox="0 0 180 180"
                class="w-44 h-44 -rotate-90 pointer-events-none"
                role="img"
                :aria-label="`Grafik donut ${breakdownType === 'expense' ? 'pengeluaran' : 'pemasukan'} per kategori`"
              >
                <circle
                  cx="90"
                  cy="90"
                  :r="DONUT_RADIUS"
                  fill="none"
                  stroke="#E6F0F8"
                  stroke-width="24"
                />
                <circle
                  v-for="seg in donutSegments"
                  :key="seg.categoryId"
                  cx="90"
                  cy="90"
                  :r="DONUT_RADIUS"
                  fill="none"
                  :stroke="seg.color"
                  stroke-width="24"
                  :stroke-dasharray="seg.dashArray"
                  :stroke-dashoffset="seg.dashOffset"
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-8">
                <span class="text-[10px] font-semibold text-[#56708A] uppercase tracking-wide">
                  {{ breakdownType === 'expense' ? 'Total Keluar' : 'Total Masuk' }}
                </span>
                <span
                  class="text-sm font-bold tabular-nums mt-0.5 leading-tight break-all"
                  :class="breakdownType === 'expense' ? 'text-[#C41E3A]' : 'text-[#0B7A4B]'"
                >
                  {{ formatRupiah(breakdownTotal) }}
                </span>
              </div>
            </button>

            <button
              type="button"
              class="text-[11px] font-medium text-[#56708A] hover:text-[#0A4D7A] transition-colors"
              @click="breakdownType = breakdownType === 'expense' ? 'income' : 'expense'"
            >
              Ketuk grafik untuk ganti ke
              <strong class="font-semibold text-[#0A4D7A]">
                {{ breakdownType === 'expense' ? 'Pemasukan' : 'Pengeluaran' }}
              </strong>
            </button>
          </div>

          <!-- Daftar Persentase & Nominal Kategori (tap untuk rincian transaksi) -->
          <div class="divide-y divide-[#E6F0F8]">
            <button
              v-for="row in donutSegments"
              :key="row.categoryId"
              type="button"
              class="w-full py-2.5 px-1 text-left hover:bg-[#F2F7FB] rounded-xl transition-colors flex items-center justify-between gap-2.5"
              @click="openCategorySheet(row)"
            >
              <div class="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  class="min-w-10 px-1.5 py-0.5 rounded-md text-[10px] font-bold text-white text-center tabular-nums shrink-0"
                  :style="{ backgroundColor: row.color }"
                >
                  {{ row.pct }}%
                </span>
                <span class="text-xs font-semibold text-[#0B2545] truncate">{{ row.name }}</span>
              </div>
              <span class="text-xs font-bold tabular-nums text-[#0B2545] inline-flex items-center gap-1 shrink-0">
                <span>{{ formatRupiah(row.total) }}</span>
                <ChevronRight class="w-3.5 h-3.5 text-[#748DA6]" aria-hidden="true" />
              </span>
            </button>
          </div>
        </template>
      </section>

      <!-- 6-Month Trend -->
      <section class="card-elevated rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-[#0B2545]">Tren 6 Bulan Terakhir</h2>
          <div class="flex items-center gap-3 text-[10px] font-semibold">
            <span class="flex items-center gap-1 text-[#0B7A4B]">
              <span class="w-2 h-2 rounded-full bg-[#0B7A4B]" aria-hidden="true" />Masuk
            </span>
            <span class="flex items-center gap-1 text-[#C41E3A]">
              <span class="w-2 h-2 rounded-full bg-[#C41E3A]" aria-hidden="true" />Keluar
            </span>
          </div>
        </div>

        <div class="grid grid-cols-6 gap-1.5 items-end h-32 pt-2">
          <button
            v-for="m in monthlyTrend"
            :key="m.monthKey"
            type="button"
            class="flex flex-col items-center justify-end h-full gap-1.5 p-1 rounded-xl transition-colors"
            :class="
              selectedTrendRow?.monthKey === m.monthKey
                ? 'bg-[#E8F3FC] ring-1 ring-[#C3D7EA]'
                : 'hover:bg-[#F2F7FB]'
            "
            :aria-label="`Lihat detail tren ${formatBulanSingkat(m.monthKey)} ${m.monthKey.slice(0, 4)}`"
            @click="selectedTrendMonth = m.monthKey"
          >
            <div class="w-full flex items-end justify-center gap-1 flex-1">
              <div
                class="w-2.5 rounded-t bg-[#0B7A4B] transition-all"
                :style="{ height: `${m.income > 0 ? Math.max(4, Math.round((m.income / maxTrendValue) * 100)) : 0}%` }"
              />
              <div
                class="w-2.5 rounded-t bg-[#C41E3A] transition-all"
                :style="{ height: `${m.expense > 0 ? Math.max(4, Math.round((m.expense / maxTrendValue) * 100)) : 0}%` }"
              />
            </div>
            <span class="text-[10px] font-semibold text-[#4B647D]">
              {{ formatBulanSingkat(m.monthKey) }}
            </span>
          </button>
        </div>

        <div
          v-if="selectedTrendRow"
          aria-live="polite"
          class="p-3 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] space-y-2 text-[11px]"
        >
          <p class="font-semibold text-[#4B647D]">
            {{ formatBulanSingkat(selectedTrendRow.monthKey) }} {{ selectedTrendRow.monthKey.slice(0, 4) }}
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
            <div class="flex items-center justify-between sm:block">
              <p class="font-bold text-[#4B647D]">Masuk</p>
              <p class="font-bold tabular-nums text-[#0B7A4B] break-words">
                {{ formatRupiah(selectedTrendRow.income) }}
              </p>
            </div>
            <div class="flex items-center justify-between sm:block">
              <p class="font-bold text-[#4B647D]">Keluar</p>
              <p class="font-bold tabular-nums text-[#C41E3A] break-words">
                {{ formatRupiah(selectedTrendRow.expense) }}
              </p>
            </div>
            <div class="flex items-center justify-between sm:block">
              <p class="font-bold text-[#4B647D]">Selisih</p>
              <p
                class="font-bold tabular-nums break-words"
                :class="
                  selectedTrendRow.income - selectedTrendRow.expense >= 0
                    ? 'text-[#0A4D7A]'
                    : 'text-[#C41E3A]'
                "
              >
                {{ formatRupiah(selectedTrendRow.income - selectedTrendRow.expense, { withSign: true }) }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </template>

    <!-- TAB 2: BULANAN (Rekap Arus Saldo Bulanan) -->
    <template v-else-if="reportTab === 'monthly'">
      <div>
        <h2 class="text-base font-bold text-[#0B2545]">Rekap Bulanan</h2>
        <p class="text-xs text-[#4B647D]">Arus saldo awal hingga saldo akhir tiap bulan</p>
      </div>
      <div class="space-y-3">
        <article
          v-for="stmt in monthlyStatements"
          :key="stmt.monthKey"
          class="card-elevated rounded-2xl p-4 space-y-2.5"
        >
          <div class="flex items-center justify-between pb-2 border-b border-[#E6F0F8]">
            <h3 class="text-sm font-bold text-[#0B2545]">
              {{ formatBulanTahun(stmt.monthKey) }}
            </h3>
            <span class="text-[11px] font-medium text-[#56708A]">
              01 – {{ getMonthEndDate(stmt.monthKey).slice(8, 10) }} {{ formatBulanSingkat(stmt.monthKey) }}
            </span>
          </div>

          <div class="space-y-1.5 text-xs">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[#4B647D]">Saldo Awal</span>
              <span class="font-semibold tabular-nums text-[#0B2545]">
                {{ formatRupiah(stmt.startBalance) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[#4B647D]">Pemasukan</span>
              <span class="font-bold tabular-nums text-[#0B7A4B]">
                +{{ formatRupiah(stmt.income) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[#4B647D]">Pengeluaran</span>
              <span class="font-bold tabular-nums text-[#C41E3A]">
                -{{ formatRupiah(stmt.expense) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[#4B647D]">Selisih</span>
              <span
                class="font-bold tabular-nums"
                :class="stmt.netCashFlow >= 0 ? 'text-[#0A4D7A]' : 'text-[#C41E3A]'"
              >
                {{ formatRupiah(stmt.netCashFlow, { withSign: true }) }}
              </span>
            </div>
            <div v-if="stmt.correction !== 0" class="flex items-center justify-between gap-2">
              <span class="text-[#4B647D]">Penyesuaian Saldo</span>
              <span
                class="font-semibold tabular-nums"
                :class="stmt.correction >= 0 ? 'text-[#0B7A4B]' : 'text-[#945D00]'"
              >
                {{ formatRupiah(stmt.correction, { withSign: true }) }}
              </span>
            </div>
            <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#E6F0F8]">
              <span class="font-bold text-[#0B2545]">Saldo Akhir</span>
              <span class="text-sm font-bold tabular-nums text-[#0A4D7A]">
                {{ formatRupiah(stmt.endBalance) }}
              </span>
            </div>
          </div>
        </article>
      </div>
    </template>

    <!-- TAB 3: ANGGARAN -->
    <BudgetsView
      v-else
      ref="budgetsViewRef"
      :budgets="budgets"
      :categories="categories"
      :expense-breakdown="currentMonthExpenseBreakdown"
      :show-floating-fab="false"
      @upsert="(e) => emit('upsert-budget', e)"
      @delete="(id) => emit('delete-budget', id)"
    />

    <!-- Floating Controls Dock di bawah (Prinsip UX: info di atas, semua tombol/tab di bawah) -->
    <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
      <div class="max-w-3xl mx-auto px-4 space-y-2">
        <!-- Popover Pilih Periode (khusus Ringkasan) -->
        <Transition name="collapse-fade">
          <div
            v-if="reportTab === 'summary' && periodPickerOpen"
            class="pointer-events-auto bg-white border border-[#D5E2EE] rounded-2xl p-3.5 shadow-xl space-y-2.5"
          >
            <div class="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                class="min-h-10 rounded-xl text-xs font-semibold transition-colors"
                :class="
                  isCurrentMonthSelected
                    ? 'bg-[#0A4D7A] text-white'
                    : 'bg-[#E8F3FC] text-[#0A4D7A]'
                "
                @click="jumpToThisMonth"
              >
                Bulan Ini
              </button>
              <button
                type="button"
                class="min-h-10 rounded-xl text-xs font-semibold transition-colors"
                :class="
                  periodMode === 'year'
                    ? 'bg-[#0A4D7A] text-white'
                    : 'bg-[#E8F3FC] text-[#0A4D7A]'
                "
                @click="periodMode = 'year'; periodPickerOpen = false"
              >
                Tahun Ini
              </button>
              <button
                type="button"
                class="min-h-10 rounded-xl text-xs font-semibold transition-colors"
                :class="
                  periodMode === 'custom'
                    ? 'bg-[#0A4D7A] text-white'
                    : 'bg-[#E8F3FC] text-[#0A4D7A]'
                "
                @click="periodMode = 'custom'"
              >
                Kustom
              </button>
            </div>

            <div v-if="periodMode === 'custom'" class="grid grid-cols-2 gap-2 pt-0.5">
              <input
                v-model="customStart"
                type="date"
                aria-label="Tanggal mulai laporan"
                class="w-full min-w-0 min-h-10 px-2.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-xs text-[#0B2545]"
              />
              <input
                v-model="customEnd"
                type="date"
                aria-label="Tanggal akhir laporan"
                class="w-full min-w-0 min-h-10 px-2.5 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-xs text-[#0B2545]"
              />
            </div>

            <div class="flex justify-end">
              <button
                type="button"
                class="text-xs font-semibold text-[#4B647D] hover:text-[#0B2545]"
                @click="periodPickerOpen = false"
              >
                Tutup
              </button>
            </div>
          </div>
        </Transition>

        <!-- Baris atas dock (khusus Ringkasan): Slider Periode global lebar penuh -->
        <div
          v-if="reportTab === 'summary'"
          role="group"
          aria-label="Navigasi periode laporan"
          class="pointer-events-auto h-11 px-1 rounded-full bg-white/95 backdrop-blur-md border border-[#D5E2EE] shadow-md shadow-[#0B2545]/10 flex items-center justify-between gap-1"
        >
          <button
            type="button"
            class="min-h-9 min-w-9 rounded-full flex items-center justify-center text-[#0A4D7A] hover:bg-[#E8F3FC] shrink-0"
            aria-label="Periode sebelumnya"
            @click="stepPeriod(-1)"
          >
            <ChevronLeft class="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            class="flex-1 min-w-0 min-h-9 px-2 rounded-full flex items-center justify-center gap-1.5 text-sm font-bold text-[#0B2545] hover:bg-[#E8F3FC] transition-colors"
            :aria-label="`Pilih periode: ${periodLabel}`"
            :aria-expanded="periodPickerOpen"
            @click="periodPickerOpen = !periodPickerOpen"
          >
            <Calendar class="w-4 h-4 text-[#2B8CE8] shrink-0" aria-hidden="true" />
            <span class="truncate">{{ periodLabel }}</span>
            <span
              v-if="isCurrentMonthSelected"
              class="w-1.5 h-1.5 rounded-full bg-[#F5B82E] shrink-0"
              title="Bulan ini"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            class="min-h-9 min-w-9 rounded-full flex items-center justify-center text-[#0A4D7A] hover:bg-[#E8F3FC] shrink-0"
            aria-label="Periode berikutnya"
            @click="stepPeriod(1)"
          >
            <ChevronRight class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <!-- Baris bawah dock: 3 Tab Floating + FAB (+) khusus Anggaran -->
        <div class="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="Menu laporan"
            class="pointer-events-auto flex-1 min-w-0 h-12 p-1 rounded-full bg-white/95 backdrop-blur-md border border-[#D5E2EE] shadow-lg shadow-[#0B2545]/12 grid grid-cols-3 gap-0.5"
          >
            <button
              v-for="tab in tabItems"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="reportTab === tab.id"
              class="rounded-full text-xs font-bold transition-colors truncate px-1"
              :class="
                reportTab === tab.id
                  ? 'bg-[#0A4D7A] text-white shadow-xs'
                  : 'text-[#4B647D] hover:text-[#0B2545]'
              "
              @click="reportTab = tab.id; periodPickerOpen = false"
            >
              {{ tab.label }}
            </button>
          </div>

          <button
            v-if="reportTab === 'budgets'"
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
            aria-label="Atur anggaran baru"
            @click="budgetsViewRef?.openForm()"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <!-- Bottom Sheet Rincian Kategori (Setengah Layar, Scrollable & Lazy Load) -->
    <Transition name="sheet-modal">
      <div
        v-if="selectedCategoryRow"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        :aria-label="`Rincian kategori ${selectedCategoryRow.name}`"
        @click.self="selectedCategoryRow = null"
      >
        <div class="modal-panel w-full sm:max-w-md h-[62dvh] max-h-[65dvh] sm:h-[70dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 pt-3.5 pb-3 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <div class="min-w-0 flex-1">
              <p class="text-[11px] font-medium text-[#4B647D] truncate">
                {{ selectedCategoryRow.type === 'expense' ? 'Pengeluaran' : 'Pemasukan' }} &middot; {{ periodLabel }}
              </p>
              <div class="flex items-baseline justify-between gap-2 mt-0.5">
                <h3 class="text-base font-bold text-[#0B2545] flex items-center gap-2 truncate">
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: selectedCategoryRow.color }"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ selectedCategoryRow.name }}</span>
                </h3>
                <span
                  class="text-base font-bold tabular-nums shrink-0"
                  :class="selectedCategoryRow.type === 'expense' ? 'text-[#C41E3A]' : 'text-[#0B7A4B]'"
                >
                  {{ formatRupiah(selectedCategoryRow.total) }}
                </span>
              </div>
            </div>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8] shrink-0"
              aria-label="Tutup rincian kategori"
              @click="selectedCategoryRow = null"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div
            class="flex-1 min-h-0 overflow-y-auto safe-bottom-sheet"
            @scroll="handleCategoryScroll"
          >
            <div v-if="categoryHistoryItems.length === 0" class="py-10 px-4 text-center text-xs text-[#56708A]">
              Tidak ada transaksi pada kategori ini.
            </div>

            <div v-else class="divide-y divide-[#E6F0F8]">
              <div
                v-for="item in visibleCategoryHistory"
                :key="item.id"
                class="px-4 py-2.5 flex items-center justify-between gap-2.5"
              >
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    :class="
                      selectedCategoryRow.type === 'expense'
                        ? 'bg-[#FCEBEF] text-[#C41E3A]'
                        : 'bg-[#E6F6EE] text-[#0B7A4B]'
                    "
                    aria-hidden="true"
                  >
                    <ArrowUpRight v-if="selectedCategoryRow.type === 'expense'" class="w-4 h-4" />
                    <ArrowDownLeft v-else class="w-4 h-4" />
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-[#0B2545] truncate">
                      {{ item.title }}
                      <span v-if="item.isMultiItem" class="text-[10px] font-normal text-[#56708A]">(Multi-item)</span>
                    </p>
                    <p class="text-[11px] text-[#56708A] truncate">
                      {{ formatTanggalSingkat(item.date) }}
                      <template v-if="item.accountName"> &middot; {{ item.accountName }}</template>
                    </p>
                  </div>
                </div>
                <span
                  class="text-xs font-bold tabular-nums shrink-0 whitespace-nowrap"
                  :class="selectedCategoryRow.type === 'expense' ? 'text-[#C41E3A]' : 'text-[#0B7A4B]'"
                >
                  {{ selectedCategoryRow.type === 'expense' ? '-' : '+' }}{{ formatRupiah(item.amount) }}
                </span>
              </div>

              <div v-if="remainingCategoryCount > 0" class="p-3 text-center">
                <button
                  type="button"
                  class="min-h-9 px-4 rounded-full bg-[#E8F3FC] hover:bg-[#D5E2EE] text-[11px] font-semibold text-[#0A4D7A]"
                  @click="loadMoreCategoryHistory"
                >
                  Muat lebih banyak ({{ remainingCategoryCount }} tersisa)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
