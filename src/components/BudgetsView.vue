<script setup>
import { ref, computed } from 'vue'
import { Plus, Pencil, Trash2 } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah } from '../utils/format.js'
import { useClock } from '../composables/useClock.js'

const props = defineProps({
  budgets: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] },
  expenseBreakdown: { type: Array, default: () => [] }
})

const emit = defineEmits(['upsert', 'delete'])

const { currentMonthKey } = useClock()
const showForm = ref(false)
const categoryId = ref('')
const limitAmount = ref(0)
const errorMsg = ref('')

const expenseCategories = computed(() =>
  props.categories.filter((c) => c.type === 'expense' && c.is_active && !c.system_key)
)

const categoriesMap = computed(() => new Map(props.categories.map((c) => [c.id, c])))

const spentByCategory = computed(() => {
  const map = new Map()
  for (const row of props.expenseBreakdown) {
    map.set(row.categoryId, row.total)
  }
  return map
})

const currentBudgets = computed(() =>
  props.budgets
    .filter((b) => b.month_key === currentMonthKey.value)
    .map((b) => {
      const spent = spentByCategory.value.get(b.category_id) || 0
      const pct = Math.min(100, Math.round((spent / b.limit_amount) * 100))
      return {
        ...b,
        categoryName: categoriesMap.value.get(b.category_id)?.name || 'Kategori',
        spent,
        pct,
        isOver: spent > b.limit_amount,
        isWarning: pct >= 80 && spent <= b.limit_amount
      }
    })
)

const openForm = () => {
  categoryId.value = expenseCategories.value[0]?.id || ''
  limitAmount.value = 0
  errorMsg.value = ''
  showForm.value = true
}

const openEdit = (budget) => {
  categoryId.value = budget.category_id
  limitAmount.value = budget.limit_amount
  errorMsg.value = ''
  showForm.value = true
}

const handleSave = () => {
  errorMsg.value = ''
  emit('upsert', {
    payload: {
      category_id: categoryId.value,
      month_key: currentMonthKey.value,
      limit_amount: limitAmount.value
    },
    onDone: () => {
      showForm.value = false
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal menyimpan anggaran.'
    }
  })
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-base font-bold text-slate-900">Anggaran Bulan {{ currentMonthKey }}</h2>
        <p class="text-xs text-slate-600">Pantau batas pengeluaran per kategori</p>
      </div>
      <button
        type="button"
        class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5"
        @click="openForm"
      >
        <Plus class="w-4 h-4" aria-hidden="true" />
        <span>Atur Budget</span>
      </button>
    </div>

    <form
      v-if="showForm"
      class="bg-white border border-sky-200 rounded-2xl p-4 space-y-3"
      @submit.prevent="handleSave"
    >
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="budget-cat" class="text-xs font-semibold text-slate-700">Kategori Pengeluaran</label>
          <select
            id="budget-cat"
            v-model="categoryId"
            required
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="cat in expenseCategories" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>
        </div>
        <div class="space-y-1">
          <label for="budget-limit" class="text-xs font-semibold text-slate-700">Batas Anggaran</label>
          <CurrencyInput id="budget-limit" v-model="limitAmount" required />
        </div>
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

    <div
      v-if="currentBudgets.length === 0"
      class="bg-white border border-sky-100 rounded-2xl p-6 text-center text-xs text-slate-600"
    >
      Belum ada anggaran diatur untuk bulan ini.
    </div>

    <div v-else class="space-y-2.5">
      <article
        v-for="b in currentBudgets"
        :key="b.id"
        class="bg-white border border-sky-100 rounded-2xl p-4 space-y-2.5"
      >
        <div class="flex items-start justify-between gap-2 text-xs">
          <div class="min-w-0">
            <h3 class="font-bold text-slate-900 break-words">{{ b.categoryName }}</h3>
            <span
              class="font-semibold tabular-nums"
              :class="b.isOver ? 'text-rose-700' : b.isWarning ? 'text-amber-700' : 'text-sky-800'"
            >
              {{ formatRupiah(b.spent) }} / {{ formatRupiah(b.limit_amount) }}
            </span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="min-h-9 min-w-9 rounded-lg text-slate-600 hover:bg-sky-50 flex items-center justify-center"
              :aria-label="`Edit anggaran ${b.categoryName}`"
              @click="openEdit(b)"
            >
              <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-9 min-w-9 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center"
              :aria-label="`Hapus anggaran ${b.categoryName}`"
              @click="emit('delete', b.id)"
            >
              <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div class="w-full h-2.5 rounded-full bg-sky-50 overflow-hidden">
          <div
            class="h-full rounded-full transition-all"
            :class="b.isOver ? 'bg-rose-600' : b.isWarning ? 'bg-amber-500' : 'bg-sky-600'"
            :style="{ width: `${b.pct}%` }"
          />
        </div>
      </article>
    </div>
  </div>
</template>
