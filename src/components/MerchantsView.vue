<script setup>
import { ref, computed } from 'vue'
import { Plus, Store } from '@lucide/vue'

const props = defineProps({
  merchants: { type: Array, default: () => [] }
})

const emit = defineEmits(['create'])

const name = ref('')
const note = ref('')
const errorMsg = ref('')

const activeMerchants = computed(() => props.merchants.filter((m) => m.is_active))

const handleAdd = () => {
  errorMsg.value = ''
  emit('create', {
    payload: { name: name.value, note: note.value || null },
    onDone: () => {
      name.value = ''
      note.value = ''
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal menambah merchant.'
    }
  })
}
</script>

<template>
  <div class="space-y-4">
    <div>
      <h2 class="text-base font-bold text-slate-900">Daftar Merchant</h2>
      <p class="text-xs text-slate-600">Toko, warung, atau pihak tempat bertransaksi</p>
    </div>

    <form class="bg-white border border-sky-100 rounded-2xl p-4 space-y-3" @submit.prevent="handleAdd">
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          v-model="name"
          type="text"
          required
          placeholder="Nama merchant (misal: Mirota, Alfamart)"
          class="min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
        <input
          v-model="note"
          type="text"
          placeholder="Catatan opsional"
          class="min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
      </div>
      <div class="flex justify-end">
        <button
          type="submit"
          class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-sky-800"
        >
          <Plus class="w-4 h-4" aria-hidden="true" />
          <span>Tambah Merchant</span>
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
        class="px-4 py-3 flex items-center gap-3"
      >
        <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
          <Store class="w-4 h-4" aria-hidden="true" />
        </div>
        <div class="min-w-0">
          <p class="text-sm font-semibold text-slate-900 truncate">{{ m.name }}</p>
          <p v-if="m.note" class="text-xs text-slate-500 truncate">{{ m.note }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
