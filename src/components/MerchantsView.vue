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
      <h2 class="text-base font-bold text-ink">Daftar Merchant</h2>
      <p class="text-xs text-muted">Toko, warung, atau pihak tempat bertransaksi</p>
    </div>

    <div
      v-if="activeMerchants.length === 0"
      class="card-elevated rounded-2xl p-8 text-center text-xs text-muted"
    >
      Belum ada merchant tersimpan. Tekan tombol + di kanan bawah untuk menambahkan.
    </div>

    <div v-else class="card-elevated rounded-2xl divide-y divide-soft overflow-hidden">
      <div
        v-for="m in activeMerchants"
        :key="m.id"
        class="px-4 py-3 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-9 h-9 rounded-xl bg-info-soft text-primary flex items-center justify-center shrink-0">
            <Store class="w-4 h-4" aria-hidden="true" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-semibold text-ink truncate">{{ m.name }}</p>
            <p v-if="m.note" class="text-xs text-subtle truncate">{{ m.note }}</p>
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-muted hover:bg-info-soft hover:text-primary flex items-center justify-center"
            :aria-label="`Edit merchant ${m.name}`"
            @click="startEdit(m)"
          >
            <Pencil class="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="min-h-10 min-w-10 rounded-xl text-subtle hover:bg-warning-soft hover:text-warning flex items-center justify-center"
            :aria-label="`Arsipkan merchant ${m.name}`"
            @click="emit('update', { id: m.id, patch: { is_active: false } })"
          >
            <Archive class="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

    <div v-if="archivedMerchants.length > 0" class="space-y-2 pt-1">
      <h3 class="text-xs font-semibold text-subtle uppercase tracking-wider">Diarsipkan</h3>
      <div class="bg-canvas border border-line rounded-2xl divide-y divide-soft overflow-hidden">
        <div
          v-for="m in archivedMerchants"
          :key="m.id"
          class="px-4 py-3 flex items-center justify-between gap-3"
        >
          <p class="text-xs font-semibold text-muted truncate">{{ m.name }}</p>
          <button
            type="button"
            class="min-h-10 px-3 rounded-xl bg-surface border border-line text-xs font-semibold text-primary flex items-center gap-1 shrink-0 hover:bg-info-soft"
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
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-primary hover:bg-primary-hover text-white flex items-center justify-center shadow-lg shadow-primary/35 active:scale-95 transition-all"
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
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-scrim backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        :aria-label="editingMerchant ? 'Edit Merchant' : 'Merchant Baru'"
        @click.self="closeForm"
      >
        <div class="modal-panel relative w-full sm:max-w-md max-h-[88dvh] bg-surface rounded-t-3xl sm:rounded-2xl shadow-xl flex flex-col overflow-hidden">
          <div class="shrink-0 px-4 py-3.5 flex items-center justify-between gap-2 bg-canvas border-b border-soft">
            <h3 class="text-base font-bold text-ink">
              {{ editingMerchant ? 'Edit Merchant' : 'Merchant Baru' }}
            </h3>
            <button
              type="button"
              class="min-h-10 min-w-10 -mr-1.5 rounded-xl flex items-center justify-center text-muted hover:bg-soft"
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
            <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-expense-soft text-xs text-expense">
              {{ errorMsg }}
            </div>

            <div class="space-y-1">
              <label for="merchant-name" class="block text-[11px] font-semibold text-muted">Nama Merchant</label>
              <input
                id="merchant-name"
                v-model="name"
                type="text"
                required
                placeholder="Misal: Mirota, Alfamart"
                class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink"
              />
            </div>

            <div class="space-y-1">
              <label for="merchant-note" class="block text-[11px] font-semibold text-muted">Catatan (Opsional)</label>
              <input
                id="merchant-note"
                v-model="note"
                type="text"
                placeholder="Contoh: Dekat rumah, langganan bulanan"
                class="w-full min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink"
              />
            </div>
          </form>

          <div class="shrink-0 px-4 pt-2.5 safe-bottom-sheet bg-dock backdrop-blur-md border-t border-soft flex items-center justify-end gap-2">
            <button
              type="button"
              class="h-11 px-4 rounded-full bg-soft text-xs font-semibold text-muted"
              @click="closeForm"
            >
              Batal
            </button>
            <button
              type="submit"
              form="cataty-merchant-form"
              class="h-11 px-5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-md shadow-primary/25"
            >
              Simpan
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
