<script setup>
import { ref, computed, nextTick } from 'vue'
import {
  Plus,
  Trash2,
  ShieldCheck,
  Pencil,
  RotateCcw,
  X,
  Check,
  Pipette,
  AlertCircle,
  ChevronDown,
  ChevronUp
} from '@lucide/vue'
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

const props = defineProps({
  categories: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'update', 'delete-or-archive'])

const activeType = ref('expense')
const expandedCatIds = ref(new Set())
const showForm = ref(false)
const editingCat = ref(null)
const name = ref('')
const parentId = ref('')
const color = ref('#0A4D7A')
const errorMsg = ref('')

const isProtectedCategory = (cat) =>
  Boolean(
    cat?.system_key ||
      (cat?.is_system && cat?.type === 'expense' && cat?.name === 'Biaya Keuangan')
  )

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

useModalBehavior(
  () => showForm.value,
  closeForm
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
    (c) => !c.parent_id && !c.system_key && c.id !== editingCat.value?.id
  )
)

const focusNameInput = () => {
  nextTick(() => {
    const el = document.getElementById('cat-name')
    if (el && typeof el.focus === 'function') el.focus()
  })
}

const categoriesById = computed(() => new Map(props.categories.map((c) => [c.id, c])))

const getParentName = (cat) => {
  if (!cat?.parent_id) return ''
  return categoriesById.value.get(cat.parent_id)?.name || ''
}

const switchType = (nextType) => {
  if (activeType.value === nextType) return
  activeType.value = nextType
  expandedCatIds.value = new Set()
  showForm.value = false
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
      <h2 class="text-base font-bold text-[#0B2545]">Kelola Kategori</h2>
      <p class="text-xs text-[#4B647D]">Mendukung subkategori &amp; arsip aman</p>
    </div>

    <!-- Daftar Kategori Aktif -->
    <div
      v-if="filteredCategories.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-[#4B647D]"
    >
      Belum ada kategori aktif. Tekan tombol + di kanan bawah untuk menambahkan.
    </div>

    <div v-else class="card-elevated rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
      <div v-for="cat in filteredCategories" :key="cat.id">
        <button
          type="button"
          class="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#F2F7FB] transition-colors focus-visible:outline-2 focus-visible:outline-[#2B8CE8] focus-visible:outline-offset-[-2px]"
          :aria-expanded="expandedCatIds.has(cat.id)"
          :aria-label="`Rincian kategori ${cat.name}`"
          @click="toggleExpand(cat.id)"
        >
          <div class="flex items-center gap-3 min-w-0">
            <span
              class="w-3.5 h-3.5 rounded-full shrink-0 ring-1 ring-black/10"
              :style="{ backgroundColor: cat.color || '#0A4D7A' }"
              aria-hidden="true"
            />
            <div class="min-w-0">
              <p class="text-sm font-semibold text-[#0B2545] truncate">
                <span v-if="cat.parent_id" class="text-[#56708A] mr-1" aria-hidden="true">↳</span>{{ cat.name }}
              </p>
              <p v-if="cat.is_system" class="text-[10px] text-[#4B647D] flex items-center gap-1">
                <ShieldCheck class="w-3 h-3 text-[#0A4D7A]" aria-hidden="true" />
                <span>Kategori bawaan</span>
              </p>
            </div>
          </div>

          <ChevronUp
            v-if="expandedCatIds.has(cat.id)"
            class="w-4 h-4 text-[#56708A] shrink-0"
            aria-hidden="true"
          />
          <ChevronDown
            v-else
            class="w-4 h-4 text-[#56708A] shrink-0"
            aria-hidden="true"
          />
        </button>

        <!-- Drawer aksi tap-to-expand (seragam dengan Transaksi) -->
        <Transition name="collapse-fade">
          <div v-if="expandedCatIds.has(cat.id)" class="px-3.5 pb-3 pt-0.5">
            <div class="p-3 rounded-xl bg-[#F2F7FB] border border-[#E6F0F8] space-y-2.5 text-xs">
              <div class="flex items-center justify-between gap-2 text-[11px] text-[#4B647D]">
                <span class="truncate">
                  <template v-if="cat.parent_id && getParentName(cat)">
                    Subkategori dari <strong class="text-[#0B2545]">{{ getParentName(cat) }}</strong>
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
                <p v-if="isProtectedCategory(cat)" class="text-[10px] text-[#56708A] leading-snug">
                  Nama dikunci sistem, warna tetap bisa diubah.
                </p>
                <span v-else />

                <div class="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    class="min-h-9 px-3 rounded-xl bg-white border border-[#D5E2EE] text-[#0A4D7A] text-xs font-semibold flex items-center gap-1 hover:bg-[#E8F3FC]"
                    :aria-label="`Edit kategori ${cat.name}`"
                    @click="openEdit(cat)"
                  >
                    <Pencil class="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    v-if="!cat.is_system"
                    type="button"
                    class="min-h-9 px-3 rounded-xl bg-white border border-[#C41E3A]/25 text-[#C41E3A] text-xs font-semibold flex items-center gap-1 hover:bg-[#FCEBEF]"
                    :aria-label="`Hapus atau arsipkan kategori ${cat.name}`"
                    @click="emit('delete-or-archive', cat.id)"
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
      <h3 class="text-xs font-semibold text-[#56708A] uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-[#F2F7FB] border border-[#D5E2EE] rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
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
            <p class="text-xs font-semibold text-[#4B647D] truncate">{{ cat.name }}</p>
          </div>
          <button
            type="button"
            class="min-h-10 px-3 rounded-xl bg-white border border-[#D5E2EE] text-xs font-semibold text-[#0A4D7A] flex items-center gap-1 shrink-0 hover:bg-[#E8F3FC]"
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
          class="pointer-events-auto flex-1 min-w-0 h-12 p-1 rounded-full bg-white/95 backdrop-blur-md border border-[#D5E2EE] shadow-lg shadow-[#0B2545]/12 grid grid-cols-2 gap-0.5"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="activeType === 'expense'"
            class="rounded-full text-xs font-bold transition-colors truncate px-2"
            :class="
              activeType === 'expense'
                ? 'bg-[#C41E3A] text-white shadow-xs'
                : 'text-[#4B647D] hover:text-[#0B2545]'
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
                ? 'bg-[#0B7A4B] text-white shadow-xs'
                : 'text-[#4B647D] hover:text-[#0B2545]'
            "
            @click="switchType('income')"
          >
            Pemasukan
          </button>
        </div>

        <button
          type="button"
          class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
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
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        :aria-label="editingCat ? 'Edit Kategori' : 'Kategori Baru'"
        @click.self="closeForm"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545]">
              {{ editingCat ? 'Edit Kategori' : 'Kategori Baru' }}
            </h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8]"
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
            <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
              {{ errorMsg }}
            </div>

            <div
              v-if="isEditingProtected"
              class="p-2.5 rounded-xl bg-[#E8F3FC] border border-[#D5E2EE] text-[11px] text-[#0E5A9C]"
            >
              Nama dan induk kategori sistem dikunci agar pencatatan otomatis tetap aman. Kamu tetap bisa mengganti warnanya.
            </div>

            <div class="space-y-1">
              <label for="cat-name" class="block text-[11px] font-semibold text-[#4B647D]">Nama Kategori</label>
              <input
                id="cat-name"
                v-model="name"
                type="text"
                required
                :disabled="isEditingProtected"
                placeholder="Contoh: Kopi, Langganan AI"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545] disabled:opacity-60"
              />
            </div>

            <div class="space-y-1">
              <label for="cat-parent" class="block text-[11px] font-semibold text-[#4B647D]">Induk (Opsional / Subkategori)</label>
              <select
                id="cat-parent"
                v-model="parentId"
                :disabled="isEditingProtected"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545] disabled:opacity-60"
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
                <span class="text-[11px] font-semibold text-[#4B647D]">Warna Kategori</span>
                <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                  <span
                    class="w-3 h-3 rounded-full ring-1 ring-black/10 shrink-0"
                    :style="{ backgroundColor: color }"
                    aria-hidden="true"
                  />
                  <span class="tabular-nums text-[#4B647D]">{{ selectedHex }}</span>
                  <span
                    class="px-1.5 py-0.5 rounded-full text-[10px]"
                    :class="
                      conflictingCategoryName
                        ? 'bg-[#FEF6E4] text-[#945D00]'
                        : 'bg-[#E6F6EE] text-[#0B7A4B]'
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
                      ? 'ring-2 ring-offset-2 ring-[#0B2545] scale-[1.03]'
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
                      ? 'border-[#0B2545] ring-2 ring-offset-2 ring-[#0B2545] text-white'
                      : 'border-[#748DA6] bg-[#F2F7FB] text-[#0A4D7A] hover:bg-[#E8F3FC]'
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
                class="p-2.5 rounded-xl bg-[#FEF6E4] border border-[#F5B82E] flex items-center justify-between gap-2 text-[11px] text-[#945D00]"
              >
                <span class="flex items-start gap-1.5 min-w-0 leading-snug">
                  <AlertCircle class="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Sudah dipakai oleh <strong>{{ conflictingCategoryName }}</strong>.
                  </span>
                </span>
                <button
                  type="button"
                  class="shrink-0 min-h-8 px-2.5 rounded-lg bg-white border border-[#F5B82E] text-[10px] font-bold text-[#0A4D7A]"
                  @click="selectNextUnusedColor"
                >
                  Warna Lain
                </button>
              </div>
              <p v-else class="text-[10px] text-[#56708A]">
                Warna berlabel <em>Pakai</em> sudah digunakan kategori lain.
              </p>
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
              form="cataty-category-form"
              :disabled="isColorConflictBlocked"
              class="h-11 px-5 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white text-xs font-bold shadow-md shadow-[#0A4D7A]/25 disabled:opacity-50"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
