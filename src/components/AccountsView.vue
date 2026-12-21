<script setup>
import { ref, computed } from 'vue'
import { Plus, Archive, RotateCcw, Pencil, Scale } from '@lucide/vue'
import CurrencyInput from './CurrencyInput.vue'
import { formatRupiah } from '../utils/format.js'

const props = defineProps({
  accounts: { type: Array, default: () => [] },
  accountBalances: { type: Object, default: () => new Map() }
})

const emit = defineEmits(['create', 'update', 'reconcile'])

const showForm = ref(false)
const editingAcc = ref(null)
const formName = ref('')
const formType = ref('bank')
const formOpeningBalance = ref(0)
const formIncludeAvailable = ref(true)
const errorMsg = ref('')

const accountTypeLabels = {
  cash: 'Tunai',
  bank: 'Bank',
  e_wallet: 'E-Wallet',
  savings: 'Tabungan',
  investment: 'Investasi',
  other: 'Lainnya'
}

const accountTypeOrder = {
  cash: 1,
  bank: 2,
  e_wallet: 3,
  savings: 4,
  investment: 5,
  other: 6
}

const activeAccounts = computed(() =>
  props.accounts
    .filter((a) => a.is_active)
    .sort((a, b) => {
      const orderDiff = (accountTypeOrder[a.type] ?? 99) - (accountTypeOrder[b.type] ?? 99)
      if (orderDiff !== 0) return orderDiff
      return String(a.name).localeCompare(String(b.name), 'id')
    })
)

const totalAvailable = computed(() =>
  activeAccounts.value
    .filter((a) => a.include_in_available_balance)
    .reduce((sum, a) => sum + (props.accountBalances.get(a.id) ?? 0), 0)
)

const totalNonAvailable = computed(() =>
  activeAccounts.value
    .filter((a) => !a.include_in_available_balance)
    .reduce((sum, a) => sum + (props.accountBalances.get(a.id) ?? 0), 0)
)

const archivedAccounts = computed(() => props.accounts.filter((a) => !a.is_active))

const confirmArchiveAcc = ref(null)

const requestArchiveAccount = (acc) => {
  const balance = props.accountBalances.get(acc.id) ?? 0
  if (balance !== 0) {
    confirmArchiveAcc.value = acc
    return
  }
  emit('update', { id: acc.id, patch: { is_active: false } })
}

const confirmArchive = () => {
  if (!confirmArchiveAcc.value) return
  emit('update', { id: confirmArchiveAcc.value.id, patch: { is_active: false } })
  confirmArchiveAcc.value = null
}

const openCreate = () => {
  editingAcc.value = null
  formName.value = ''
  formType.value = 'bank'
  formOpeningBalance.value = 0
  formIncludeAvailable.value = true
  errorMsg.value = ''
  showForm.value = true
}

const openEdit = (acc) => {
  editingAcc.value = acc
  formName.value = acc.name
  formType.value = acc.type
  formOpeningBalance.value = acc.opening_balance
  formIncludeAvailable.value = acc.include_in_available_balance
  errorMsg.value = ''
  showForm.value = true
}

const handleSave = () => {
  errorMsg.value = ''
  const onError = (err) => {
    errorMsg.value = err?.message || 'Gagal menyimpan akun.'
  }
  const onDone = () => {
    showForm.value = false
  }

  if (editingAcc.value) {
    emit('update', {
      id: editingAcc.value.id,
      patch: {
        name: formName.value,
        type: formType.value,
        include_in_available_balance: formIncludeAvailable.value
      },
      onDone,
      onError
    })
  } else {
    emit('create', {
      payload: {
        name: formName.value,
        type: formType.value,
        opening_balance: formOpeningBalance.value,
        include_in_available_balance: formIncludeAvailable.value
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
        <h2 class="text-base font-bold text-slate-900">Kelola Akun</h2>
        <p class="text-xs text-slate-600">Saldo dihitung otomatis dari ledger transaksi</p>
      </div>
      <button
        type="button"
        class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-sky-800"
        @click="openCreate"
      >
        <Plus class="w-4 h-4" aria-hidden="true" />
        <span>Tambah Akun</span>
      </button>
    </div>

    <!-- Ringkasan Total Available vs Non-Available -->
    <div class="grid grid-cols-2 gap-2.5">
      <div class="bg-white border border-sky-100 rounded-2xl p-3.5 min-w-0">
        <p class="text-[11px] font-medium text-slate-600">Total Available</p>
        <p class="text-xs sm:text-sm font-bold tabular-nums text-emerald-700 mt-0.5 break-words">
          {{ formatRupiah(totalAvailable) }}
        </p>
      </div>
      <div class="bg-white border border-sky-100 rounded-2xl p-3.5 min-w-0">
        <p class="text-[11px] font-medium text-slate-600">Total Non-Available</p>
        <p class="text-xs sm:text-sm font-bold tabular-nums text-slate-700 mt-0.5 break-words">
          {{ formatRupiah(totalNonAvailable) }}
        </p>
      </div>
    </div>

    <!-- Form Tambah/Edit -->
    <form
      v-if="showForm"
      class="bg-white border border-sky-200 rounded-2xl p-4 space-y-3"
      @submit.prevent="handleSave"
    >
      <h3 class="text-sm font-bold text-slate-900">
        {{ editingAcc ? 'Edit Akun' : 'Akun Baru' }}
      </h3>
      <div v-if="errorMsg" role="alert" class="p-2.5 rounded-xl bg-rose-50 text-xs text-rose-700">
        {{ errorMsg }}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <label for="acc-name" class="text-xs font-semibold text-slate-700">Nama Akun</label>
          <input
            id="acc-name"
            v-model="formName"
            type="text"
            required
            placeholder="Contoh: BCA, GoPay, Dana Darurat"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          />
        </div>
        <div class="space-y-1">
          <label for="acc-type" class="text-xs font-semibold text-slate-700">Jenis Akun</label>
          <select
            id="acc-type"
            v-model="formType"
            class="w-full min-h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
          >
            <option v-for="(label, key) in accountTypeLabels" :key="key" :value="key">
              {{ label }}
            </option>
          </select>
        </div>
      </div>

      <div v-if="!editingAcc" class="space-y-1">
        <label for="acc-opening" class="text-xs font-semibold text-slate-700">Saldo Awal</label>
        <CurrencyInput id="acc-opening" v-model="formOpeningBalance" />
      </div>

      <div class="space-y-2 pt-1">
        <label class="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input v-model="formIncludeAvailable" type="checkbox" class="w-4 h-4 accent-sky-700" />
          <span>Masukkan ke hitungan <strong>Available Balance</strong> (uang siap pakai)</span>
        </label>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button
          type="button"
          class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
          @click="showForm = false"
        >
          Batal
        </button>
        <button
          type="submit"
          class="min-h-11 px-4 rounded-xl bg-sky-700 text-white text-xs font-semibold"
        >
          Simpan
        </button>
      </div>
    </form>

    <!-- Active Accounts -->
    <div class="space-y-2.5">
      <article
        v-for="acc in activeAccounts"
        :key="acc.id"
        class="bg-white border border-sky-100 rounded-2xl p-4 space-y-2.5"
      >
        <div class="space-y-1.5">
          <h3 class="text-sm font-bold text-slate-900 leading-snug break-words">
            {{ acc.name }}
          </h3>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 text-sky-800">
              {{ accountTypeLabels[acc.type] || acc.type }}
            </span>
            <span
              v-if="acc.include_in_available_balance"
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700"
            >
              Available
            </span>
            <span
              v-else
              class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600"
            >
              Non-Available
            </span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 pt-2 border-t border-sky-50">
          <p class="text-base font-bold tabular-nums text-slate-900">
            {{ formatRupiah(accountBalances.get(acc.id) ?? 0) }}
          </p>

          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-sky-700 hover:bg-sky-50 flex items-center justify-center"
              :aria-label="`Cocokkan saldo ${acc.name}`"
              title="Cocokkan Saldo (Reconcile)"
              @click="emit('reconcile', acc)"
            >
              <Scale class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-xl text-slate-600 hover:bg-sky-50 flex items-center justify-center"
              :aria-label="`Edit akun ${acc.name}`"
              @click="openEdit(acc)"
            >
              <Pencil class="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="min-h-11 min-w-11 rounded-xl text-slate-600 hover:bg-amber-50 hover:text-amber-700 flex items-center justify-center"
              :aria-label="`Arsipkan akun ${acc.name}`"
              @click="requestArchiveAccount(acc)"
            >
              <Archive class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Archived Accounts -->
    <div v-if="archivedAccounts.length > 0" class="space-y-2 pt-2">
      <h3 class="text-xs font-semibold text-slate-500 uppercase tracking-wider">Diarsipkan</h3>
      <div
        v-for="acc in archivedAccounts"
        :key="acc.id"
        class="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center justify-between"
      >
        <div>
          <p class="text-xs font-semibold text-slate-700">{{ acc.name }}</p>
          <p class="text-xs tabular-nums text-slate-500">
            {{ formatRupiah(accountBalances.get(acc.id) ?? 0) }}
          </p>
        </div>
        <button
          type="button"
          class="min-h-11 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-sky-700 flex items-center gap-1"
          :aria-label="`Aktifkan kembali akun ${acc.name}`"
          @click="emit('update', { id: acc.id, patch: { is_active: true } })"
        >
          <RotateCcw class="w-3.5 h-3.5" aria-hidden="true" />
          <span>Aktifkan</span>
        </button>
      </div>
    </div>

    <!-- Konfirmasi Arsip Akun Bersaldo -->
    <div
      v-if="confirmArchiveAcc"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi arsip akun bersaldo"
      @click.self="confirmArchiveAcc = null"
    >
      <div class="w-full max-w-sm bg-white rounded-2xl p-5 space-y-4 shadow-xl">
        <h3 class="text-base font-bold text-slate-900">Arsipkan Akun Bersaldo?</h3>
        <p class="text-xs text-slate-600 leading-relaxed">
          Akun <strong>{{ confirmArchiveAcc.name }}</strong> masih memiliki saldo
          <strong class="tabular-nums">{{ formatRupiah(accountBalances.get(confirmArchiveAcc.id) ?? 0) }}</strong>.
          Jika diarsipkan, saldonya tidak akan dihitung pada <strong>Available Balance</strong>,
          <strong>Total Aset</strong>, dan <strong>Net Worth</strong>.
        </p>
        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
            @click="confirmArchiveAcc = null"
          >
            Batal
          </button>
          <button
            type="button"
            class="min-h-11 px-4 rounded-xl bg-amber-700 text-white text-xs font-semibold"
            @click="confirmArchive"
          >
            Tetap Arsipkan
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
