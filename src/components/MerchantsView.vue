<script setup>
import { ref, computed } from 'vue'
import { Plus, Store, Pencil, Archive, RotateCcw } from '@lucide/vue'

const props = defineProps({
  merchants: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'update'])

const editingMerchant = ref(null)
const name = ref('')
const note = ref('')
const errorMsg = ref('')

const activeMerchants = computed(() => props.merchants.filter((m) => m.is_active))
const archivedMerchants = computed(() => props.merchants.filter((m) => !m.is_active))

const startEdit = (m) => {
  editingMerchant.value = m
  name.value = m.name
  note.value = m.note || ''
  errorMsg.value = ''
}

const cancelEdit = () => {
  editingMerchant.value = null
  name.value = ''
  note.value = ''
  errorMsg.value = ''
}

const handleSubmit = () => {
  errorMsg.value = ''
  const onDone = () => cancelEdit()
  const onError = (err) => {
    errorMsg.value = err?.message || 'Gagal menyimpan merchant.'
  }

  if (editingMerchant.value) {
    emit('update', {
      id: editingMerchant.value.id,
      patch: { name: name.value, note: note.value || null },
      onDone,
      onError
    })
  } else {
    emit('create', {
      payload: { name: name.value, note: note.value || null },
      onDone,
      onError
    })
  }
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-base font-bold text-slate-900">Daftar Merchant</h2>
      <p class="text-xs text-slate-600">Toko, warung, atau pihak tempat bertransaksi</p>
    </div>

    <form class="bg-white border border-sky-100 rounded-2xl p-4 space-y-3" @submit.prevent="handleSubmit">
      <h3 v-if="editingMerchant" class="text-xs font-bold text-sky-800">
        Edit Merchant: {{ editingMerchant.name }}
      </h3>
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          v-model="name"
          type="text"
          required
          aria-label="Nama merchant"
          placeholder="Nama merchant (misal: Mirota, Alfamart)"
          class="min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
        <input
          v-model="note"
          type="text"
          aria-label="Catatan merchant"
          placeholder="Catatan opsional"
          class="min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
      </div>
      <div class="flex justify-end gap-2">
        <button
          v-if="editingMerchant"
          type="button"
          class="min-h-11 px-4 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
          @click="cancelEdit"
        >
          Batal
        </button>
        <button
          type="submit"
          class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-sky-800"
        >
          <Plus v-if="!editingMerchant" class="w-4 h-4" aria-hidden="true" />
          <span>{{ editingMerchant ? 'Simpan Perubahan' : 'Tambah Merchant' }}</span>
        </button>
      </div>
    </form>

    <div
      v-if="activeMerchants.length === 0"
      class="bg-white border border-sky-100 rounded-2xl p-6 text-center text-xs text-slate-600"
    >
      Belum ada merchant tersimpan.
    </div>

    <div v-else class="bg-white border border-sky-100 rounded-2xl divide-y divide-sky-50">
      <div
        v-for="m in activeMerchants"
        :key="m.id"
        class="px-4 py-3 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
            <Store class="w-4 h-4" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 truncate">{{ m.name }}</p>
            <p v-if="m.note" class="text-xs text-slate-500 truncate">{{ m.note }}</p>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-slate-600 hover:bg-sky-50 flex items-center justify-center"
            :aria-label="`Edit merchant ${m.name}`"
            @click="startEdit(m)"
          >
            <Pencil class="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-amber-50 hover:text-amber-700 flex items-center justify-center"
            :aria-label="`Arsipkan merchant ${m.name}`"
            @click="emit('update', { id: m.id, patch: { is_active: false } })"
          >
            <Archive class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <div v-if="archivedMerchants.length > 0" class="space-y-2 pt-1">
      <h3 class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-slate-50 border border-slate-200 rounded-2xl divide-y divide-slate-200">
        <div
          v-for="m in archivedMerchants"
          :key="m.id"
          class="px-4 py-3 flex items-center justify-between gap-3"
        >
          <p class="text-xs font-semibold text-slate-700 truncate">{{ m.name }}</p>
          <button
            type="button"
            class="min-h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-sky-700 flex items-center gap-1 shrink-0"
            @click="emit('update', { id: m.id, patch: { is_active: true } })"
          >
            <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Aktifkan</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
