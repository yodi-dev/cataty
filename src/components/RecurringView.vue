<script setup>
import { ref, computed, watch } from 'vue'
import { Plus, Repeat, Check, Pause, Play, Pencil, Trash2 } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah, formatTanggalSingkat } from '../utils/format.js'
import { useClock } from '../composables/useClock.js'
import { useModalBehavior } from '../composables/useModalBehavior.js'

const props = defineProps({
  recurringList: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() },
  categories: { type: Array, default: () => [] },
  confirmingIds: { type: Object, default: () => new Set() }
})

const emit = defineEmits(['create', 'update', 'delete', 'confirm', 'toggle'])

const { todayDate } = useClock()
const showForm = ref(false)
const editingRec = ref(null)
const confirmDeleteRec = ref(null)

useModalBehavior(
  () => Boolean(confirmDeleteRec.value),
  () => {
    confirmDeleteRec.value = null
  }
)
const title = ref('')
const txType = ref('expense')
const amount = ref(0)
const accountId = ref('')
const fromAccountId = ref('')
const toAccountId = ref('')
const categoryId = ref('')
const frequency = ref('monthly')
const nextDueDate = ref(todayDate.value)
const errorMsg = ref('')

const frequencyLabels = {
  daily: 'Harian',
  weekly: 'Mingguan',
  monthly: 'Bulanan',
  yearly: 'Tahunan'
}

const isInsufficientBalance = (rec) => {
  if (!rec?.is_active || (rec.type !== 'expense' && rec.type !== 'transfer')) return false
  const sourceId = rec.type === 'transfer' ? rec.from_account_id : rec.account_id
  if (!sourceId) return true
  return (props.accountBalances?.get?.(sourceId) ?? 0) < rec.amount
}

const typeLabels = {
  expense: 'Pengeluaran',
  income: 'Pemasukan',
  transfer: 'Transfer'
}

const activeAccounts = computed(() => props.accounts.filter((a) => a.is_active))
const accountsById = computed(() => new Map(props.accounts.map((a) => [a.id, a])))

const selectableAccounts = computed(() => {
  const editing = editingRec.value
  const refIds = new Set(
    editing ? [editing.account_id, editing.from_account_id, editing.to_account_id].filter(Boolean) : []
  )
  return props.accounts.filter((a) => a.is_active || refIds.has(a.id))
})

const formatAccountSummary = (rec) => {
  if (rec.type === 'transfer') {
    const fromName = accountsById.value.get(rec.from_account_id)?.name || 'Akun hilang'
    const toName = accountsById.value.get(rec.to_account_id)?.name || 'Akun hilang'
    return `${fromName} → ${toName}`
  }
  return accountsById.value.get(rec.account_id)?.name || 'Akun hilang'
}
const categoriesById = computed(() => new Map(props.categories.map((c) => [c.id, c])))

const selectableCategories = computed(() => {
  if (txType.value === 'transfer') return []
  const editingCategoryId =
    editingRec.value?.type === txType.value ? editingRec.value?.category_id : null
  const pool = props.categories.filter(
    (c) => c.type === txType.value && (c.is_active || c.id === editingCategoryId)
  )

  const parents = pool.filter((c) => !c.parent_id)
  const childrenByParent = new Map()
  for (const cat of pool) {
    if (!cat.parent_id) continue
    if (!childrenByParent.has(cat.parent_id)) childrenByParent.set(cat.parent_id, [])
    childrenByParent.get(cat.parent_id).push(cat)
  }

  const ordered = []
  const placedIds = new Set()
  const formatCategory = (cat) => ({
    ...cat,
    displayName: `${cat.parent_id ? '↳ ' : ''}${cat.name}${cat.is_active ? '' : ' (Diarsipkan)'}`
  })

  for (const parent of parents) {
    ordered.push(formatCategory(parent))
    placedIds.add(parent.id)
    for (const child of childrenByParent.get(parent.id) || []) {
      ordered.push(formatCategory(child))
      placedIds.add(child.id)
    }
  }
  for (const cat of pool) {
    if (!placedIds.has(cat.id)) ordered.push(formatCategory(cat))
  }
  return ordered
})

const syncCategoryForCurrentType = () => {
  if (txType.value === 'transfer') return
  const valid = selectableCategories.value.some((c) => c.id === categoryId.value)
  if (!valid) {
    categoryId.value = selectableCategories.value[0]?.id || ''
  }
}

watch([txType, selectableCategories], () => {
  syncCategoryForCurrentType()
}, { immediate: true })

const openCreate = () => {
  editingRec.value = null
  title.value = ''
  txType.value = 'expense'
  amount.value = 0
  accountId.value = activeAccounts.value[0]?.id || ''
  fromAccountId.value = activeAccounts.value[0]?.id || ''
  toAccountId.value = activeAccounts.value[1]?.id || activeAccounts.value[0]?.id || ''
  categoryId.value = ''
  syncCategoryForCurrentType()
  frequency.value = 'monthly'
  nextDueDate.value = todayDate.value
  errorMsg.value = ''
  showForm.value = true
}

const openEdit = (rec) => {
  editingRec.value = rec
  title.value = rec.title
  txType.value = rec.type
  amount.value = rec.amount
  accountId.value = rec.account_id || activeAccounts.value[0]?.id || ''
  fromAccountId.value = rec.from_account_id || activeAccounts.value[0]?.id || ''
  toAccountId.value = rec.to_account_id || activeAccounts.value[1]?.id || activeAccounts.value[0]?.id || ''
  categoryId.value = rec.category_id || ''
  if (rec.type !== 'transfer') {
    syncCategoryForCurrentType()
  }
  frequency.value = rec.frequency || 'monthly'
  nextDueDate.value = rec.next_due_date || todayDate.value
  errorMsg.value = ''
  showForm.value = true
}

const handleSave = () => {
  errorMsg.value = ''
  if (txType.value !== 'transfer') {
    syncCategoryForCurrentType()
  }
  const payload = {
    title: title.value,
    type: txType.value,
    amount: amount.value,
    account_id: txType.value === 'transfer' ? null : accountId.value,
    from_account_id: txType.value === 'transfer' ? fromAccountId.value : null,
    to_account_id: txType.value === 'transfer' ? toAccountId.value : null,
    category_id: txType.value === 'transfer' ? null : categoryId.value,
    frequency: frequency.value,
    next_due_date: nextDueDate.value
  }
  const onDone = () => {
    showForm.value = false
    editingRec.value = null
  }
  const onError = (err) => {
    errorMsg.value = err?.message || 'Gagal menyimpan jadwal berulang.'
  }

  if (editingRec.value) {
    emit('update', { id: editingRec.value.id, payload, onDone, onError })
  } else {
    emit('create', { payload, onDone, onError })
  }
}

const handleConfirmDelete = () => {
  if (!confirmDeleteRec.value) return
  emit('delete', confirmDeleteRec.value.id)
  confirmDeleteRec.value = null
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-base font-bold text-slate-900">Transaksi Berulang</h2>
        <p class="text-xs text-slate-600">Konfirmasi 1-tap saat jatuh tempo</p>
      </div>
      <button
        type="button"
        class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5"
        @click="openCreate"
      >
        <Plus class="w-4 h-4" aria-hidden="true" />
        <span>Tambah Jadwal</span>
      </button>
    </div>

    <form
      v-if="showForm"
      class="bg-white border border-sky-200 rounded-2xl p-4 space-y-3"
      @submit.prevent="handleSave"
    >
      <h3 class="text-sm font-bold text-slate-900">
        {{ editingRec ? 'Edit Jadwal Berulang' : 'Jadwal Berulang Baru' }}
      </h3>
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="rec-title" class="text-xs font-semibold text-slate-700">Judul</label>
          <input
            id="rec-title"
            v-model="title"
            type="text"
            required
            placeholder="Contoh: Kos Bulanan, Wi-Fi"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <div class="space-y-1">
          <label for="rec-type" class="text-xs font-semibold text-slate-700">Jenis</label>
          <select
            id="rec-type"
            v-model="txType"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
            <option value="transfer">Transfer</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <template v-if="txType === 'transfer'">
          <select
            v-model="fromAccountId"
            aria-label="Akun asal transfer berulang"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in selectableAccounts" :key="acc.id" :value="acc.id">
              Dari: {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
            </option>
          </select>
          <select
            v-model="toAccountId"
            aria-label="Akun tujuan transfer berulang"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in selectableAccounts" :key="acc.id" :value="acc.id">
              Ke: {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
            </option>
          </select>
        </template>
        <template v-else>
          <select
            v-model="accountId"
            aria-label="Akun transaksi berulang"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in selectableAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}{{ !acc.is_active ? ' (Diarsipkan)' : '' }}
            </option>
          </select>
          <select
            id="rec-category"
            :key="txType"
            v-model="categoryId"
            aria-label="Kategori transaksi berulang"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="cat in selectableCategories" :key="cat.id" :value="cat.id">
              {{ cat.displayName }}
            </option>
          </select>
        </template>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <CurrencyInput id="rec-amount" v-model="amount" aria-label="Nominal transaksi berulang" required />
        <select
          id="rec-freq"
          v-model="frequency"
          aria-label="Frekuensi transaksi berulang"
          class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        >
          <option value="daily">Harian</option>
          <option value="weekly">Mingguan</option>
          <option value="monthly">Bulanan</option>
          <option value="yearly">Tahunan</option>
        </select>
        <input
          id="rec-due"
          v-model="nextDueDate"
          type="date"
          aria-label="Tanggal jatuh tempo berikutnya"
          required
          class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        />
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
          Simpan Jadwal
        </button>
      </div>
    </form>

    <div
      v-if="recurringList.length === 0"
      class="bg-white border border-sky-100 rounded-2xl p-6 text-center text-xs text-slate-600"
    >
      Belum ada jadwal transaksi berulang.
    </div>

    <div v-else class="space-y-2.5">
      <article
        v-for="rec in recurringList"
        :key="rec.id"
        class="bg-white border border-sky-100 rounded-2xl p-4 space-y-2.5"
      >
        <div class="space-y-1.5">
          <div class="flex items-start gap-2">
            <Repeat class="w-4 h-4 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
            <h3 class="text-sm font-bold text-slate-900 leading-snug break-words">
              {{ rec.title }}
            </h3>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800">
              {{ frequencyLabels[rec.frequency] || rec.frequency }}
            </span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
              {{ typeLabels[rec.type] || rec.type }}
              <template v-if="rec.type !== 'transfer' && categoriesById.get(rec.category_id)?.name">
                &bull; {{ categoriesById.get(rec.category_id).name }}
              </template>
            </span>
            <span
              v-if="rec.is_active && rec.next_due_date <= todayDate"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700"
            >
              Jatuh Tempo
            </span>
            <span
              v-if="isInsufficientBalance(rec)"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700"
            >
              Saldo kurang
            </span>
            <span
              v-if="!rec.is_active"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600"
            >
              Dijeda
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-50">
          <div class="min-w-0">
            <p class="text-base font-bold tabular-nums text-slate-900">
              {{ formatRupiah(rec.amount) }}
            </p>
            <p class="text-[11px] text-slate-600 break-words">
              {{ formatAccountSummary(rec) }} &bull; Berikutnya: {{ formatTanggalSingkat(rec.next_due_date) }}
            </p>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <button
              v-if="rec.is_active"
              type="button"
              :disabled="confirmingIds?.has?.(rec.id)"
              class="min-h-10 px-3 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-60"
              @click="emit('confirm', rec.id)"
            >
              <Check class="w-3.5 h-3.5" aria-hidden="true" />
              <span>{{ confirmingIds?.has?.(rec.id) ? 'Mencatat...' : 'Catat' }}</span>
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-slate-600 hover:bg-sky-50 flex items-center justify-center"
              :aria-label="`Edit jadwal ${rec.title}`"
              @click="openEdit(rec)"
            >
              <Pencil class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center"
              :aria-label="rec.is_active ? 'Jeda jadwal' : 'Aktifkan jadwal'"
              @click="emit('toggle', { id: rec.id, isActive: !rec.is_active })"
            >
              <Pause v-if="rec.is_active" class="w-4 h-4" aria-hidden="true" />
              <Play v-else class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center"
              :aria-label="`Hapus jadwal ${rec.title}`"
              @click="confirmDeleteRec = rec"
            >
              <Trash2 class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Confirm Delete Recurring -->
    <div
      v-if="confirmDeleteRec"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi hapus jadwal berulang"
      @click.self="confirmDeleteRec = null"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-slate-900">Hapus Jadwal Berulang?</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Jadwal <strong>{{ confirmDeleteRec.title }}</strong> akan dihapus. Transaksi yang sudah tercatat sebelumnya tetap aman.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
            @click="confirmDeleteRec = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold"
            @click="handleConfirmDelete"
          >
            Ya, Hapus
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
