<script setup>
import { ref, computed } from 'vue'
import { Plus, Pencil, Trash2, X } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import FloatingDockPortal from './FloatingDockPortal.vue'
import { formatRupiah, formatBulanTahun } from '../utils/format.js'
import { useClock } from '../composables/useClock.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  budgets: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] },
  expenseBreakdown: { type: Array, default: () => [] },
  showFloatingFab: { type: Boolean, default: true }
})

const emit = defineEmits(['upsert', 'delete'])

const { currentMonthKey } = useClock()
const showForm = ref(false)
const categoryId = ref('')
const limitAmount = ref(0)
const errorMsg = ref('')
const editingBudgetCatId = ref(null)

const closeForm = () => {
  showForm.value = false
  editingBudgetCatId.value = null
}

useModalBehavior(
  () => showForm.value,
  closeForm
)

const expenseCategories = computed(() =>
  props.categories.filter(
    (c) =>
      c.type === 'expense' &&
      !c.system_key &&
      (c.is_active || c.id === editingBudgetCatId.value)
  )
)

const categoriesMap = computed(() => new Map(props.categories.map((c) => [c.id, c])))

const spentByCategory = computed(() => {
  const map = new Map()
  for (const row of props.expenseBreakdown) {
    map.set(row.categoryId, row.total)
  }
  return map
})

const childIdsByParent = computed(() => {
  const map = new Map()
  for (const cat of props.categories) {
    if (!cat.parent_id || cat.type !== 'expense') continue
    if (!map.has(cat.parent_id)) map.set(cat.parent_id, [])
    map.get(cat.parent_id).push(cat.id)
  }
  return map
})

const currentBudgets = computed(() =>
  props.budgets
    .filter((b) => b.month_key === currentMonthKey.value)
    .map((b) => {
      const childIds = childIdsByParent.value.get(b.category_id) || []
      const spent =
        (spentByCategory.value.get(b.category_id) || 0) +
        childIds.reduce((sum, childId) => sum + (spentByCategory.value.get(childId) || 0), 0)
      const safeLimit = b.limit_amount > 0 ? b.limit_amount : 0
      const rawPct = safeLimit > 0 ? Math.round((spent / safeLimit) * 100) : 0
      const pct = Math.min(100, rawPct)
      const isOver = safeLimit > 0 && spent > safeLimit
      const isWarning = safeLimit > 0 && rawPct >= 80 && spent <= safeLimit
      const cat = categoriesMap.value.get(b.category_id)
      return {
        ...b,
        categoryName: cat ? `${cat.name}${cat.is_active ? '' : ' (Diarsipkan)'}` : 'Kategori',
        spent,
        pct,
        rawPct,
        isOver,
        isWarning,
        statusLabel: isOver ? 'Melebihi' : isWarning ? 'Hampir habis' : 'Aman'
      }
    })
)

const openForm = () => {
  editingBudgetCatId.value = null
  categoryId.value = expenseCategories.value[0]?.id || ''
  limitAmount.value = 0
  errorMsg.value = ''
  showForm.value = true
}

const openEdit = (budget) => {
  editingBudgetCatId.value = budget.category_id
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
      closeForm()
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal menyimpan anggaran.'
    }
  })
}

defineExpose({ openForm })
</script>

<template>
  <div class="space-y-4">
    <!-- Header Info Murni (tanpa tombol kontrol di atas) -->
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Anggaran {{ formatBulanTahun(currentMonthKey) }}</h2>
      <p class="text-xs text-[#4B647D]">Pantau batas pengeluaran per kategori (termasuk subkategori)</p>
    </div>

    <div
      v-if="currentBudgets.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-[#4B647D]"
    >
      Belum ada anggaran diatur untuk bulan ini. Tekan tombol + di kanan bawah untuk menambahkan.
    </div>

    <div v-else class="space-y-2.5">
      <article
        v-for="b in currentBudgets"
        :key="b.id"
        class="card-elevated rounded-2xl p-4 space-y-2.5"
      >
        <div class="flex items-start justify-between gap-2 text-xs">
          <div class="min-w-0 space-y-0.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <h3 class="font-bold text-[#0B2545] break-words">{{ b.categoryName }}</h3>
              <span
                class="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                :class="
                  b.isOver
                    ? 'bg-[#FCEBEF] text-[#C41E3A]'
                    : b.isWarning
                      ? 'bg-[#FEF6E4] text-[#945D00]'
                      : 'bg-[#E8F3FC] text-[#0E5A9C]'
                "
              >
                {{ b.statusLabel }} &bull; {{ b.rawPct }}%
              </span>
            </div>
            <span
              class="block font-semibold tabular-nums"
              :class="b.isOver ? 'text-[#C41E3A]' : b.isWarning ? 'text-[#945D00]' : 'text-[#0A4D7A]'"
            >
              {{ formatRupiah(b.spent) }} / {{ formatRupiah(b.limit_amount) }}
            </span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-[#4B647D] hover:bg-[#E8F3FC] flex items-center justify-center"
              :aria-label="`Edit anggaran ${b.categoryName}`"
              @click="openEdit(b)"
            >
              <Pencil class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-[#4B647D] hover:bg-[#FCEBEF] hover:text-[#C41E3A] flex items-center justify-center"
              :aria-label="`Hapus anggaran ${b.categoryName}`"
              @click="emit('delete', b.id)"
            >
              <Trash2 class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div
          role="progressbar"
          :aria-label="`Progres anggaran ${b.categoryName}`"
          :aria-valuenow="b.rawPct"
          aria-valuemin="0"
          aria-valuemax="100"
          class="w-full h-2.5 rounded-full bg-[#E6F0F8] overflow-hidden"
        >
          <div
            class="h-full rounded-full transition-all"
            :class="b.isOver ? 'bg-[#C41E3A]' : b.isWarning ? 'bg-[#F5B82E]' : 'bg-[#2B8CE8]'"
            :style="{ width: `${b.pct}%` }"
          />
        </div>
      </article>
    </div>

    <!-- Floating FAB (+) kanan bawah saat dibuka mandiri di Lainnya -> Anggaran -->
    <FloatingDockPortal v-if="showFloatingFab">
      <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
        <div class="max-w-3xl mx-auto px-4 flex justify-end">
          <button
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
            aria-label="Atur anggaran baru"
            @click="openForm"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </FloatingDockPortal>

    <!-- Bottom Sheet Atur / Edit Anggaran -->
    <Transition name="sheet-modal">
      <div
        v-if="showForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-label="Atur anggaran"
        @click.self="closeForm"
      >
        <div class="modal-panel w-full sm:max-w-md max-h-[85dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545]">
              {{ editingBudgetCatId ? 'Edit Anggaran' : 'Atur Anggaran' }}
            </h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8]"
              aria-label="Tutup form anggaran"
              @click="closeForm"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form
            id="cataty-budget-form"
            class="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5"
            @submit.prevent="handleSave"
          >
            <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
              {{ errorMsg }}
            </div>
            <div class="space-y-1">
              <label for="budget-cat" class="block text-[11px] font-semibold text-[#4B647D]">Kategori Pengeluaran</label>
              <select
                id="budget-cat"
                v-model="categoryId"
                required
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              >
                <option v-for="cat in expenseCategories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}{{ !cat.is_active ? ' (Diarsipkan)' : '' }}
                </option>
              </select>
            </div>
            <div class="space-y-1">
              <label for="budget-limit" class="block text-[11px] font-semibold text-[#4B647D]">Batas Anggaran</label>
              <CurrencyInput id="budget-limit" v-model="limitAmount" required />
            </div>
          </form>

          <div class="shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-white/95 backdrop-blur-md border-t border-[#E6F0F8] flex items-center justify-end gap-2">
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-[#E6F0F8] text-xs font-semibold text-[#4B647D]"
              @click="closeForm"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-budget-form"
              class="h-11 px-5 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold shadow-md shadow-[#0A4D7A]/25"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
