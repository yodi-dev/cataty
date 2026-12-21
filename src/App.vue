<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import {
  Cloud,
  Home,
  History,
  Plus,
  PieChart,
  LayoutGrid,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Wallet,
  Tags,
  Store,
  ChevronRight,
  CreditCard,
  Target,
  Repeat,
  HardDriveDownload,
  Heart,
  Eye,
  EyeOff
} from '@lucide/vue'
import db from './db/index.js'
import { useCatatyDB } from './composables/useCatatyDB.js'
import { useGoogleDrive } from './composables/useGoogleDrive.js'
import { useClock } from './composables/useClock.js'
import {
  exportDatabaseSnapshot,
  restoreDatabaseSnapshot,
  generateTransactionsCsv
} from './utils/exportHelper.js'
import { formatRupiah, formatTanggalSingkat, getJakartaDateInput, getMonthEndDate } from './utils/format.js'
import TransactionFormModal from './components/TransactionFormModal.vue'
import TransactionHistoryView from './components/TransactionHistoryView.vue'
import AccountsView from './components/AccountsView.vue'
import CategoriesView from './components/CategoriesView.vue'
import MerchantsView from './components/MerchantsView.vue'
import ReconcileModal from './components/ReconcileModal.vue'
import DebtsView from './components/DebtsView.vue'
import BudgetsView from './components/BudgetsView.vue'
import RecurringView from './components/RecurringView.vue'
import ReportsView from './components/ReportsView.vue'
import BackupSettingsView from './components/BackupSettingsView.vue'

const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'
const { todayDate, currentMonthKey, initClockWatchers } = useClock()
const drive = useGoogleDrive(db)
const store = useCatatyDB({
  onMutated: () => drive.scheduleAutoBackup()
})
drive.onRestoredCallback = () => store.reloadAll()

const activeTab = ref('beranda')
const moreSubView = ref('menu') // 'menu' | 'accounts' | 'categories' | 'merchants' | 'receivables' | 'debts' | 'budgets' | 'recurring'
const txModalOpen = ref(false)
const txModalType = ref('expense')
const editingTx = ref(null)
const editingTxItems = ref([])
const reconcileTargetAcc = ref(null)
const historyPresetFilter = ref(null)
const toastMessage = ref('')
const toastTone = ref('info')
let toastTimer = null

const ASSET_PRIVACY_STORAGE_KEY = 'cataty_hide_asset_metrics'

const loadAssetPrivacyPref = () => {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem(ASSET_PRIVACY_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

const hideAssetMetrics = ref(loadAssetPrivacyPref())

const toggleAssetMetricsVisibility = () => {
  hideAssetMetrics.value = !hideAssetMetrics.value
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ASSET_PRIVACY_STORAGE_KEY, String(hideAssetMetrics.value))
    }
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
}

const showToast = (msg, { tone = 'info' } = {}) => {
  toastTone.value = tone
  toastMessage.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMessage.value = ''
  }, tone === 'error' ? 4500 : 3000)
}

onMounted(() => {
  initClockWatchers()
  store.init().catch((err) => {
    showToast(err?.message || 'Gagal membuka database lokal.', { tone: 'error' })
  })
  drive.initNetworkWatchers()
})

const navItems = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'riwayat', label: 'Riwayat', icon: History },
  { id: 'laporan', label: 'Laporan', icon: PieChart },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid }
]

const recentTransactions = computed(() =>
  store.transactions.value
    .filter((tx) => !tx.deleted_at)
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))
    .slice(0, 6)
)

const activeViewKey = computed(() =>
  activeTab.value === 'lainnya' ? `lainnya-${moreSubView.value}` : activeTab.value
)

watch(activeViewKey, () => {
  if (typeof window !== 'undefined' && window.scrollY > 16) {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
})

const switchTab = (tabId) => {
  if (activeTab.value === 'riwayat' && tabId !== 'riwayat') {
    historyPresetFilter.value = null
  }
  activeTab.value = tabId
  if (tabId === 'lainnya') {
    moreSubView.value = 'menu'
  }
}

const openAddTransaction = (type = 'expense') => {
  editingTx.value = null
  editingTxItems.value = []
  txModalType.value = type
  txModalOpen.value = true
}

const openEditTransaction = ({ transaction, items }) => {
  editingTx.value = transaction
  editingTxItems.value = items
  txModalType.value = transaction.type
  txModalOpen.value = true
}

const handleSaveTransaction = async ({ id, payload, onDone, onError }) => {
  try {
    if (id) {
      await store.updateTransaction(id, payload)
      showToast('Transaksi berhasil diperbarui.')
    } else {
      await store.createTransaction(payload)
      showToast('Transaksi berhasil dicatat.')
    }
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleDeleteTransaction = async (id) => {
  try {
    await store.deleteTransaction(id)
    showToast('Transaksi dihapus dan saldo diperbarui.')
  } catch (err) {
    showToast(err?.message || 'Gagal menghapus transaksi.', { tone: 'error' })
  }
}

const handleCreateMerchant = async ({ name, onCreated }) => {
  try {
    const created = await store.createMerchant({ name })
    onCreated?.(created)
    showToast(`Merchant "${created.name}" ditambahkan.`)
  } catch (err) {
    showToast(err?.message || 'Gagal menambah merchant.', { tone: 'error' })
  }
}

const handleAccountCreate = async ({ payload, onDone, onError }) => {
  try {
    await store.createAccount(payload)
    showToast('Akun baru berhasil dibuat.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleAccountUpdate = async ({ id, patch, onDone, onError }) => {
  try {
    await store.updateAccount(id, patch)
    showToast('Akun diperbarui.')
    onDone?.()
  } catch (err) {
    if (onError) onError(err)
    else showToast(err?.message || 'Gagal memperbarui akun.', { tone: 'error' })
  }
}

const handleCategoryCreate = async ({ payload, onDone, onError }) => {
  try {
    await store.createCategory(payload)
    showToast('Kategori baru ditambahkan.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleCategoryUpdate = async ({ id, patch, onDone, onError }) => {
  try {
    await store.updateCategory(id, patch)
    showToast('Kategori diperbarui.')
    onDone?.()
  } catch (err) {
    if (onError) onError(err)
    else showToast(err?.message || 'Gagal memperbarui kategori.', { tone: 'error' })
  }
}

const handleCategoryDeleteOrArchive = async (id) => {
  try {
    const res = await store.deleteOrArchiveCategory(id)
    showToast(
      res.action === 'archived'
        ? 'Kategori sudah dipakai transaksi sehingga diarsipkan.'
        : 'Kategori dihapus.'
    )
  } catch (err) {
    showToast(err?.message || 'Gagal memproses kategori.', { tone: 'error' })
  }
}

const handleMerchantCreate = async ({ payload, onDone, onError }) => {
  try {
    await store.createMerchant(payload)
    showToast('Merchant ditambahkan.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleMerchantUpdate = async ({ id, patch, onDone, onError }) => {
  try {
    await store.updateMerchant(id, patch)
    showToast('Merchant diperbarui.')
    onDone?.()
  } catch (err) {
    if (onError) onError(err)
    else showToast(err?.message || 'Gagal memperbarui merchant.', { tone: 'error' })
  }
}

const dueRecurringList = computed(() =>
  store.recurringTransactions.value.filter(
    (r) => r.is_active && r.next_due_date && r.next_due_date <= todayDate.value
  )
)

const currentMonthExpenseBreakdown = computed(() => {
  const monthPrefix = currentMonthKey.value
  return store.getBreakdown({
    type: 'expense',
    startDate: `${monthPrefix}-01`,
    endDate: getMonthEndDate(monthPrefix)
  })
})

const openCategoryHistory = (preset) => {
  historyPresetFilter.value = { ...preset }
  activeTab.value = 'riwayat'
}

const handleReconcileSubmit = async ({ payload, onDone, onError }) => {
  try {
    await store.reconcileAccountBalance(payload)
    showToast('Saldo akun berhasil dicocokkan.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleReceivableCreate = async ({ payload, onDone, onError }) => {
  try {
    await store.createReceivable(payload)
    showToast('Piutang/talangan dicatat.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleReceivablePay = async ({ payload, onDone, onError }) => {
  try {
    await store.recordReceivablePayment(payload)
    showToast('Pembayaran piutang dicatat.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleReceivableDelete = async (id) => {
  try {
    await store.deleteReceivable(id)
    showToast('Catatan piutang dihapus.')
  } catch (err) {
    showToast(err?.message || 'Gagal menghapus piutang.')
  }
}

const handleDebtCreate = async ({ payload, onDone, onError }) => {
  try {
    await store.createDebt(payload)
    showToast('Utang dicatat.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleDebtPay = async ({ payload, onDone, onError }) => {
  try {
    await store.recordDebtPayment(payload)
    showToast('Cicilan utang dicatat.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleDebtDelete = async (id) => {
  try {
    await store.deleteDebt(id)
    showToast('Catatan utang dihapus.')
  } catch (err) {
    showToast(err?.message || 'Gagal menghapus utang.')
  }
}

const handleBudgetUpsert = async ({ payload, onDone, onError }) => {
  try {
    await store.upsertBudget(payload)
    showToast('Anggaran disimpan.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleBudgetDelete = async (id) => {
  try {
    await store.deleteBudget(id)
    showToast('Anggaran dihapus.')
  } catch (err) {
    showToast(err?.message || 'Gagal menghapus anggaran.')
  }
}

const handleRecurringCreate = async ({ payload, onDone, onError }) => {
  try {
    await store.createRecurring(payload)
    showToast('Jadwal berulang disimpan.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleRecurringUpdate = async ({ id, payload, onDone, onError }) => {
  try {
    await store.updateRecurring(id, payload)
    showToast('Jadwal berulang diperbarui.')
    onDone?.()
  } catch (err) {
    onError?.(err)
  }
}

const handleRecurringDelete = async (id) => {
  try {
    await store.deleteRecurring(id)
    showToast('Jadwal berulang dihapus.')
  } catch (err) {
    showToast(err?.message || 'Gagal menghapus jadwal berulang.')
  }
}

const isRecurringInsufficient = (rec) => {
  if (!rec || (rec.type !== 'expense' && rec.type !== 'transfer')) return false
  const sourceId = rec.type === 'transfer' ? rec.from_account_id : rec.account_id
  return (store.accountBalances.value.get(sourceId) ?? 0) < rec.amount
}

const confirmingRecurringIds = ref(new Set())

const handleRecurringConfirm = async (id) => {
  if (confirmingRecurringIds.value.has(id)) return
  const rec = store.recurringTransactions.value.find((r) => r.id === id)
  const nextSet = new Set(confirmingRecurringIds.value)
  nextSet.add(id)
  confirmingRecurringIds.value = nextSet
  try {
    await store.confirmRecurringTransaction(id, null, {
      expectedDueDate: rec?.next_due_date ?? null
    })
    showToast('Transaksi berulang dicatat.')
  } catch (err) {
    showToast(err?.message || 'Gagal mencatat transaksi berulang.', { tone: 'error' })
  } finally {
    const doneSet = new Set(confirmingRecurringIds.value)
    doneSet.delete(id)
    confirmingRecurringIds.value = doneSet
  }
}

const handleRecurringToggle = async ({ id, isActive }) => {
  try {
    await store.toggleRecurring(id, isActive)
    showToast(isActive ? 'Jadwal diaktifkan.' : 'Jadwal dijeda.')
  } catch (err) {
    showToast(err?.message || 'Gagal mengubah status jadwal berulang.', { tone: 'error' })
  }
}

const downloadBlob = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const handleExportJson = async () => {
  try {
    const snapshot = await exportDatabaseSnapshot(db)
    const datePart = getJakartaDateInput().slice(0, 10)
    downloadBlob(
      JSON.stringify(snapshot, null, 2),
      `cataty-backup-${datePart}.json`,
      'application/json'
    )
    showToast('File JSON cadangan berhasil diunduh.')
  } catch (err) {
    showToast(err?.message || 'Gagal mengekspor file JSON.', { tone: 'error' })
  }
}

const handleImportJson = async ({ snapshot, onDone, onError }) => {
  if (drive.isSyncing?.value) {
    const busyErr = new Error('Tunggu proses sinkronisasi Google Drive selesai sebelum mengimpor JSON.')
    showToast(busyErr.message, { tone: 'error' })
    onError?.(busyErr)
    return
  }
  try {
    await restoreDatabaseSnapshot(db, snapshot)
    await store.reloadAll()
    drive.notifyLocalImport?.()
    onDone?.()
    showToast(
      drive.isConnected?.value
        ? 'Data berhasil dipulihkan dari file JSON. Menunggu sinkronisasi Google Drive.'
        : 'Data berhasil dipulihkan dari file JSON.'
    )
  } catch (err) {
    showToast(err?.message || 'Gagal mengimpor file JSON.', { tone: 'error' })
    onError?.(err)
  }
}

const handleExportCsv = () => {
  const csv = generateTransactionsCsv({
    transactions: store.transactions.value,
    transactionItems: store.transactionItems.value,
    accounts: store.accounts.value,
    categories: store.categories.value,
    merchants: store.merchants.value
  })
  const datePart = getJakartaDateInput().slice(0, 10)
  downloadBlob(`\uFEFF${csv}`, `cataty-transaksi-${datePart}.csv`, 'text/csv;charset=utf-8;')
  showToast('File CSV transaksi berhasil diunduh.')
}

const syncStatusLabel = computed(() => {
  if (!drive.isOnline.value) return 'Offline'
  if (drive.isSyncing?.value || drive.isBackingUp.value) return 'Menyinkronkan...'
  if (!drive.isConnected.value) return 'Offline Ready'
  if (drive.remoteConflictFile?.value) return 'Perlu Konfirmasi'
  if (drive.needsReauth?.value && drive.hasPendingBackup.value) return 'Perlu Sinkron'
  if (drive.hasPendingBackup.value) return 'Pending Sync'
  return 'Tersinkron'
})
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <!-- Top App Bar -->
    <header class="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-sky-100 safe-top-header">
      <div class="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0 shrink-0">
          <div
            class="w-9 h-9 rounded-xl bg-sky-700 text-white flex items-center justify-center shadow-xs shrink-0"
            aria-hidden="true"
          >
            <Cloud class="w-5 h-5" :stroke-width="2" />
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <h1 class="text-base font-bold text-slate-900 leading-tight whitespace-nowrap">Cataty</h1>
              <span
                class="px-1.5 py-0.5 rounded-md bg-sky-50 border border-sky-100 text-[10px] font-semibold text-sky-700 leading-none tabular-nums whitespace-nowrap"
              >
                v{{ appVersion }}
              </span>
            </div>
            <p class="text-[11px] text-slate-600 leading-tight whitespace-nowrap">Keuangan Pribadi</p>
          </div>
        </div>

        <button
          type="button"
          class="min-h-11 max-w-[168px] sm:max-w-none px-2.5 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-medium flex items-center gap-1.5 transition-colors min-w-0"
          :class="
            !drive.isOnline.value || drive.hasPendingBackup.value || drive.remoteConflictFile?.value
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-sky-50 border-sky-100 text-sky-800 hover:bg-sky-100'
          "
          :aria-label="`Status cadangan Google Drive: ${syncStatusLabel}`"
          @click="
            activeTab = 'lainnya';
            moreSubView = 'backup'
          "
        >
          <Cloud class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span class="truncate">{{ syncStatusLabel }}</span>
        </button>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1 max-w-3xl w-full mx-auto px-4 pt-4 pb-28 space-y-4">
      <Transition name="page-fade" mode="out-in">
        <div :key="activeViewKey" class="space-y-4">
          <!-- BERANDA -->
          <template v-if="activeTab === 'beranda'">
        <!-- Hero Available Balance Card -->
        <section
          aria-label="Ringkasan Saldo"
          class="hero-sky-card rounded-2xl p-5 text-white space-y-4"
        >
          <div>
            <p class="text-xs font-medium text-sky-100 uppercase tracking-wider">
              Available Balance
            </p>
            <p class="text-3xl font-bold tracking-tight tabular-nums mt-1">
              {{ formatRupiah(store.todaySummary.value.availableBalance) }}
            </p>
          </div>

          <div class="pt-3 border-t border-white/20 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[11px] font-medium text-sky-100 uppercase tracking-wider">
                Aset &amp; Net Worth
              </p>
              <button
                type="button"
                class="min-h-11 min-w-11 -my-2 -mr-2 rounded-xl text-sky-50 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                :aria-pressed="hideAssetMetrics"
                aria-label="Sembunyikan Total Aset dan Net Worth"
                @click="toggleAssetMetricsVisibility"
              >
                <EyeOff v-if="hideAssetMetrics" class="w-4 h-4" aria-hidden="true" />
                <Eye v-else class="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div class="bg-black/15 rounded-xl px-3 py-2">
                <p class="text-[11px] text-sky-50">Total Aset</p>
                <p class="text-sm font-semibold tabular-nums mt-0.5 text-white">
                  <template v-if="hideAssetMetrics">
                    <span aria-hidden="true">Rp ••••••</span>
                    <span class="sr-only">Nominal disembunyikan</span>
                  </template>
                  <template v-else>
                    {{ formatRupiah(store.todaySummary.value.totalTrackedAssets) }}
                  </template>
                </p>
              </div>
              <div class="bg-black/15 rounded-xl px-3 py-2">
                <p class="text-[11px] text-sky-50">Net Worth</p>
                <p class="text-sm font-semibold tabular-nums mt-0.5 text-white">
                  <template v-if="hideAssetMetrics">
                    <span aria-hidden="true">Rp ••••••</span>
                    <span class="sr-only">Nominal disembunyikan</span>
                  </template>
                  <template v-else>
                    {{ formatRupiah(store.todaySummary.value.netWorth) }}
                  </template>
                </p>
              </div>
            </div>
          </div>
        </section>

        <!-- Ringkasan Hari Ini -->
        <section aria-label="Arus Kas Hari Ini" class="grid grid-cols-2 gap-2.5">
          <div class="bg-white border border-sky-100 rounded-2xl p-3.5">
            <p class="text-[11px] font-medium text-slate-500">Pemasukan Hari Ini</p>
            <p class="text-sm font-bold tabular-nums text-emerald-700 mt-0.5">
              +{{ formatRupiah(store.todaySummary.value.periodIncome) }}
            </p>
          </div>
          <div class="bg-white border border-sky-100 rounded-2xl p-3.5">
            <p class="text-[11px] font-medium text-slate-500">Pengeluaran Hari Ini</p>
            <p class="text-sm font-bold tabular-nums text-rose-700 mt-0.5">
              -{{ formatRupiah(store.todaySummary.value.periodExpense) }}
            </p>
          </div>
        </section>

        <!-- Quick Actions -->
        <section aria-label="Aksi Cepat" class="grid grid-cols-3 gap-2">
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white border border-sky-100 px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
            @click="openAddTransaction('expense')"
          >
            <ArrowUpRight class="w-4 h-4" aria-hidden="true" />
            <span>Pengeluaran</span>
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white border border-sky-100 px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
            @click="openAddTransaction('income')"
          >
            <ArrowDownLeft class="w-4 h-4" aria-hidden="true" />
            <span>Pemasukan</span>
          </button>
          <button
            type="button"
            class="min-h-12 rounded-xl bg-white border border-sky-100 px-3 py-2.5 flex flex-col items-center justify-center gap-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 transition-colors"
            @click="openAddTransaction('transfer')"
          >
            <ArrowLeftRight class="w-4 h-4" aria-hidden="true" />
            <span>Transfer</span>
          </button>
        </section>

        <!-- Pengingat Transaksi Berulang Jatuh Tempo -->
        <section
          v-if="dueRecurringList.length > 0"
          aria-label="Pengingat Transaksi Berulang"
          class="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-2"
        >
          <div class="flex items-center justify-between">
            <p class="text-xs font-bold text-amber-900">
              {{ dueRecurringList.length }} Transaksi Berulang Jatuh Tempo
            </p>
            <button
              type="button"
              class="text-xs font-semibold text-sky-700 hover:underline"
              @click="
                activeTab = 'lainnya';
                moreSubView = 'recurring'
              "
            >
              Kelola
            </button>
          </div>
          <div
            v-for="due in dueRecurringList"
            :key="due.id"
            class="bg-white rounded-xl px-3 py-2 flex items-center justify-between gap-2"
          >
            <div class="min-w-0">
              <p class="text-xs font-semibold text-slate-900 truncate">{{ due.title }}</p>
              <p class="text-[11px] tabular-nums text-slate-500">{{ formatRupiah(due.amount) }}</p>
              <p v-if="isRecurringInsufficient(due)" class="text-[11px] font-medium text-rose-700">
                Saldo akun tidak cukup
              </p>
            </div>
            <button
              type="button"
              :disabled="confirmingRecurringIds.has(due.id)"
              class="min-h-9 px-3 rounded-lg bg-sky-700 text-white text-xs font-semibold shrink-0 disabled:opacity-60"
              @click="handleRecurringConfirm(due.id)"
            >
              {{ confirmingRecurringIds.has(due.id) ? 'Mencatat...' : 'Catat' }}
            </button>
          </div>
        </section>

        <!-- Transaksi Terbaru -->
        <section class="space-y-2">
          <div class="flex items-center justify-between">
            <h2 class="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Transaksi Terbaru
            </h2>
            <button
              v-if="recentTransactions.length > 0"
              type="button"
              class="text-xs font-semibold text-sky-700 hover:underline"
              @click="switchTab('riwayat')"
            >
              Lihat Semua
            </button>
          </div>

          <div
            v-if="recentTransactions.length === 0"
            class="bg-white border border-sky-100 rounded-2xl p-6 text-center space-y-2"
          >
            <p class="text-sm font-semibold text-slate-900">Belum ada transaksi</p>
            <p class="text-xs text-slate-600">
              Catat pemasukan, pengeluaran, atau transfer pertamamu lewat tombol <strong>+</strong> di bawah.
            </p>
          </div>

          <div v-else class="bg-white border border-sky-100 rounded-2xl divide-y divide-sky-50">
            <div
              v-for="tx in recentTransactions"
              :key="tx.id"
              class="px-4 py-3 flex items-center justify-between gap-3"
            >
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900 truncate">{{ tx.title }}</p>
                <p class="text-[11px] text-slate-500">
                  {{ formatTanggalSingkat(tx.transaction_date) }}
                </p>
              </div>
              <p
                class="text-sm font-bold tabular-nums shrink-0"
                :class="
                  tx.type === 'income'
                    ? 'text-emerald-700'
                    : tx.type === 'expense'
                      ? 'text-rose-700'
                      : tx.type === 'adjustment'
                        ? 'text-slate-700'
                        : 'text-sky-700'
                "
              >
                {{
                  tx.type === 'income'
                    ? `+${formatRupiah(tx.total_amount)}`
                    : tx.type === 'expense'
                      ? `-${formatRupiah(tx.total_amount)}`
                      : formatRupiah(tx.total_amount, { withSign: tx.type === 'adjustment' })
                }}
              </p>
            </div>
          </div>
        </section>
      </template>

      <!-- RIWAYAT -->
      <TransactionHistoryView
        v-else-if="activeTab === 'riwayat'"
        :transactions="store.transactions.value"
        :transaction-items="store.transactionItems.value"
        :accounts="store.accounts.value"
        :categories="store.categories.value"
        :merchants="store.merchants.value"
        :preset-filter="historyPresetFilter"
        @edit="openEditTransaction"
        @delete="handleDeleteTransaction"
        @clear-preset="historyPresetFilter = null"
      />

      <!-- LAPORAN -->
      <ReportsView
        v-else-if="activeTab === 'laporan'"
        :accounts="store.accounts.value"
        :account-balances="store.accountBalances.value"
        :transactions="store.transactions.value"
        :transaction-items="store.transactionItems.value"
        :categories="store.categories.value"
        :budgets="store.budgets.value"
        :receivables="store.receivables.value"
        :debts="store.debts.value"
        @select-category="openCategoryHistory"
        @upsert-budget="handleBudgetUpsert"
        @delete-budget="handleBudgetDelete"
      />

      <!-- LAINNYA -->
      <template v-else-if="activeTab === 'lainnya'">
        <div v-if="moreSubView === 'menu'" class="space-y-3">
          <h2 class="text-base font-bold text-slate-900">Pengaturan &amp; Data Master</h2>
          <div class="bg-white border border-sky-100 rounded-2xl divide-y divide-sky-50">
            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'accounts'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Wallet class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Kelola Akun</p>
                  <p class="text-[11px] text-slate-500">Rekening, tunai, e-wallet, tabungan</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'categories'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Tags class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Kelola Kategori &amp; Subkategori</p>
                  <p class="text-[11px] text-slate-500">Pemasukan &amp; pengeluaran Bahasa Indonesia</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'merchants'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Store class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Daftar Merchant</p>
                  <p class="text-[11px] text-slate-500">Toko, warung, atau pihak transaksi</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'debts'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <CreditCard class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Utang &amp; Pinjaman</p>
                  <p class="text-[11px] text-slate-500">Catat utang saya &amp; utang orang lain ke saya</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'budgets'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Target class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Anggaran (Budget)</p>
                  <p class="text-[11px] text-slate-500">Batas pengeluaran bulanan per kategori</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'recurring'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <Repeat class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Transaksi Berulang</p>
                  <p class="text-[11px] text-slate-500">Jadwal tagihan atau pemasukan rutin</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-sky-50/60"
              @click="moreSubView = 'backup'"
            >
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                  <HardDriveDownload class="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <p class="text-sm font-semibold text-slate-900">Pencadangan &amp; Ekspor Data</p>
                  <p class="text-[11px] text-slate-500">Google Drive auto-backup, JSON &amp; CSV</p>
                </div>
              </div>
              <ChevronRight class="w-4 h-4 text-slate-400" aria-hidden="true" />
            </button>
          </div>
        </div>

        <AccountsView
          v-else-if="moreSubView === 'accounts'"
          :accounts="store.accounts.value"
          :account-balances="store.accountBalances.value"
          @create="handleAccountCreate"
          @update="handleAccountUpdate"
          @reconcile="(acc) => (reconcileTargetAcc = acc)"
        />

        <CategoriesView
          v-else-if="moreSubView === 'categories'"
          :categories="store.categories.value"
          @create="handleCategoryCreate"
          @update="handleCategoryUpdate"
          @delete-or-archive="handleCategoryDeleteOrArchive"
        />

        <MerchantsView
          v-else-if="moreSubView === 'merchants'"
          :merchants="store.merchants.value"
          @create="handleMerchantCreate"
          @update="handleMerchantUpdate"
        />

        <DebtsView
          v-else-if="moreSubView === 'debts'"
          :debts="store.debts.value"
          :debt-payments="store.debtPayments.value"
          :receivables="store.receivables.value"
          :receivable-payments="store.receivablePayments.value"
          :accounts="store.accounts.value"
          @create="handleDebtCreate"
          @pay="handleDebtPay"
          @delete="handleDebtDelete"
          @create-receivable="handleReceivableCreate"
          @pay-receivable="handleReceivablePay"
          @delete-receivable="handleReceivableDelete"
        />

        <BudgetsView
          v-else-if="moreSubView === 'budgets'"
          :budgets="store.budgets.value"
          :categories="store.categories.value"
          :expense-breakdown="currentMonthExpenseBreakdown"
          @upsert="handleBudgetUpsert"
          @delete="handleBudgetDelete"
        />

        <RecurringView
          v-else-if="moreSubView === 'recurring'"
          :recurring-list="store.recurringTransactions.value"
          :accounts="store.accounts.value"
          :account-balances="store.accountBalances.value"
          :categories="store.categories.value"
          :confirming-ids="confirmingRecurringIds"
          @create="handleRecurringCreate"
          @update="handleRecurringUpdate"
          @delete="handleRecurringDelete"
          @confirm="handleRecurringConfirm"
          @toggle="handleRecurringToggle"
        />

        <BackupSettingsView
          v-else-if="moreSubView === 'backup'"
          :drive="drive"
          @export-json="handleExportJson"
          @import-json="handleImportJson"
          @export-csv="handleExportCsv"
          @toast="showToast"
        />
      </template>
        </div>
      </Transition>

      <footer class="pt-4 pb-2 text-center text-[11px] text-slate-500 space-y-0.5">
        <p class="font-medium text-slate-600 tabular-nums">Cataty v{{ appVersion }}</p>
        <p class="flex items-center justify-center gap-1">
          <span>Crafted with</span>
          <Heart class="w-3.5 h-3.5 text-rose-500 fill-rose-500 inline" aria-hidden="true" />
          <span class="sr-only">love</span>
          <span>by</span>
          <a
            href="https://awanbeo.my.id"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-sky-700 hover:underline"
          >
            Awanbeo
          </a>
        </p>
        <p class="flex items-center justify-center gap-2 pt-1">
          <a href="/privacy.html" class="text-slate-600 hover:text-sky-700 hover:underline">
            Kebijakan Privasi
          </a>
          <span aria-hidden="true" class="text-slate-300">&bull;</span>
          <a href="/terms.html" class="text-slate-600 hover:text-sky-700 hover:underline">
            Syarat &amp; Ketentuan
          </a>
        </p>
      </footer>
    </main>

    <!-- Transaction Form Modal -->
    <TransactionFormModal
      :open="txModalOpen"
      :initial-type="txModalType"
      :edit-transaction="editingTx"
      :edit-items="editingTxItems"
      :accounts="store.accounts.value"
      :categories="store.categories.value"
      :merchants="store.merchants.value"
      :suggest-fn="store.suggestAutoFill"
      @close="txModalOpen = false"
      @submit="handleSaveTransaction"
      @create-merchant="handleCreateMerchant"
    />

    <!-- Reconcile Balance Modal -->
    <ReconcileModal
      :open="Boolean(reconcileTargetAcc)"
      :account="reconcileTargetAcc"
      :system-balance="reconcileTargetAcc ? (store.accountBalances.value.get(reconcileTargetAcc.id) ?? 0) : 0"
      @close="reconcileTargetAcc = null"
      @submit="handleReconcileSubmit"
    />

    <!-- Toast Notification (placed after modals at z-[60] so it stays visible above dialogs) -->
    <Transition name="toast-pop">
      <div
        v-if="toastMessage"
        :role="toastTone === 'error' ? 'alert' : 'status'"
        :aria-live="toastTone === 'error' ? 'assertive' : 'polite'"
        class="fixed top-16 inset-x-0 z-[60] flex justify-center px-4 pointer-events-none"
      >
        <div
          class="px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg text-center max-w-md"
          :class="toastTone === 'error' ? 'bg-rose-700 text-white' : 'bg-sky-900 text-white'"
        >
          {{ toastMessage }}
        </div>
      </div>
    </Transition>

    <!-- Bottom Navigation + FAB -->
    <nav
      aria-label="Navigasi Utama"
      class="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-sky-100 safe-bottom-nav"
    >
      <div class="max-w-3xl mx-auto px-2 h-16 grid grid-cols-5 items-center gap-1">
        <button
          v-for="item in navItems.slice(0, 2)"
          :key="item.id"
          type="button"
          class="min-h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
          :class="
            activeTab === item.id
              ? 'text-sky-700 bg-sky-50 font-semibold'
              : 'text-slate-600 hover:text-sky-700'
          "
          :aria-current="activeTab === item.id ? 'page' : undefined"
          @click="switchTab(item.id)"
        >
          <component :is="item.icon" class="w-5 h-5" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </button>

        <!-- Center FAB + Catat -->
        <div class="flex items-center justify-center">
          <button
            type="button"
            class="w-12 h-12 -mt-4 rounded-2xl bg-sky-700 text-white flex items-center justify-center shadow-lg shadow-sky-600/30 hover:bg-sky-800 active:scale-95 transition-all"
            aria-label="Catat transaksi baru"
            @click="openAddTransaction('expense')"
          >
            <Plus class="w-6 h-6" :stroke-width="2.25" aria-hidden="true" />
          </button>
        </div>

        <button
          v-for="item in navItems.slice(2)"
          :key="item.id"
          type="button"
          class="min-h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
          :class="
            activeTab === item.id
              ? 'text-sky-700 bg-sky-50 font-semibold'
              : 'text-slate-600 hover:text-sky-700'
          "
          :aria-current="activeTab === item.id ? 'page' : undefined"
          @click="switchTab(item.id)"
        >
          <component :is="item.icon" class="w-5 h-5" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
