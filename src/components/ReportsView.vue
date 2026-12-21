<script setup>
import { ref, computed, watch } from 'vue'
import { ChevronRight } from '@lucide/vue'
import { formatRupiah, getMonthEndDate, formatBulanSingkat } from '../utils/format.js'
import { useClock } from '../composables/useClock.js'
import {
  computeSummaryMetrics,
  computeCategoryBreakdown,
  computeMonthlyTrend
} from '../utils/ledgerEngine.js'
import BudgetsView from './BudgetsView.vue'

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
const reportTab = ref('summary') // 'summary' | 'budgets'
const periodPreset = ref('this_month') // 'this_month' | 'last_month' | 'this_year' | 'custom'
const breakdownType = ref('expense')

const customStart = ref(`${currentMonthKey.value}-01`)
const customEnd = ref(getMonthEndDate(currentMonthKey.value))
const selectedTrendMonth = ref(currentMonthKey.value)

watch(currentMonthKey, (nextKey, prevKey) => {
  if (customStart.value === `${prevKey}-01`) {
    customStart.value = `${nextKey}-01`
    customEnd.value = getMonthEndDate(nextKey)
  }
  if (selectedTrendMonth.value === prevKey) {
    selectedTrendMonth.value = nextKey
  }
})

const dateRange = computed(() => {
  const activeKey = currentMonthKey.value
  const [y, m] = activeKey.split('-').map(Number)
  if (periodPreset.value === 'this_month') {
    return { startDate: `${activeKey}-01`, endDate: getMonthEndDate(activeKey) }
  }
  if (periodPreset.value === 'last_month') {
    const prev = new Date(Date.UTC(y, m - 2, 1))
    const prevKey = prev.toISOString().slice(0, 7)
    return { startDate: `${prevKey}-01`, endDate: getMonthEndDate(prevKey) }
  }
  if (periodPreset.value === 'this_year') {
    return { startDate: `${y}-01-01`, endDate: `${y}-12-31` }
  }
  return { startDate: customStart.value, endDate: customEnd.value }
})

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
</script>

<template>
  <div class="space-y-4">
    <!-- Top Switch: Laporan vs Anggaran -->
    <div class="grid grid-cols-2 gap-1.5 p-1 bg-sky-50 border border-sky-100 rounded-xl">
      <button
        type="button"
        class="min-h-10 rounded-lg text-xs font-semibold transition-colors"
        :class="reportTab === 'summary' ? 'bg-sky-700 text-white' : 'text-slate-600'"
        @click="reportTab = 'summary'"
      >
        Laporan Keuangan
      </button>
      <button
        type="button"
        class="min-h-10 rounded-lg text-xs font-semibold transition-colors"
        :class="reportTab === 'budgets' ? 'bg-sky-700 text-white' : 'text-slate-600'"
        @click="reportTab = 'budgets'"
      >
        Anggaran (Budget)
      </button>
    </div>

    <template v-if="reportTab === 'summary'">
      <!-- Period Selector -->
      <div class="bg-white border border-sky-100 rounded-2xl p-3 space-y-2.5">
        <div class="grid grid-cols-4 gap-1.5">
          <button
            v-for="preset in [
              { id: 'this_month', label: 'Bulan Ini' },
              { id: 'last_month', label: 'Bulan Lalu' },
              { id: 'this_year', label: 'Tahun Ini' },
              { id: 'custom', label: 'Custom' }
            ]"
            :key="preset.id"
            type="button"
            class="min-h-10 px-2 rounded-xl text-[11px] font-semibold transition-colors"
            :class="
              periodPreset === preset.id
                ? 'bg-sky-700 text-white'
                : 'bg-sky-50 text-sky-900 hover:bg-sky-100'
            "
            @click="periodPreset = preset.id"
          >
            {{ preset.label }}
          </button>
        </div>

        <div v-if="periodPreset === 'custom'" class="grid grid-cols-2 gap-2 pt-1">
          <input
            v-model="customStart"
            type="date"
            aria-label="Tanggal mulai laporan"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
          <input
            v-model="customEnd"
            type="date"
            aria-label="Tanggal akhir laporan"
            class="w-full min-w-0 min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
          />
        </div>
      </div>

      <!-- Summary Cards (2 kolom + 1 penuh agar angka jutaan tidak terpotong di 375px) -->
      <div class="space-y-2">
        <div class="grid grid-cols-2 gap-2.5">
          <div class="bg-white border border-sky-100 rounded-2xl p-3.5">
            <p class="text-[11px] font-semibold text-slate-500">Pemasukan</p>
            <p class="text-sm font-bold tabular-nums text-emerald-700 mt-0.5">
              {{ formatRupiah(summary.periodIncome) }}
            </p>
          </div>
          <div class="bg-white border border-sky-100 rounded-2xl p-3.5">
            <p class="text-[11px] font-semibold text-slate-500">Pengeluaran</p>
            <p class="text-sm font-bold tabular-nums text-rose-700 mt-0.5">
              {{ formatRupiah(summary.periodExpense) }}
            </p>
          </div>
        </div>
        <div class="bg-white border border-sky-100 rounded-2xl p-3.5 flex items-center justify-between gap-2">
          <p class="text-xs font-semibold text-slate-600">Arus Kas Bersih</p>
          <p
            class="text-sm font-bold tabular-nums"
            :class="summary.netCashFlow >= 0 ? 'text-sky-700' : 'text-rose-700'"
          >
            {{ formatRupiah(summary.netCashFlow, { withSign: true }) }}
          </p>
        </div>
      </div>

      <!-- Category Breakdown -->
      <section class="bg-white border border-sky-100 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-slate-900">Breakdown Kategori</h2>
          <div class="flex gap-1 bg-sky-50 p-1 rounded-xl">
            <button
              type="button"
              class="min-h-9 px-3 rounded-lg text-[11px] font-semibold"
              :class="breakdownType === 'expense' ? 'bg-sky-700 text-white' : 'text-slate-600'"
              @click="breakdownType = 'expense'"
            >
              Keluar
            </button>
            <button
              type="button"
              class="min-h-9 px-3 rounded-lg text-[11px] font-semibold"
              :class="breakdownType === 'income' ? 'bg-sky-700 text-white' : 'text-slate-600'"
              @click="breakdownType = 'income'"
            >
              Masuk
            </button>
          </div>
        </div>

        <div v-if="breakdown.length === 0" class="py-4 text-center text-xs text-slate-500">
          Belum ada transaksi {{ breakdownType === 'expense' ? 'pengeluaran' : 'pemasukan' }} pada periode ini.
        </div>

        <div v-else class="space-y-2.5">
          <button
            v-for="row in breakdown"
            :key="row.categoryId"
            type="button"
            class="w-[calc(100%+1.25rem)] text-left p-2.5 -mx-2.5 rounded-xl hover:bg-sky-50/70 transition-colors space-y-1.5"
            @click="
              emit('select-category', {
                categoryId: row.categoryId,
                type: breakdownType,
                startDate: dateRange.startDate,
                endDate: dateRange.endDate
              })
            "
          >
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="font-semibold text-slate-900 flex items-center gap-2">
                <span
                  class="w-2.5 h-2.5 rounded-full shrink-0"
                  :style="{ backgroundColor: row.color }"
                  aria-hidden="true"
                />
                <span>{{ row.name }}</span>
              </span>
              <span class="font-bold tabular-nums text-slate-800 flex items-center gap-1">
                <span>
                  {{ formatRupiah(row.total) }}
                  ({{ breakdownTotal > 0 ? Math.round((row.total / breakdownTotal) * 100) : 0 }}%)
                </span>
                <ChevronRight class="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </span>
            </div>
            <div class="w-full h-2 rounded-full bg-sky-50 overflow-hidden">
              <div
                class="h-full rounded-full"
                :style="{
                  width: `${breakdownTotal > 0 ? Math.round((row.total / breakdownTotal) * 100) : 0}%`,
                  backgroundColor: row.color
                }"
              />
            </div>
          </button>
        </div>
      </section>

      <!-- 6-Month Trend -->
      <section class="bg-white border border-sky-100 rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-slate-900">Tren 6 Bulan Terakhir</h2>
          <div class="flex items-center gap-3 text-[10px] font-semibold">
            <span class="flex items-center gap-1 text-emerald-700">
              <span class="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />Masuk
            </span>
            <span class="flex items-center gap-1 text-rose-700">
              <span class="w-2 h-2 rounded-full bg-rose-600" aria-hidden="true" />Keluar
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
                ? 'bg-sky-50 ring-1 ring-sky-200'
                : 'hover:bg-slate-50'
            "
            :aria-label="`Lihat detail tren ${formatBulanSingkat(m.monthKey)} ${m.monthKey.slice(0, 4)}`"
            @click="selectedTrendMonth = m.monthKey"
          >
            <div class="w-full flex items-end justify-center gap-1 flex-1">
              <div
                class="w-2.5 rounded-t bg-emerald-500 transition-all"
                :style="{ height: `${m.income > 0 ? Math.max(4, Math.round((m.income / maxTrendValue) * 100)) : 0}%` }"
              />
              <div
                class="w-2.5 rounded-t bg-rose-500 transition-all"
                :style="{ height: `${m.expense > 0 ? Math.max(4, Math.round((m.expense / maxTrendValue) * 100)) : 0}%` }"
              />
            </div>
            <span class="text-[10px] font-semibold text-slate-700">
              {{ formatBulanSingkat(m.monthKey) }}
            </span>
          </button>
        </div>

        <div
          v-if="selectedTrendRow"
          aria-live="polite"
          class="p-3 rounded-xl bg-sky-50/70 border border-sky-100 space-y-2 text-[11px]"
        >
          <p class="font-semibold text-slate-600">
            {{ formatBulanSingkat(selectedTrendRow.monthKey) }} {{ selectedTrendRow.monthKey.slice(0, 4) }}
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5 sm:gap-2">
            <div class="flex items-center justify-between sm:block">
              <p class="font-bold text-slate-700">Masuk</p>
              <p class="font-bold tabular-nums text-emerald-700 break-words">
                {{ formatRupiah(selectedTrendRow.income) }}
              </p>
            </div>
            <div class="flex items-center justify-between sm:block">
              <p class="font-bold text-slate-700">Keluar</p>
              <p class="font-bold tabular-nums text-rose-700 break-words">
                {{ formatRupiah(selectedTrendRow.expense) }}
              </p>
            </div>
            <div class="flex items-center justify-between sm:block">
              <p class="font-bold text-slate-700">Selisih</p>
              <p
                class="font-bold tabular-nums break-words"
                :class="
                  selectedTrendRow.income - selectedTrendRow.expense >= 0
                    ? 'text-sky-700'
                    : 'text-rose-700'
                "
              >
                {{ formatRupiah(selectedTrendRow.income - selectedTrendRow.expense, { withSign: true }) }}
              </p>
            </div>
          </div>
        </div>
      </section>
    </template>

    <BudgetsView
      v-else
      :budgets="budgets"
      :categories="categories"
      :expense-breakdown="currentMonthExpenseBreakdown"
      @upsert="(e) => emit('upsert-budget', e)"
      @delete="(id) => emit('delete-budget', id)"
    />
  </div>
</template>
