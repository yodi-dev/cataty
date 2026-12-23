<script setup>
import { ref, computed, nextTick } from 'vue'
import { Plus, Store, Pencil, Archive, RotateCcw, X } from '@lucide/vue'
import { useModalBehavior } from '../composables/useModalBehavior.js'
import FloatingDockPortal from './FloatingDockPortal.vue'

const props = defineProps({
  merchants: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'update'])

const showForm = ref(false)
const editingMerchant = ref(null)
const name = ref('')
const note = ref('')
const errorMsg = ref('')

const activeMerchants = computed(() => props.merchants.filter((m) => m.is_active))
const archivedMerchants = computed(() => props.merchants.filter((m) => !m.is_active))

const closeForm = () => {
  showForm.value = false
  editingMerchant.value = null
  name.value = ''
  note.value = ''
  errorMsg.value = ''
}

useModalBehavior(
  () => showForm.value,
  closeForm
)

const focusNameInput = () => {
  nextTick(() => {
    const el = document.getElementById('merchant-name')
    if (el && typeof el.focus === 'function') el.focus()
  })
}

const openCreate = () => {
  editingMerchant.value = null
  name.value = ''
  note.value = ''
  errorMsg.value = ''
  showForm.value = true
  focusNameInput()
}

const startEdit = (m) => {
  editingMerchant.value = m
  name.value = m.name
  note.value = m.note || ''
  errorMsg.value = ''
  showForm.value = true
  focusNameInput()
}

const handleSubmit = () => {
  errorMsg.value = ''
  const onDone = () => closeForm()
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
    <!-- Header Info Murni (tanpa tombol/form di atas) -->
    <div>
      <h2 class="text-base font-bold text-[#0B2545]">Daftar Merchant</h2>
      <p class="text-xs text-[#4B647D]">Toko, warung, atau pihak tempat bertransaksi</p>
    </div>

    <div
      v-if="activeMerchants.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-[#4B647D]"
    >
      Belum ada merchant tersimpan. Tekan tombol + di kanan bawah untuk menambahkan.
    </div>

    <div v-else class="card-elevated rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
      <div
        v-for="m in activeMerchants"
        :key="m.id"
        class="px-4 py-3 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-[#E8F3FC] text-[#0A4D7A] flex items-center justify-center shrink-0">
            <Store class="w-4 h-4" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-[#0B2545] truncate">{{ m.name }}</p>
            <p v-if="m.note" class="text-xs text-[#56708A] truncate">{{ m.note }}</p>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-[#4B647D] hover:bg-[#E8F3FC] hover:text-[#0A4D7A] flex items-center justify-center"
            :aria-label="`Edit merchant ${m.name}`"
            @click="startEdit(m)"
          >
            <Pencil class="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-[#56708A] hover:bg-[#FEF6E4] hover:text-[#945D00] flex items-center justify-center"
            :aria-label="`Arsipkan merchant ${m.name}`"
            @click="emit('update', { id: m.id, patch: { is_active: false } })"
          >
            <Archive class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <div v-if="archivedMerchants.length > 0" class="space-y-2 pt-1">
      <h3 class="text-xs font-semibold text-[#56708A] uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-[#F2F7FB] border border-[#D5E2EE] rounded-2xl divide-y divide-[#E6F0F8] overflow-hidden">
        <div
          v-for="m in archivedMerchants"
          :key="m.id"
          class="px-4 py-3 flex items-center justify-between gap-3"
        >
          <p class="text-xs font-semibold text-[#4B647D] truncate">{{ m.name }}</p>
          <button
            type="button"
            class="min-h-10 px-3 rounded-xl bg-white border border-[#D5E2EE] text-xs font-semibold text-[#0A4D7A] flex items-center gap-1 shrink-0 hover:bg-[#E8F3FC]"
            :aria-label="`Aktifkan kembali merchant ${m.name}`"
            @click="emit('update', { id: m.id, patch: { is_active: true } })"
          >
            <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Aktifkan</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Floating FAB (+) kanan bawah -->
    <FloatingDockPortal>
      <div class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none">
        <div class="max-w-3xl mx-auto px-4 flex justify-end">
          <button
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-[#0A4D7A] hover:bg-[#083D61] text-white flex items-center justify-center shadow-lg shadow-[#0A4D7A]/35 active:scale-95 transition-all"
            aria-label="Tambah merchant baru"
            @click="openCreate"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </FloatingDockPortal>

    <!-- Bottom Sheet Tambah / Edit Merchant -->
    <Transition name="sheet-modal">
      <div
        v-if="showForm"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B2545]/45 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        :aria-label="editingMerchant ? 'Edit Merchant' : 'Merchant Baru'"
        @click.self="closeForm"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-white rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-[#F2F7FB] border-b border-[#E6F0F8]">
            <h3 class="text-base font-bold text-[#0B2545]">
              {{ editingMerchant ? 'Edit Merchant' : 'Merchant Baru' }}
            </h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-[#4B647D] hover:bg-[#E6F0F8]"
              aria-label="Tutup form merchant"
              @click="closeForm"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form
            id="cataty-merchant-form"
            class="flex-1 overflow-y-auto p-4 space-y-3.5"
            @submit.prevent="handleSubmit"
          >
            <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-[#FCEBEF] text-xs text-[#C41E3A]">
              {{ errorMsg }}
            </div>

            <div class="space-y-1">
              <label for="merchant-name" class="block text-[11px] font-semibold text-[#4B647D]">Nama Merchant</label>
              <input
                id="merchant-name"
                v-model="name"
                type="text"
                required
                placeholder="Misal: Mirota, Alfamart"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              />
            </div>

            <div class="space-y-1">
              <label for="merchant-note" class="block text-[11px] font-semibold text-[#4B647D]">Catatan (Opsional)</label>
              <input
                id="merchant-note"
                v-model="note"
                type="text"
                placeholder="Contoh: Dekat rumah, langganan bulanan"
                class="w-full min-h-11 px-3 rounded-xl bg-[#F2F7FB] border border-[#D5E2EE] text-sm text-[#0B2545]"
              />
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
              form="cataty-merchant-form"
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
