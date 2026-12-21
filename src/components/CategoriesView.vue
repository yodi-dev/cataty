<script setup>
import { ref, computed } from 'vue'
import { Plus, Trash2, ShieldCheck, Pencil, RotateCcw } from '@lucide/vue'

const props = defineProps({
  categories: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'update', 'delete-or-archive'])

const activeType = ref('expense')
const showForm = ref(false)
const editingCat = ref(null)
const name = ref('')
const parentId = ref('')
const color = ref('#0369A1')
const errorMsg = ref('')

const activeForType = computed(() =>
  props.categories.filter((c) => c.type === activeType.value && c.is_active)
)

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

const switchType = (nextType) => {
  if (activeType.value === nextType) return
  activeType.value = nextType
  showForm.value = false
  editingCat.value = null
  parentId.value = ''
  errorMsg.value = ''
}

const openCreate = () => {
  editingCat.value = null
  name.value = ''
  parentId.value = ''
  color.value = '#0369A1'
  errorMsg.value = ''
  showForm.value = true
}

const openEdit = (cat) => {
  editingCat.value = cat
  name.value = cat.name
  parentId.value = cat.parent_id || ''
  color.value = cat.color || '#0369A1'
  errorMsg.value = ''
  showForm.value = true
}

const handleSave = () => {
  errorMsg.value = ''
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
    emit('update', {
      id: editingCat.value.id,
      patch: {
        name: name.value,
        parent_id: parentId.value || null,
        color: color.value
      },
      onDone,
      onError
    })
  } else {
    emit('create', {
      payload: {
        name: name.value,
        type: activeType.value,
        parent_id: parentId.value || null,
        color: color.value
      },
      onDone,
      onError
    })
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-base font-bold text-slate-900">Kelola Kategori</h2>
        <p class="text-xs text-slate-600">Mendukung subkategori &amp; arsip aman</p>
      </div>
      <button
        type="button"
        class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-sky-800"
        @click="showForm && !editingCat ? (showForm = false) : openCreate()"
      >
        <Plus class="w-4 h-4" aria-hidden="true" />
        <span>Tambah</span>
      </button>
    </div>

    <!-- Tab Expense / Income -->
    <div
      role="tablist"
      aria-label="Tipe kategori"
      class="grid grid-cols-2 gap-1.5 p-1 bg-sky-50 border border-sky-100 rounded-xl"
    >
      <button
        type="button"
        role="tab"
        :aria-selected="activeType === 'expense'"
        class="min-h-11 rounded-lg text-xs font-semibold transition-colors"
        :class="activeType === 'expense' ? 'bg-sky-700 text-white' : 'text-slate-600'"
        @click="switchType('expense')"
      >
        Pengeluaran
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeType === 'income'"
        class="min-h-11 rounded-lg text-xs font-semibold transition-colors"
        :class="activeType === 'income' ? 'bg-sky-700 text-white' : 'text-slate-600'"
        @click="switchType('income')"
      >
        Pemasukan
      </button>
    </div>

    <!-- Form Tambah / Edit -->
    <form
      v-if="showForm"
      class="bg-white border border-sky-200 rounded-2xl p-4 space-y-3"
      @submit.prevent="handleSave"
    >
      <h3 class="text-sm font-bold text-slate-900">
        {{ editingCat ? 'Edit Kategori' : 'Kategori Baru' }}
      </h3>
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="cat-name" class="text-xs font-semibold text-slate-700">Nama Kategori</label>
          <input
            id="cat-name"
            v-model="name"
            type="text"
            required
            placeholder="Contoh: Kopi, Langganan AI"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <div class="space-y-1">
          <label for="cat-parent" class="text-xs font-semibold text-slate-700">Induk (Opsional / Subkategori)</label>
          <select
            id="cat-parent"
            v-model="parentId"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option value="">-- Kategori Utama --</option>
            <option v-for="p in parentOptions" :key="p.id" :value="p.id">
              {{ p.name }}
            </option>
          </select>
        </div>
      </div>

      <div class="flex items-center justify-between pt-1">
        <label for="cat-color" class="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <span>Warna:</span>
          <input id="cat-color" v-model="color" type="color" class="w-8 h-8 rounded border-0 cursor-pointer" />
        </label>
        <div class="flex gap-2">
          <button
            type="button"
            class="min-h-10 px-3 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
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
      </div>
    </form>

    <!-- List Kategori -->
    <div class="bg-white border border-sky-100 rounded-2xl divide-y divide-sky-50">
      <div
        v-for="cat in filteredCategories"
        :key="cat.id"
        class="px-4 py-3 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3 min-w-0">
          <span
            class="w-3.5 h-3.5 rounded-full shrink-0"
            :style="{ backgroundColor: cat.color || '#0369A1' }"
            aria-hidden="true"
          />
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 truncate">
              <span v-if="cat.parent_id" class="text-slate-500 mr-1" aria-hidden="true">↳</span>{{ cat.name }}
            </p>
            <p v-if="cat.is_system" class="text-[10px] text-slate-600 flex items-center gap-1">
              <ShieldCheck class="w-3 h-3 text-sky-600" aria-hidden="true" />
              <span>Kategori bawaan</span>
            </p>
          </div>
        </div>

        <div v-if="!cat.is_system" class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-slate-600 hover:bg-sky-50 hover:text-sky-700 flex items-center justify-center"
            :aria-label="`Edit kategori ${cat.name}`"
            @click="openEdit(cat)"
          >
            <Pencil class="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center"
            :aria-label="`Hapus atau arsipkan kategori ${cat.name}`"
            @click="emit('delete-or-archive', cat.id)"
          >
            <Trash2 class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <!-- Kategori Diarsipkan -->
    <div v-if="archivedCategories.length > 0" class="space-y-2 pt-1">
      <h3 class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-slate-50 border border-slate-200 rounded-2xl divide-y divide-slate-200">
        <div
          v-for="cat in archivedCategories"
          :key="cat.id"
          class="px-4 py-3 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span
              class="w-3 h-3 rounded-full shrink-0 opacity-70"
              :style="{ backgroundColor: cat.color || '#64748B' }"
              aria-hidden="true"
            />
            <p class="text-xs font-semibold text-slate-700 truncate">{{ cat.name }}</p>
          </div>
          <button
            type="button"
            class="min-h-11 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-sky-700 flex items-center gap-1 shrink-0"
            :aria-label="`Aktifkan kembali kategori ${cat.name}`"
            @click="emit('update', { id: cat.id, patch: { is_active: true } })"
          >
            <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Aktifkan</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
