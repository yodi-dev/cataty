<script setup>
import { ref, computed, nextTick } from 'vue'
import {
  Plus,
  Trash2,
  Pencil,
  RotateCcw,
  Archive,
  X,
  Check,
  Pipette,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from '@lucide/vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'
import FloatingDockPortal from './FloatingDockPortal.vue'

const CATEGORY_COLOR_PALETTE = [
  { hex: '#0A4D7A', label: 'Navy Cataty' },
  { hex: '#2B8CE8', label: 'Biru Cerah' },
  { hex: '#0E7490', label: 'Toska Gelap' },
  { hex: '#0D9488', label: 'Teal' },
  { hex: '#0B7A4B', label: 'Hijau Emerald' },
  { hex: '#16A34A', label: 'Hijau Daun' },
  { hex: '#65A30D', label: 'Hijau Zaitun' },
  { hex: '#CA8A04', label: 'Kuning Mustar' },
  { hex: '#EA580C', label: 'Oranye' },
  { hex: '#C41E3A', label: 'Merah Crimson' },
  { hex: '#E11D48', label: 'Merah Mawar' },
  { hex: '#BE185D', label: 'Magenta' },
  { hex: '#9333EA', label: 'Ungu' },
  { hex: '#6366F1', label: 'Indigo' },
  { hex: '#475569', label: 'Abu Slate' }
]

const normalizeHex = (val) => String(val || '').trim().toUpperCase()

const CATEGORY_TX_PAGE_SIZE = 15

const props = defineProps({
  categories: { type: Array, default: () => [] },
  transactions: { type: Array, default: () => [] },
  transactionItems: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  budgets: { type: Array, default: () => [] },
  recurringTransactions: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'update', 'delete-or-archive', 'edit-transaction'])

const activeType = ref('expense')
const expandedCatIds = ref(new Set())
const showForm = ref(false)
const editingCat = ref(null)
const name = ref('')
const parentId = ref('')
const color = ref('#0A4D7A')
const errorMsg = ref('')
const deleteSheetCatId = ref(null)
const visibleDeleteTxCount = ref(CATEGORY_TX_PAGE_SIZE)

const isProtectedCategory = (cat) => Boolean(cat?.system_key === 'uncategorized')

const isEditingProtected = computed(() => isProtectedCategory(editingCat.value))

const toggleExpand = (id) => {
  const next = new Set(expandedCatIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedCatIds.value = next
}

const closeForm = () => {
  showForm.value = false
  editingCat.value = null
  errorMsg.value = ''
}

const closeDeleteSheet = () => {
  deleteSheetCatId.value = null
}

useModalBehavior(
  () => Boolean(showForm.value || deleteSheetCatId.value),
  () => {
    if (showForm.value) closeForm()
    else closeDeleteSheet()
  }
)

const activeForType = computed(() =>
  props.categories.filter((c) => c.type === activeType.value && c.is_active)
)

const usedColorsMap = computed(() => {
  const map = new Map()
  for (const cat of activeForType.value) {
    if (editingCat.value && cat.id === editingCat.value.id) continue
    const hex = normalizeHex(cat.color)
    if (hex && !map.has(hex)) {
      map.set(hex, cat.name)
    }
  }
  return map
})

const selectedHex = computed(() => normalizeHex(color.value))
const conflictingCategoryName = computed(() => usedColorsMap.value.get(selectedHex.value) || '')
const isEditingSameLegacyColor = computed(
  () => Boolean(editingCat.value && normalizeHex(editingCat.value.color) === selectedHex.value)
)
const isColorConflictBlocked = computed(
  () => Boolean(conflictingCategoryName.value) && !isEditingSameLegacyColor.value
)

const isCustomColor = computed(
  () => !CATEGORY_COLOR_PALETTE.some((p) => normalizeHex(p.hex) === selectedHex.value)
)

const pickFirstUnusedColor = () => {
  const unused = CATEGORY_COLOR_PALETTE.find(
    (p) => !usedColorsMap.value.has(normalizeHex(p.hex))
  )
  return unused ? unused.hex : '#0A4D7A'
}

const selectNextUnusedColor = () => {
  const unused = CATEGORY_COLOR_PALETTE.find(
    (p) => !usedColorsMap.value.has(normalizeHex(p.hex)) && normalizeHex(p.hex) !== selectedHex.value
  )
  if (unused) {
    color.value = unused.hex
    errorMsg.value = ''
  }
}

const filteredCategories = computed(() => {
  const parents = activeForType.value.filter((c) => !c.parent_id)
  const childrenByParent = new Map()
  for (const cat of activeForType.value) {
    if (!cat.parent_id) continue
    if (!childrenByParent.has(cat.parent_id)) childrenByParent.set(cat.parent_id, [])
    childrenByParent.get(cat.parent_id).push(cat)
  }

  const ordered = []
  const placedIds = new Set()
  for (const parent of parents) {
    ordered.push(parent)
    placedIds.add(parent.id)
    for (const child of childrenByParent.get(parent.id) || []) {
      ordered.push(child)
      placedIds.add(child.id)
    }
  }
  for (const cat of activeForType.value) {
    if (!placedIds.has(cat.id)) ordered.push(cat)
  }
  return ordered
})

const archivedCategories = computed(() =>
  props.categories.filter((c) => c.type === activeType.value && !c.is_active)
)

const parentOptions = computed(() =>
  activeForType.value.filter(
    (c) => !c.parent_id && c.system_key !== 'uncategorized' && c.id !== editingCat.value?.id
  )
)

const childCountByParent = computed(() => {
  const map = new Map()
  for (const cat of activeForType.value) {
    if (!cat.parent_id) continue
    map.set(cat.parent_id, (map.get(cat.parent_id) || 0) + 1)
  }
  return map
})

const focusNameInput = () => {
  nextTick(() => {
    const el = document.getElementById('cat-name')
    if (el && typeof el.focus === 'function') el.focus()
  })
}

const categoriesById = computed(() => new Map(props.categories.map((c) => [c.id, c])))
const accountsMap = computed(() => new Map(props.accounts.map((a) => [a.id, a])))
const itemsByTxMap = computed(() => {
  const map = new Map()
  for (const item of props.transactionItems) {
    if (!map.has(item.transaction_id)) map.set(item.transaction_id, [])
    map.get(item.transaction_id).push(item)
  }
  return map
})

const getParentName = (cat) => {
  if (!cat?.parent_id) return ''
  return categoriesById.value.get(cat.parent_id)?.name || ''
}

const getCategoryUsage = (catId) => {
  const txIds = new Set()
  for (const item of props.transactionItems) {
    if (item.category_id === catId) txIds.add(item.transaction_id)
  }
  const liveTxList = props.transactions
    .filter((tx) => !tx.deleted_at && txIds.has(tx.id))
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))

  const budgetCount = props.budgets.filter((b) => b.category_id === catId).length
  const recurringCount = props.recurringTransactions.filter((r) => r.category_id === catId).length
  const childCats = props.categories.filter((c) => c.parent_id === catId)
  const activeChildCount = childCats.filter((c) => c.is_active).length
  const allChildCount = childCats.length

  const canHardDelete =
    liveTxList.length === 0 && budgetCount === 0 && recurringCount === 0 && allChildCount === 0
  const canArchive = activeChildCount === 0

  return {
    liveTxList,
    budgetCount,
    recurringCount,
    activeChildCount,
    allChildCount,
    canHardDelete,
    canArchive
  }
}

const deleteSheetCat = computed(() =>
  deleteSheetCatId.value ? categoriesById.value.get(deleteSheetCatId.value) || null : null
)

const deleteSheetUsage = computed(() =>
  deleteSheetCat.value ? getCategoryUsage(deleteSheetCat.value.id) : null
)

const visibleDeleteTxs = computed(() =>
  (deleteSheetUsage.value?.liveTxList || []).slice(0, visibleDeleteTxCount.value)
)

const isEditableTx = (tx) => tx.type !== 'adjustment' && tx.source_type !== 'debt'

const requestDeleteCategory = (cat) => {
  if (isProtectedCategory(cat)) return
  const usage = getCategoryUsage(cat.id)
  if (usage.canHardDelete) {
    emit('delete-or-archive', cat.id)
    return
  }
  deleteSheetCatId.value = cat.id
  visibleDeleteTxCount.value = CATEGORY_TX_PAGE_SIZE
}

const editCategoryTx = (tx) => {
  emit('edit-transaction', {
    transaction: tx,
    items: itemsByTxMap.value.get(tx.id) || []
  })
}

const confirmDeleteOrArchiveFromSheet = () => {
  if (!deleteSheetCat.value) return
  const id = deleteSheetCat.value.id
  deleteSheetCatId.value = null
  emit('delete-or-archive', id)
}

const switchType = (nextType) => {
  if (activeType.value === nextType) return
  activeType.value = nextType
  expandedCatIds.value = new Set()
  showForm.value = false
  deleteSheetCatId.value = null
  editingCat.value = null
  parentId.value = ''
  errorMsg.value = ''
}

const openCreate = () => {
  editingCat.value = null
  name.value = ''
  parentId.value = ''
  color.value = pickFirstUnusedColor()
  errorMsg.value = ''
  showForm.value = true
  focusNameInput()
}

const openEdit = (cat) => {
  editingCat.value = cat
  name.value = cat.name
  parentId.value = cat.parent_id || ''
  color.value = cat.color || '#0A4D7A'
  errorMsg.value = ''
  showForm.value = true
  if (!isProtectedCategory(cat)) focusNameInput()
}

const handleSave = () => {
  errorMsg.value = ''
  if (isColorConflictBlocked.value) {
    errorMsg.value = `Warna sudah dipakai kategori ${conflictingCategoryName.value}. Pilih warna lain.`
    return
  }
  const onDone = () => {
    editingCat.value = null
    name.value = ''
    parentId.value = ''
    showForm.value = false
  }
  const onError = (err) => {
    errorMsg.value = err?.message || 'Gagal menyimpan kategori.'
  }

  if (editingCat.value) {
    const patch = isProtectedCategory(editingCat.value)
      ? { color: normalizeHex(color.value) }
      : {
          name: name.value,
          parent_id: parentId.value || null,
          color: normalizeHex(color.value)
        }
    emit('update', {
      id: editingCat.value.id,
      patch,
      onDone,
      onError
    })
  } else {
    emit('create', {
      payload: {
        name: name.value,
        type: activeType.value,
        parent_id: parentId.value || null,
        color: normalizeHex(color.value)
      },
      onDone,
      onError
    })
  }
}
</script>

<template>
  <div class="space-y-4">
    <!-- Header Info Murni (tanpa tombol/tab di atas) -->
    <div>
      <h2 class="text-base font-bold text-ink">Kelola Kategori</h2>
      <p class="text-xs text-muted">Mendukung subkategori &amp; arsip aman</p>
    </div>

    <!-- Daftar Kategori Aktif -->
    <div
      v-if="filteredCategories.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-muted"
    >
      Belum ada kategori aktif. Tekan tombol + di kanan bawah untuk menambahkan.
    </div>

    <div v-else class="card-elevated rounded-2xl divide-y divide-soft overflow-hidden">
      <div
        v-for="cat in filteredCategories"
        :key="cat.id"
        class="relative"
        :class="cat.parent_id ? 'bg-canvas/55' : ''"
      >
        <span
          v-if="cat.parent_id"
          aria-hidden="true"
          class="pointer-events-none absolute left-[22px] top-0 bottom-0 w-px bg-line"
        />
        <span
          v-if="cat.parent_id"
          aria-hidden="true"
          class="pointer-events-none absolute left-[22px] top-1/2 w-2.5 h-px bg-line"
        />

        <button
          type="button"
          class="w-full flex items-center justify-between gap-3 text-left hover:bg-canvas transition-colors focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-[-2px]"
          :class="cat.parent_id ? 'pl-9 pr-4 py-2.5' : 'px-4 py-3'"
          :aria-expanded="expandedCatIds.has(cat.id)"
          :aria-label="`Rincian kategori ${cat.name}`"
          @click="toggleExpand(cat.id)"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span
              class="rounded-full shrink-0 ring-1 ring-black/10"
              :class="cat.parent_id ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'"
              :style="{ backgroundColor: cat.color || '#0A4D7A' }"
              aria-hidden="true"
            />
            <div class="flex items-center gap-1.5 min-w-0">
              <p
                class="text-ink truncate"
                :class="cat.parent_id ? 'text-[13px] font-medium' : 'text-sm font-semibold'"
              >
                {{ cat.name }}
              </p>
              <span
                v-if="!cat.parent_id && (childCountByParent.get(cat.id) || 0) > 0"
                class="shrink-0 px-1.5 py-0.5 rounded-full bg-soft text-muted text-[10px] font-semibold leading-none"
              >
                {{ childCountByParent.get(cat.id) }} sub
              </span>
            </div>
          </div>

          <ChevronUp
            v-if="expandedCatIds.has(cat.id)"
            class="w-4 h-4 text-subtle shrink-0"
            aria-hidden="true"
          />
          <ChevronDown
            v-else
            class="w-4 h-4 text-subtle shrink-0"
            aria-hidden="true"
          />
        </button>

        <!-- Drawer aksi tap-to-expand (seragam dengan Transaksi) -->
        <Transition name="collapse-fade">
          <div
            v-if="expandedCatIds.has(cat.id)"
            class="pb-3 pt-0.5 pr-3.5"
            :class="cat.parent_id ? 'pl-9' : 'pl-3.5'"
          >
            <div class="p-3 rounded-xl bg-canvas border border-soft space-y-2.5 text-xs">
              <div class="flex items-center justify-between gap-2 text-[11px] text-muted">
                <span class="truncate">
                  <template v-if="cat.parent_id && getParentName(cat)">
                    Subkategori dari <strong class="text-ink">{{ getParentName(cat) }}</strong>
                  </template>
                  <template v-else>Kategori utama</template>
                </span>
                <span class="inline-flex items-center gap-1.5 font-semibold tabular-nums shrink-0">
                  <span
                    class="w-2.5 h-2.5 rounded-full ring-1 ring-black/10"
                    :style="{ backgroundColor: cat.color || '#0A4D7A' }"
                    aria-hidden="true"
                  />
                  <span>{{ normalizeHex(cat.color || '#0A4D7A') }}</span>
                </span>
              </div>

              <div class="flex items-center justify-between gap-2">
                <p v-if="isProtectedCategory(cat)" class="text-[10px] text-subtle leading-snug">
                  Kategori cadangan sistem, warna tetap bisa diubah.
                </p>
                <span v-else />

                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    class="min-h-9 px-3 rounded-xl bg-surface border border-line text-link text-xs font-semibold flex items-center gap-1 hover:bg-info-soft"
                    :aria-label="`Edit kategori ${cat.name}`"
                    @click="openEdit(cat)"
                  >
                    <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    v-if="!isProtectedCategory(cat)"
                    type="button"
                    class="min-h-9 px-3 rounded-xl bg-surface border border-expense/25 text-expense text-xs font-semibold flex items-center gap-1 hover:bg-expense-soft"
                    :aria-label="`Hapus atau arsipkan kategori ${cat.name}`"
                    @click="requestDeleteCategory(cat)"
                  >
                    <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <!-- Kategori Diarsipkan -->
    <div v-if="archivedCategories.length > 0" class="space-y-2 pt-1">
      <h3 class="text-xs font-semibold text-subtle uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-canvas border border-line rounded-2xl divide-y divide-soft overflow-hidden">
        <div
          v-for="cat in archivedCategories"
          :key="cat.id"
          class="px-4 py-3 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span
              class="w-3 h-3 rounded-full shrink-0 opacity-70"
              :style="{ backgroundColor: cat.color || '#56708A' }"
              aria-hidden="true"
            />
            <p class="text-xs font-semibold text-muted truncate">{{ cat.name }}</p>
          </div>
          <button
            type="button"
            class="min-h-10 px-3 rounded-xl bg-surface border border-line text-xs font-semibold text-link flex items-center gap-1 shrink-0 hover:bg-info-soft"
            :aria-label="`Aktifkan kembali kategori ${cat.name}`"
            @click="emit('update', { id: cat.id, patch: { is_active: true } })"
          >
            <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Aktifkan</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Floating Bottom Dock: Tab 2 Kolom + FAB (+) kanan bawah -->
    <FloatingDockPortal>
    <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
      <div class="max-w-3xl mx-auto px-4 flex items-center gap-2">
        <div
          role="tablist"
          aria-label="Tipe kategori"
          class="pointer-events-auto flex-1 min-w-0 h-12 p-1 rounded-full bg-dock border border-line shadow-lg shadow-black/15 grid grid-cols-2 gap-0.5"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="activeType === 'expense'"
            class="rounded-full text-xs font-bold transition-colors truncate px-2"
            :class="
              activeType === 'expense'
                ? 'bg-expense-solid text-white shadow-xs'
                : 'text-muted hover:text-ink'
            "
            @click="switchType('expense')"
          >
            Pengeluaran
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="activeType === 'income'"
            class="rounded-full text-xs font-bold transition-colors truncate px-2"
            :class="
              activeType === 'income'
                ? 'bg-income-solid text-white shadow-xs'
                : 'text-muted hover:text-ink'
            "
            @click="switchType('income')"
          >
            Pemasukan
          </button>
        </div>

        <button
          type="button"
          class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-primary hover:bg-primary-hover text-white flex items-center justify-center shadow-lg shadow-primary/35 active:scale-95 transition-all"
          aria-label="Tambah kategori baru"
          @click="openCreate"
        >
          <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
        </button>
      </div>
    </div>
    </FloatingDockPortal>

    <!-- Bottom Sheet Tambah / Edit Kategori -->
    <Transition name="sheet-modal">
      <div
        v-if="showForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim"
        role="dialog"
        aria-modal="true"
        :aria-label="editingCat ? 'Edit Kategori' : 'Kategori Baru'"
        @click.self="closeForm"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-surface rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-canvas border-b border-soft">
            <h3 class="text-base font-bold text-ink">
              {{ editingCat ? 'Edit Kategori' : 'Kategori Baru' }}
            </h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-muted hover:bg-soft"
              aria-label="Tutup form kategori"
              @click="closeForm"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form
            id="cataty-category-form"
            class="flex-1 overflow-y-auto p-4 space-y-3.5"
            @submit.prevent="handleSave"
          >
            <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-expense-soft text-xs text-expense">
              {{ errorMsg }}
            </div>

            <div
              v-if="isEditingProtected"
              class="p-2.5 rounded-xl bg-info-soft border border-line text-[11px] text-info"
            >
              Nama dan induk kategori sistem dikunci agar pencatatan otomatis tetap aman. Kamu tetap bisa mengganti warnanya.
            </div>

            <div class="space-y-1">
              <label for="cat-name" class="block text-[11px] font-semibold text-muted">Nama Kategori</label>
              <input
                id="cat-name"
                v-model="name"
                type="text"
                required
                :disabled="isEditingProtected"
                placeholder="Contoh: Kopi, Langganan AI"
                class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink disabled:opacity-60"
              />
            </div>

            <div class="space-y-1">
              <label for="cat-parent" class="block text-[11px] font-semibold text-muted">Induk (Opsional / Subkategori)</label>
              <select
                id="cat-parent"
                v-model="parentId"
                :disabled="isEditingProtected"
                class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink disabled:opacity-60"
              >
                <option value="">-- Kategori Utama --</option>
                <option v-for="p in parentOptions" :key="p.id" :value="p.id">
                  {{ p.name }}
                </option>
              </select>
            </div>

            <!-- Palet Warna Visual + Deteksi Duplikat -->
            <div class="space-y-2 pt-0.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] font-semibold text-muted">Warna Kategori</span>
                <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                  <span
                    class="w-3 h-3 rounded-full ring-1 ring-black/10 shrink-0"
                    :style="{ backgroundColor: color }"
                    aria-hidden="true"
                  />
                  <span class="tabular-nums text-muted">{{ selectedHex }}</span>
                  <span
                    class="px-1.5 py-0.5 rounded-full text-[10px]"
                    :class="
                      conflictingCategoryName
                        ? 'bg-warning-soft text-warning'
                        : 'bg-income-soft text-income'
                    "
                  >
                    {{ conflictingCategoryName ? 'Dipakai' : 'Unik' }}
                  </span>
                </span>
              </div>

              <div class="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Pilihan warna kategori">
                <button
                  v-for="swatch in CATEGORY_COLOR_PALETTE"
                  :key="swatch.hex"
                  type="button"
                  role="radio"
                  :aria-checked="selectedHex === normalizeHex(swatch.hex)"
                  :aria-label="
                    usedColorsMap.has(normalizeHex(swatch.hex))
                      ? `${swatch.label} (sudah dipakai ${usedColorsMap.get(normalizeHex(swatch.hex))})`
                      : swatch.label
                  "
                  :title="
                    usedColorsMap.has(normalizeHex(swatch.hex))
                      ? `Sudah dipakai: ${usedColorsMap.get(normalizeHex(swatch.hex))}`
                      : swatch.label
                  "
                  class="relative h-10 rounded-xl flex items-center justify-center transition-all"
                  :class="[
                    selectedHex === normalizeHex(swatch.hex)
                      ? 'ring-2 ring-offset-2 ring-offset-surface ring-ink scale-[1.03]'
                      : usedColorsMap.has(normalizeHex(swatch.hex))
                        ? 'opacity-40 hover:opacity-75'
                        : 'hover:scale-[1.03]'
                  ]"
                  :style="{ backgroundColor: swatch.hex }"
                  @click="color = swatch.hex; errorMsg = ''"
                >
                  <Check
                    v-if="selectedHex === normalizeHex(swatch.hex)"
                    class="w-4 h-4 text-white drop-shadow-xs"
                    :stroke-width="3"
                    aria-hidden="true"
                  />
                  <span
                    v-else-if="usedColorsMap.has(normalizeHex(swatch.hex))"
                    class="text-[9px] font-bold text-white bg-black/35 px-1.5 py-0.5 rounded-full leading-none"
                  >
                    Pakai
                  </span>
                </button>

                <!-- Tombol Warna Kustom -->
                <label
                  for="cat-color"
                  class="relative h-10 rounded-xl border border-dashed flex items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors"
                  :class="
                    isCustomColor
                      ? 'border-ink ring-2 ring-offset-2 ring-offset-surface ring-ink text-white'
                      : 'border-control-line bg-canvas text-link hover:bg-info-soft'
                  "
                  :style="isCustomColor ? { backgroundColor: color } : undefined"
                >
                  <Pipette class="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Kustom</span>
                  <input
                    id="cat-color"
                    v-model="color"
                    type="color"
                    aria-label="Pilih warna kustom"
                    class="sr-only"
                  />
                </label>
              </div>

              <div
                v-if="conflictingCategoryName"
                role="alert"
                class="p-2.5 rounded-xl bg-warning-soft border border-warning-line flex items-center justify-between gap-2 text-[11px] text-warning"
              >
                <span class="flex items-start gap-1.5 min-w-0 leading-snug">
                  <AlertCircle class="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Sudah dipakai oleh <strong>{{ conflictingCategoryName }}</strong>.
                  </span>
                </span>
                <button
                  type="button"
                  class="shrink-0 min-h-8 px-2.5 rounded-lg bg-surface border border-warning-line text-[10px] font-bold text-link"
                  @click="selectNextUnusedColor"
                >
                  Warna Lain
                </button>
              </div>
              <p v-else class="text-[10px] text-subtle">
                Warna berlabel <em>Pakai</em> sudah digunakan kategori lain.
              </p>
            </div>
          </form>

          <div class="shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-dock border-t border-soft flex items-center justify-end gap-2">
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-muted"
              @click="closeForm"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-category-form"
              :disabled="isColorConflictBlocked"
              class="h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/25 disabled:opacity-50"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Bottom Sheet Hapus / Arsip Kategori (saat masih dipakai transaksi/anggaran/subkategori) -->
    <Transition name="sheet-modal">
      <div
        v-if="deleteSheetCat && deleteSheetUsage"
        class="fixed inset-0 z-[45] flex items-end sm:items-center justify-center bg-scrim"
        role="dialog"
        aria-modal="true"
        :aria-label="`Hapus kategori ${deleteSheetCat.name}`"
        @click.self="closeDeleteSheet"
      >
        <div class="modal-panel w-full sm:max-w-md max-h-[75dvh] bg-surface rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 bg-canvas border-b border-soft flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <span
                class="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/10"
                :style="{ backgroundColor: deleteSheetCat.color || '#0A4D7A' }"
                aria-hidden="true"
              />
              <div class="min-w-0">
                <h3 class="text-sm font-bold text-ink truncate">Hapus {{ deleteSheetCat.name }}</h3>
                <p class="text-[11px] text-muted truncate">
                  {{
                    deleteSheetUsage.canHardDelete
                      ? 'Siap dihapus permanen'
                      : 'Masih dipakai catatan aktif'
                  }}
                </p>
              </div>
            </div>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-muted hover:bg-soft"
              aria-label="Tutup dialog hapus kategori"
              @click="closeDeleteSheet"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div class="shrink-0 px-4 pt-3 pb-2">
            <div
              v-if="deleteSheetUsage.canHardDelete"
              class="p-3 rounded-xl bg-income-soft border border-income-line text-xs text-income font-medium"
            >
              Kategori sudah bebas dari transaksi &amp; aturan — siap dihapus permanen.
            </div>
            <div
              v-else
              class="p-3 rounded-xl bg-warning-soft border border-warning-line space-y-1 text-xs text-warning"
            >
              <p class="font-semibold">
                <template v-if="deleteSheetUsage.liveTxList.length > 0">
                  Dipakai {{ deleteSheetUsage.liveTxList.length }} transaksi
                </template>
                <template v-else>Masih terhubung aturan lain</template>
                <template v-if="deleteSheetUsage.budgetCount > 0"> · {{ deleteSheetUsage.budgetCount }} anggaran</template>
                <template v-if="deleteSheetUsage.recurringCount > 0"> · {{ deleteSheetUsage.recurringCount }} jadwal</template>
                <template v-if="deleteSheetUsage.activeChildCount > 0"> · {{ deleteSheetUsage.activeChildCount }} subkategori aktif</template>
              </p>
              <p class="text-[11px] leading-snug opacity-90">
                Ubah kategori pada transaksi di bawah agar bisa dihapus permanen, atau tekan <strong>Arsipkan Saja</strong> untuk cara cepat.
              </p>
            </div>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto px-4 pb-3 space-y-2">
            <div
              v-if="deleteSheetUsage.liveTxList.length > 0"
              class="bg-canvas border border-soft rounded-2xl divide-y divide-soft overflow-hidden"
            >
              <div
                v-for="tx in visibleDeleteTxs"
                :key="tx.id"
                class="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
              >
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-ink truncate">{{ tx.title }}</p>
                  <p class="text-[11px] text-subtle truncate">
                    {{ formatTanggalSingkat(tx.transaction_date) }}
                    <template v-if="accountsMap.get(tx.account_id)">
                      · {{ accountsMap.get(tx.account_id).name }}
                    </template>
                    · <span class="tabular-nums font-medium text-muted">{{ formatRupiah(tx.total_amount) }}</span>
                  </p>
                </div>

                <button
                  v-if="isEditableTx(tx)"
                  type="button"
                  class="shrink-0 min-h-9 px-3 rounded-xl bg-surface border border-line text-[11px] font-semibold text-link hover:bg-info-soft"
                  :aria-label="`Ubah kategori transaksi ${tx.title}`"
                  @click="editCategoryTx(tx)"
                >
                  Ubah
                </button>
                <span
                  v-else
                  class="shrink-0 px-2 py-1 rounded-lg bg-soft text-[10px] font-semibold text-subtle"
                >
                  Otomatis (Utang)
                </span>
              </div>
            </div>

            <button
              v-if="deleteSheetUsage.liveTxList.length > visibleDeleteTxCount"
              type="button"
              class="w-full min-h-10 rounded-xl bg-soft text-xs font-semibold text-link hover:bg-line/50"
              @click="visibleDeleteTxCount += CATEGORY_TX_PAGE_SIZE"
            >
              Muat lebih banyak ({{ deleteSheetUsage.liveTxList.length - visibleDeleteTxCount }} lagi)
            </button>
          </div>

          <div class="shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-dock border-t border-soft flex items-center justify-end gap-2">
            <button
              v-if="deleteSheetUsage.canHardDelete"
              type="button"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-muted"
              @click="closeDeleteSheet"
            >
              Batal
            </button>
            <button
              v-else
              type="button"
              :disabled="!deleteSheetUsage.canArchive"
              class="h-11 px-4 rounded-full bg-warning-soft border border-warning-line text-xs font-bold text-warning inline-flex items-center gap-1.5 disabled:opacity-45"
              @click="confirmDeleteOrArchiveFromSheet"
            >
              <Archive class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Arsipkan Saja</span>
            </button>

            <button
              type="button"
              :disabled="!deleteSheetUsage.canHardDelete"
              class="h-11 px-5 rounded-full bg-expense-solid hover:bg-expense-hover text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45"
              @click="confirmDeleteOrArchiveFromSheet"
            >
              <Trash2 class="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hapus Permanen</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
