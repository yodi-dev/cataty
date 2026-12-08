<script setup>
import { ref, computed, watch } from 'vue'
import { Plus, Repeat, Check, Pause, Play } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah, formatTanggalSingkat, getJakartaDateInput } from '../utils/format.js'

const props = defineProps({
  recurringList: { type: Array, default: () => [] },
  accounts: { type: Array, default: () => [] },
  categories: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'confirm', 'toggle'])

const showForm = ref(false)
const title = ref('')
const txType = ref('expense')
const amount = ref(0)
const accountId = ref('')
const fromAccountId = ref('')
const toAccountId = ref('')
const categoryId = ref('')
const frequency = ref('monthly')
const nextDueDate = ref(getJakartaDateInput().slice(0, 10))
const errorMsg = ref('')

const activeAccounts = computed(() => props.accounts.filter((a) => a.is_active))
const categoriesByType = computed(() =>
  props.categories.filter((c) => c.type === txType.value && c.is_active)
)
const todayDate = getJakartaDateInput().slice(0, 10)

watch(txType, (nextType) => {
  if (nextType === 'transfer') return
  const valid = categoriesByType.value.some((c) => c.id === categoryId.value)
  if (!valid) {
    categoryId.value = categoriesByType.value[0]?.id || ''
  }
})

const openCreate = () => {
  title.value = ''
  txType.value = 'expense'
  amount.value = 0
  accountId.value = activeAccounts.value[0]?.id || ''
  fromAccountId.value = activeAccounts.value[0]?.id || ''
  toAccountId.value = activeAccounts.value[1]?.id || activeAccounts.value[0]?.id || ''
  categoryId.value = categoriesByType.value[0]?.id || ''
  frequency.value = 'monthly'
  nextDueDate.value = todayDate
  errorMsg.value = ''
  showForm.value = true
}

const handleSave = () => {
  errorMsg.value = ''
  emit('create', {
    payload: {
      title: title.value,
      type: txType.value,
      amount: amount.value,
      account_id: txType.value === 'transfer' ? null : accountId.value,
      from_account_id: txType.value === 'transfer' ? fromAccountId.value : null,
      to_account_id: txType.value === 'transfer' ? toAccountId.value : null,
      category_id: txType.value === 'transfer' ? null : categoryId.value,
      frequency: frequency.value,
      next_due_date: nextDueDate.value
    },
    onDone: () => {
      showForm.value = false
    },
    onError: (err) => {
      errorMsg.value = err?.message || 'Gagal membuat jadwal berulang.'
    }
  })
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
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label class="text-xs font-semibold text-slate-700">Judul</label>
          <input
            v-model="title"
            type="text"
            required
            placeholder="Contoh: Kos Bulanan, Wi-Fi"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <div class="space-y-1">
          <label class="text-xs font-semibold text-slate-700">Jenis</label>
          <select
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
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in activeAccounts" :key="acc.id" :value="acc.id">
              Dari: {{ acc.name }}
            </option>
          </select>
          <select
            v-model="toAccountId"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in activeAccounts" :key="acc.id" :value="acc.id">
              Ke: {{ acc.name }}
            </option>
          </select>
        </template>
        <template v-else>
          <select
            v-model="accountId"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="acc in activeAccounts" :key="acc.id" :value="acc.id">
              {{ acc.name }}
            </option>
          </select>
          <select
            v-model="categoryId"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="cat in categoriesByType" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>
        </template>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <CurrencyInput v-model="amount" required />
        <select
          v-model="frequency"
          class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
        >
          <option value="weekly">Mingguan</option>
          <option value="monthly">Bulanan</option>
          <option value="yearly">Tahunan</option>
        </select>
        <input
          v-model="nextDueDate"
          type="date"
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

    <div v-else class="space-y-2">
      <article
        v-for="rec in recurringList"
        :key="rec.id"
        class="bg-white border border-sky-100 rounded-2xl p-4 flex items-center justify-between gap-3"
      >
        <div class="min-w-0 space-y-0.5">
          <div class="flex items-center gap-2">
            <Repeat class="w-3.5 h-3.5 text-sky-700 shrink-0" aria-hidden="true" />
            <h3 class="text-sm font-bold text-slate-900 truncate">{{ rec.title }}</h3>
            <span
              v-if="rec.is_active && rec.next_due_date <= todayDate"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700"
            >
              Jatuh Tempo
            </span>
          </div>
          <p class="text-xs text-slate-600 tabular-nums">
            {{ formatRupiah(rec.amount) }} • Berikutnya: {{ formatTanggalSingkat(rec.next_due_date) }}
          </p>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button
            v-if="rec.is_active"
            type="button"
            class="min-h-10 px-3 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1"
            @click="emit('confirm', rec.id)"
          >
            <Check class="w-3.5 h-3.5" aria-hidden="true" />
            <span>Catat</span>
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
        </div>
      </article>
    </div>
  </div>
</template>
