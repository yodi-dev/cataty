<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import {
  Cloud,
  RefreshCw,
  BookOpen,
  Plus,
  PieChart,
  LayoutGrid,
  Wallet,
  Tags,
  Store,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Target,
  Repeat,
  HardDriveDownload,
  SlidersHorizontal,
  Heart,
  Eye,
  EyeOff,
  Calendar,
  CircleHelp,
  X
} from '@lucide/vue'
import db from './db/index.js'
import { useCatatyDB } from './composables/useCatatyDB.js'
import { useGoogleDrive } from './composables/useGoogleDrive.js'
import { useClock } from './composables/useClock.js'
import { usePwaUpdate } from './composables/usePwaUpdate.js'
import { useTabSwipe } from './composables/useTabSwipe.js'
import {
  exportDatabaseSnapshot,
  restoreDatabaseSnapshot,
  generateTransactionsCsv
} from './utils/exportHelper.js'
import {
  formatRupiah,
  formatTanggalPendekHari,
  shiftIsoDate,
  getJakartaDateInput,
  getMonthEndDate
} from './utils/format.js'
import TransactionFormModal from './components/TransactionFormModal.vue'
import TransactionHistoryView from './components/TransactionHistoryView.vue'
import AccountsView from './components/AccountsView.vue'
import CategoriesView from './components/CategoriesView.vue'
import MerchantsView from './components/MerchantsView.vue'
import ReconcileModal from './components/ReconcileModal.vue'
import DebtsView from './components/DebtsView.vue'
import BudgetsView from './components/BudgetsView.vue'
import RecurringView from './components/RecurringView.vue'
import DisplaySettingsView from './components/DisplaySettingsView.vue'
import ReportsView from './components/ReportsView.vue'
import BackupSettingsView from './components/BackupSettingsView.vue'
import GuideView from './components/GuideView.vue'
import OnboardingModal from './components/OnboardingModal.vue'
import NumericKeypadSheet from './components/NumericKeypadSheet.vue'
import brandMarkUrl from './assets/brand-mark.svg'

const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev'
const { todayDate, currentMonthKey, initClockWatchers } = useClock()
const pwa = usePwaUpdate()
const drive = useGoogleDrive(db)
const store = useCatatyDB({
  onMutated: () => drive.scheduleAutoBackup()
})
drive.onRestoredCallback = () => store.reloadAll()

const activeTab = ref('transaksi') // 'transaksi' | 'akun' | 'laporan' | 'utang' | 'lainnya'
const moreSubView = ref('menu') // 'menu' | 'categories' | 'merchants' | 'budgets' | 'recurring' | 'display' | 'backup' | 'guide'
const pageTransitionName = ref('page-fade')
const mainRef = ref(null)
let detachSwipe = null
const selectedDate = ref(todayDate.value)
const isDrillDownActive = ref(false)
const datePickerOpen = ref(false)
const txModalOpen = ref(false)
const txModalType = ref('expense')
const editingTx = ref(null)
const editingTxItems = ref([])
const reconcileTargetAcc = ref(null)
const historyPresetFilter = ref(null)
const budgetsViewRef = ref(null)
const toastMessage = ref('')
const toastTone = ref('info')
let toastTimer = null

const ONBOARDING_STORAGE_KEY = 'cataty_onboarded'
const onboardingOpen = ref(false)

const hasSeenOnboarding = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true'
  } catch {
    return true
  }
}

const markOnboardingSeen = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true')
    }
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
}

const maybeOpenOnboarding = () => {
  if (hasSeenOnboarding()) return
  const hasExistingData =
    store.transactions.value.length > 0 ||
    store.reconciliations.value.length > 0 ||
    store.debts.value.length > 0 ||
    store.receivables.value.length > 0 ||
    drive.isConnected.value
  if (hasExistingData) {
    markOnboardingSeen()
    return
  }
  onboardingOpen.value = true
}

const handleOnboardingComplete = ({ goToTab } = {}) => {
  markOnboardingSeen()
  onboardingOpen.value = false
  if (goToTab) switchTab(goToTab)
}

const handleOnboardingSkip = () => {
  markOnboardingSeen()
  onboardingOpen.value = false
}

const openOnboardingReplay = () => {
  onboardingOpen.value = true
}

const ASSET_PRIVACY_STORAGE_KEY = 'cataty_hide_asset_metrics'

const loadAssetPrivacyPref = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true
    const saved = window.localStorage.getItem(ASSET_PRIVACY_STORAGE_KEY)
    return saved === null ? true : saved === 'true'
  } catch {
    return true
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
  detachSwipe = tabSwipe.attach(mainRef.value)

  initClockWatchers()
  pwa.initPwaUpdate()
  store
    .init()
    .then(() => {
      maybeOpenOnboarding()
    })
    .catch((err) => {
      showToast(err?.message || 'Gagal membuka database lokal.', { tone: 'error' })
    })
  drive.initNetworkWatchers()
  drive.handleOAuthRedirectCallback().then((res) => {
    if (res?.handled) {
      markOnboardingSeen()
      onboardingOpen.value = false
    }
    if (res?.openBackupTab) {
      activeTab.value = 'lainnya'
      moreSubView.value = 'backup'
    }
    if (res?.handled && res.status === 'backed_up') {
      showToast('Sinkronisasi ke Google Drive berhasil.')
    } else if (res?.handled && res.status === 'conflict') {
      showToast('Ditemukan cadangan di Google Drive — silakan pilih Pulihkan atau Timpa.')
    } else if (res?.handled && res.status === 'connected') {
      showToast('Terhubung ke Google Drive.')
    } else if (res?.handled && res.status === 'error') {
      showToast(drive.statusMessage.value || 'Login Google gagal.', { tone: 'error' })
    }
  })
})

onUnmounted(() => {
  detachSwipe?.()
})

const navItems = [
  { id: 'transaksi', label: 'Transaksi', icon: BookOpen },
  { id: 'akun', label: 'Akun', icon: Wallet },
  { id: 'laporan', label: 'Laporan', icon: PieChart },
  { id: 'utang', label: 'Utang', icon: CreditCard },
  { id: 'lainnya', label: 'Lainnya', icon: LayoutGrid }
]
const tabOrder = navItems.map((i) => i.id)

const tabSwipe = useTabSwipe({
  tabOrder,
  getActiveTab: () => activeTab.value,
  onSwitchTab: (nextTabId) => switchTab(nextTabId),
  isDisabled: () => {
    if (
      onboardingOpen.value ||
      txModalOpen.value ||
      reconcileTargetAcc.value ||
      datePickerOpen.value ||
      isDrillDownActive.value
    ) {
      return true
    }
    if (activeTab.value === 'lainnya' && moreSubView.value !== 'menu') {
      return true
    }
    if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) {
      return true
    }
    return false
  }
})

const periodTransactions = computed(() => {
  const active = store.transactions.value.filter((tx) => !tx.deleted_at)
  if (isDrillDownActive.value) return active
  const day = selectedDate.value
  return active.filter((tx) => String(tx.transaction_date).slice(0, 10) === day)
})

const periodSummary = computed(() => {
  let income = 0
  let expense = 0
  for (const tx of periodTransactions.value) {
    if (tx.type === 'income') income += tx.total_amount
    else if (tx.type === 'expense') expense += tx.total_amount
  }
  return {
    income,
    expense,
    balance: income - expense
  }
})

const periodLabel = computed(() => formatTanggalPendekHari(selectedDate.value))

const isViewingToday = computed(() => selectedDate.value === todayDate.value)

const stepDay = (delta) => {
  selectedDate.value = shiftIsoDate(selectedDate.value, delta)
}

const jumpToToday = () => {
  selectedDate.value = todayDate.value
  datePickerOpen.value = false
}

const closeDrillDown = () => {
  isDrillDownActive.value = false
  historyPresetFilter.value = null
}

const activeViewKey = computed(() =>
  activeTab.value === 'lainnya' ? `lainnya-${moreSubView.value}` : activeTab.value
)

watch(activeViewKey, () => {
  if (typeof window !== 'undefined' && window.scrollY > 16) {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
})

const switchTab = (tabId) => {
  const prevIdx = tabOrder.indexOf(activeTab.value)
  const nextIdx = tabOrder.indexOf(tabId)
  if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
    pageTransitionName.value = nextIdx > prevIdx ? 'tab-slide-left' : 'tab-slide-right'
  } else {
    pageTransitionName.value = 'page-fade'
  }
  if (activeTab.value === 'transaksi' && tabId !== 'transaksi') {
    historyPresetFilter.value = null
    isDrillDownActive.value = false
    datePickerOpen.value = false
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
        ? 'Kategori diarsipkan.'
        : 'Kategori dihapus permanen.'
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
  isDrillDownActive.value = true
  datePickerOpen.value = false
  activeTab.value = 'transaksi'
}

const handleGuideNavigate = ({ tab, subView } = {}) => {
  if (tab === 'lainnya' && subView) {
    activeTab.value = 'lainnya'
    moreSubView.value = subView
    return
  }
  if (tab) {
    switchTab(tab)
  }
}

const openAccountHistory = (acc) => {
  historyPresetFilter.value = { accountId: acc.id }
  isDrillDownActive.value = true
  datePickerOpen.value = false
  activeTab.value = 'transaksi'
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

const showSyncBadge = computed(() => {
  if (drive.isSyncing?.value || drive.isBackingUp.value) return true
  if (drive.remoteConflictFile?.value) return true
  if (drive.hasPendingBackup.value) return true
  return false
})

const isDevMode = import.meta.env.DEV
const isSeedingDev = ref(false)

const handleSeedDevData = async () => {
  if (!isDevMode || isSeedingDev.value) return
  isSeedingDev.value = true
  try {
    const { seedDevSampleData } = await import('./utils/devSeed.js')
    const res = await seedDevSampleData(store, todayDate.value)
    if (res.skipped) {
      showToast('Data sudah ada, contoh tidak ditambahkan.')
    } else {
      showToast(`${res.added} transaksi contoh dimuat untuk pratinjau lokal.`)
    }
  } catch (err) {
    showToast(err?.message || 'Gagal memuat data contoh.', { tone: 'error' })
  } finally {
    isSeedingDev.value = false
  }
}

const handleCheckForUpdate = async () => {
  const status = await pwa.checkForUpdate()
  if (status === 'update-available') {
    showToast('Versi baru tersedia — tekan tombol Perbarui di atas.')
  } else if (status === 'up-to-date') {
    showToast('Aplikasi sudah versi terbaru.')
  } else if (status === 'offline') {
    showToast('Sedang offline — tidak bisa memeriksa pembaruan.', { tone: 'error' })
  } else if (status === 'unsupported') {
    showToast('Pembaruan otomatis belum aktif di mode ini.')
  } else {
    showToast('Gagal memeriksa pembaruan.', { tone: 'error' })
  }
}

const handleSyncBadgeClick = async () => {
  if (drive.isSyncing?.value || drive.isBackingUp.value) return
  if (!drive.isConnected.value || drive.remoteConflictFile?.value) {
    activeTab.value = 'lainnya'
    moreSubView.value = 'backup'
    return
  }
  if (!drive.isOnline.value) {
    showToast('Sedang offline — cadangan menunggu koneksi.')
    return
  }
  try {
    const res = await drive.syncNow()
    if (res?.status === 'redirecting') {
      showToast('Mengalihkan ke halaman login Google...')
    } else if (res?.status === 'conflict') {
      activeTab.value = 'lainnya'
      moreSubView.value = 'backup'
      showToast('Ditemukan cadangan di Google Drive — silakan pilih Pulihkan atau Timpa.')
    } else if (res?.status === 'backed_up') {
      showToast('Sinkronisasi ke Google Drive berhasil.')
    } else if (res?.status === 'offline') {
      showToast('Sedang offline — cadangan menunggu koneksi.')
    }
  } catch (err) {
    showToast(err?.message || 'Gagal menyinkronkan ke Google Drive.', { tone: 'error' })
  }
}

const syncStatusLabel = computed(() => {
  if (drive.isSyncing?.value || drive.isBackingUp.value) return 'Menyinkronkan...'
  if (drive.remoteConflictFile?.value) return 'Perlu Konfirmasi'
  if (!drive.isOnline.value && drive.hasPendingBackup.value) return 'Offline'
  if (drive.needsReauth?.value && drive.hasPendingBackup.value) return 'Perlu Sinkron'
  if (drive.hasPendingBackup.value) return 'Pending Sync'
  return 'Tersinkron'
})
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <!-- Top App Bar -->
    <header class="sticky top-0 z-30 bg-header border-b border-line safe-top-header">
      <div class="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0 shrink-0">
          <img
            :src="brandMarkUrl"
            width="40"
            height="40"
            alt=""
            aria-hidden="true"
            class="w-10 h-10 shrink-0 object-contain"
          />
          <div class="min-w-0">
            <h1 class="text-base font-bold text-ink leading-tight whitespace-nowrap tracking-tight">Cataty</h1>
            <p class="text-[11px] font-medium text-muted leading-tight whitespace-nowrap">by Awanbeo</p>
          </div>
        </div>

        <button
          v-if="showSyncBadge"
          type="button"
          :disabled="drive.isSyncing?.value || drive.isBackingUp.value"
          class="min-h-10 max-w-[168px] sm:max-w-none px-2.5 sm:px-3 rounded-full border text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 transition-colors min-w-0 disabled:opacity-80"
          :class="
            drive.isSyncing?.value || drive.isBackingUp.value
              ? 'bg-info-soft border-line text-info'
              : 'bg-warning-soft border-warning-line text-warning hover:brightness-95'
          "
          :aria-label="`Sinkronkan cadangan Google Drive (${syncStatusLabel})`"
          @click="handleSyncBadgeClick"
        >
          <RefreshCw
            v-if="drive.isSyncing?.value || drive.isBackingUp.value"
            class="w-4 h-4 shrink-0 animate-spin"
            aria-hidden="true"
          />
          <Cloud v-else class="w-4 h-4 shrink-0" aria-hidden="true" />
          <span class="truncate">{{ syncStatusLabel }}</span>
        </button>
      </div>
    </header>

    <!-- Main Content -->
    <main ref="mainRef" class="flex-1 max-w-3xl w-full mx-auto px-4 pt-4 pb-44 space-y-4">
      <!-- Banner Pembaruan PWA In-App (muncul saat versi baru siap diterapkan) -->
      <Transition name="collapse-fade">
        <div
          v-if="pwa.needRefresh.value"
          role="status"
          aria-live="polite"
          class="rounded-2xl bg-primary text-white px-3.5 py-2.5 shadow-md flex items-center justify-between gap-2.5"
        >
          <p class="text-xs font-semibold leading-snug min-w-0">
            Versi baru tersedia
          </p>
          <div class="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              :disabled="pwa.isApplyingUpdate.value"
              class="min-h-8 px-3 rounded-full bg-[#F5B82E] text-[#0B2545] text-xs font-bold hover:brightness-95 disabled:opacity-60"
              @click="pwa.applyUpdate"
            >
              {{ pwa.isApplyingUpdate.value ? 'Memuat...' : 'Perbarui' }}
            </button>
            <button
              type="button"
              class="min-h-8 min-w-8 rounded-full text-white/80 hover:bg-white/15 flex items-center justify-center"
              aria-label="Tutup pemberitahuan pembaruan"
              @click="pwa.dismissUpdate"
            >
              <X class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </Transition>
      <Transition :name="pageTransitionName" mode="out-in">
        <div :key="activeViewKey" class="space-y-4">
          <!-- TRANSAKSI (Layar Awal) -->
          <template v-if="activeTab === 'transaksi'">
            <!-- Header Filter Aktif hanya saat drill-down dari Laporan / Riwayat Akun -->
            <div
              v-if="isDrillDownActive"
              class="flex items-center justify-between gap-2 bg-info-soft border border-line rounded-2xl px-3.5 py-2.5"
            >
              <p class="text-xs font-semibold text-ink">Filter riwayat aktif</p>
              <button
                type="button"
                class="min-h-9 px-3 rounded-xl bg-surface border border-line text-xs font-semibold text-link flex items-center gap-1"
                @click="closeDrillDown"
              >
                <X class="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kembali ke Harian</span>
              </button>
            </div>

            <!-- Unified Hero Card: Available Balance + Lipatan Total Aset/Net Worth + Strip Harian -->
            <section
              v-if="!isDrillDownActive"
              aria-label="Ringkasan Saldo dan Arus Kas Harian"
              class="hero-sky-card rounded-2xl p-4 text-white space-y-3"
            >
              <div class="relative z-10 flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-[11px] font-medium text-[var(--hero-text-muted)] uppercase tracking-wider flex items-center gap-1.5">
                    <span class="w-1.5 h-1.5 rounded-full bg-[#F5B82E] shrink-0" aria-hidden="true"></span>
                    <span>Saldo Tersedia</span>
                  </p>
                  <p class="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums mt-0.5 break-words">
                    {{ formatRupiah(store.todaySummary.value.availableBalance) }}
                  </p>
                </div>
                <button
                  type="button"
                  class="min-h-11 min-w-11 -mr-2 -mt-1.5 rounded-xl text-white/85 hover:text-white hover:bg-white/15 flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
                  :aria-expanded="!hideAssetMetrics"
                  aria-label="Tampilkan atau sembunyikan Total Aset dan Net Worth"
                  @click="toggleAssetMetricsVisibility"
                >
                  <EyeOff v-if="hideAssetMetrics" class="w-4 h-4" aria-hidden="true" />
                  <Eye v-else class="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <!-- Lipatan Total Aset & Net Worth -->
              <Transition name="collapse-fade">
                <div v-if="!hideAssetMetrics" class="relative z-10 grid grid-cols-2 gap-2">
                  <div class="bg-[var(--hero-strip-bg)] rounded-xl px-3 py-2 min-w-0">
                    <p class="text-[11px] text-[var(--hero-text-muted)]">Total Aset</p>
                    <p class="text-xs sm:text-sm font-semibold tabular-nums mt-0.5 text-white break-words">
                      {{ formatRupiah(store.todaySummary.value.totalTrackedAssets) }}
                    </p>
                  </div>
                  <div class="bg-[var(--hero-strip-bg)] rounded-xl px-3 py-2 min-w-0">
                    <p class="text-[11px] text-[var(--hero-text-muted)]">Net Worth</p>
                    <p class="text-xs sm:text-sm font-semibold tabular-nums mt-0.5 text-white break-words">
                      {{ formatRupiah(store.todaySummary.value.netWorth) }}
                    </p>
                  </div>
                </div>
              </Transition>

              <!-- Strip Ringkas 3 Kolom: Masuk | Keluar | Selisih Hari Terpilih -->
              <div class="relative z-10 bg-[var(--hero-strip-bg)] rounded-xl grid grid-cols-3 divide-x divide-[var(--hero-strip-divider)] text-center py-2.5 px-1">
                <div class="px-1.5 min-w-0">
                  <p class="text-[11px] font-medium text-[var(--hero-text-muted)]">Masuk</p>
                  <p class="text-xs sm:text-sm font-bold tabular-nums text-[var(--hero-income)] mt-0.5 break-words">
                    {{ formatRupiah(periodSummary.income) }}
                  </p>
                </div>
                <div class="px-1.5 min-w-0">
                  <p class="text-[11px] font-medium text-[var(--hero-text-muted)]">Keluar</p>
                  <p class="text-xs sm:text-sm font-bold tabular-nums text-[var(--hero-expense)] mt-0.5 break-words">
                    {{ formatRupiah(periodSummary.expense) }}
                  </p>
                </div>
                <div class="px-1.5 min-w-0">
                  <p class="text-[11px] font-medium text-[var(--hero-text-muted)]">Selisih</p>
                  <p
                    class="text-xs sm:text-sm font-bold tabular-nums mt-0.5 break-words"
                    :class="periodSummary.balance >= 0 ? 'text-white' : 'text-[var(--hero-expense)]'"
                  >
                    {{ formatRupiah(periodSummary.balance, { withSign: true }) }}
                  </p>
                </div>
              </div>
            </section>

            <!-- Pengingat Transaksi Berulang Jatuh Tempo -->
            <section
              v-if="dueRecurringList.length > 0 && !isDrillDownActive"
              aria-label="Pengingat Transaksi Berulang"
              class="bg-warning-soft border border-warning-line rounded-2xl p-3.5 space-y-2"
            >
              <div class="flex items-center justify-between">
                <p class="text-xs font-bold text-warning">
                  {{ dueRecurringList.length }} Transaksi Berulang Jatuh Tempo
                </p>
                <button
                  type="button"
                  class="text-xs font-semibold text-link hover:underline"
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
                class="bg-surface rounded-xl px-3 py-2 flex items-center justify-between gap-2"
              >
                <div class="min-w-0">
                  <p class="text-xs font-semibold text-ink truncate">{{ due.title }}</p>
                  <p class="text-[11px] tabular-nums text-muted">{{ formatRupiah(due.amount) }}</p>
                  <p v-if="isRecurringInsufficient(due)" class="text-[11px] font-medium text-expense">
                    Saldo akun tidak cukup
                  </p>
                </div>
                <button
                  type="button"
                  :disabled="confirmingRecurringIds.has(due.id)"
                  class="min-h-10 px-3 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shrink-0 disabled:opacity-60"
                  @click="handleRecurringConfirm(due.id)"
                >
                  {{ confirmingRecurringIds.has(due.id) ? 'Mencatat...' : 'Catat' }}
                </button>
              </div>
            </section>

            <!-- Daftar Transaksi Tanggal Terpilih -->
            <TransactionHistoryView
              :transactions="periodTransactions"
              :transaction-items="store.transactionItems.value"
              :accounts="store.accounts.value"
              :categories="store.categories.value"
              :merchants="store.merchants.value"
              :preset-filter="historyPresetFilter"
              :show-controls="isDrillDownActive"
              :show-dev-seed-button="isDevMode && !isDrillDownActive"
              empty-title="Belum ada transaksi"
              empty-subtitle="Tekan tombol + di kanan bawah untuk mencatat transaksi pada tanggal ini."
              @edit="openEditTransaction"
              @delete="handleDeleteTransaction"
              @clear-preset="closeDrillDown"
              @seed-dev="handleSeedDevData"
            />
          </template>

          <!-- AKUN -->
          <AccountsView
            v-else-if="activeTab === 'akun'"
            :accounts="store.accounts.value"
            :account-balances="store.accountBalances.value"
            :transactions="store.transactions.value"
            :transaction-items="store.transactionItems.value"
            @create="handleAccountCreate"
            @update="handleAccountUpdate"
            @reconcile="(acc) => (reconcileTargetAcc = acc)"
            @reconcile-submit="handleReconcileSubmit"
            @view-history="openAccountHistory"
            @edit-tx="openEditTransaction"
            @delete-tx="handleDeleteTransaction"
          />

          <!-- LAPORAN -->
          <ReportsView
            v-else-if="activeTab === 'laporan'"
            :accounts="store.accounts.value"
            :account-balances="store.accountBalances.value"
            :transactions="store.transactions.value"
            :transaction-items="store.transactionItems.value"
            :categories="store.categories.value"
            :receivables="store.receivables.value"
            :debts="store.debts.value"
            @select-category="openCategoryHistory"
          />

          <!-- UTANG & PINJAMAN -->
          <DebtsView
            v-else-if="activeTab === 'utang'"
            :debts="store.debts.value"
            :debt-payments="store.debtPayments.value"
            :receivables="store.receivables.value"
            :receivable-payments="store.receivablePayments.value"
            :accounts="store.accounts.value"
            :account-balances="store.accountBalances.value"
            :transactions="store.transactions.value"
            @create="handleDebtCreate"
            @pay="handleDebtPay"
            @delete="handleDebtDelete"
            @create-receivable="handleReceivableCreate"
            @pay-receivable="handleReceivablePay"
            @delete-receivable="handleReceivableDelete"
          />

          <!-- LAINNYA -->
          <template v-else-if="activeTab === 'lainnya'">
            <div v-if="moreSubView === 'menu'" class="space-y-3">
              <div>
                <h2 class="text-base font-bold text-ink">Pengaturan &amp; Data Master</h2>
                <p class="text-xs text-muted">Kategori, merchant, anggaran, jadwal, dan cadangan data</p>
              </div>
              <div class="card-elevated rounded-2xl divide-y divide-soft overflow-hidden">
                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'categories'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <Tags class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Kelola Kategori &amp; Subkategori</p>
                      <p class="text-[11px] text-muted">Pemasukan &amp; pengeluaran Bahasa Indonesia</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'merchants'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <Store class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Daftar Merchant</p>
                      <p class="text-[11px] text-muted">Toko, warung, atau pihak transaksi</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'budgets'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <Target class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Anggaran (Budget)</p>
                      <p class="text-[11px] text-muted">Batas pengeluaran bulanan per kategori</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'recurring'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <Repeat class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Transaksi Berulang</p>
                      <p class="text-[11px] text-muted">Jadwal tagihan atau pemasukan rutin</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'display'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <SlidersHorizontal class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Preferensi Tampilan</p>
                      <p class="text-[11px] text-muted">Tema warna, format ringkas (k / jt) &amp; simbol Rp</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'backup'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <HardDriveDownload class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Pencadangan &amp; Ekspor Data</p>
                      <p class="text-[11px] text-muted">Google Drive auto-backup, JSON &amp; CSV</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  class="w-full min-h-14 px-4 flex items-center justify-between text-left hover:bg-canvas transition-colors"
                  @click="moreSubView = 'guide'"
                >
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-info-soft text-link flex items-center justify-center shrink-0">
                      <CircleHelp class="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p class="text-sm font-semibold text-ink">Panduan</p>
                      <p class="text-[11px] text-muted">Cara mulai, pasang di HP &amp; tips harian</p>
                    </div>
                  </div>
                  <ChevronRight class="w-4 h-4 text-subtle shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <CategoriesView
              v-else-if="moreSubView === 'categories'"
              :categories="store.categories.value"
              :transactions="store.transactions.value"
              :transaction-items="store.transactionItems.value"
              :accounts="store.accounts.value"
              :budgets="store.budgets.value"
              :recurring-transactions="store.recurringTransactions.value"
              @create="handleCategoryCreate"
              @update="handleCategoryUpdate"
              @delete-or-archive="handleCategoryDeleteOrArchive"
              @edit-transaction="openEditTransaction"
            />

            <MerchantsView
              v-else-if="moreSubView === 'merchants'"
              :merchants="store.merchants.value"
              @create="handleMerchantCreate"
              @update="handleMerchantUpdate"
            />

            <BudgetsView
              v-else-if="moreSubView === 'budgets'"
              ref="budgetsViewRef"
              :budgets="store.budgets.value"
              :categories="store.categories.value"
              :expense-breakdown="currentMonthExpenseBreakdown"
              :show-floating-fab="false"
              @upsert="handleBudgetUpsert"
              @delete="handleBudgetDelete"
            />

            <RecurringView
              v-else-if="moreSubView === 'recurring'"
              :recurring-list="store.recurringTransactions.value"
              :accounts="store.accounts.value"
              :account-balances="store.accountBalances.value"
              :categories="store.categories.value"
              :transactions="store.transactions.value"
              :confirming-ids="confirmingRecurringIds"
              @create="handleRecurringCreate"
              @update="handleRecurringUpdate"
              @delete="handleRecurringDelete"
              @confirm="handleRecurringConfirm"
              @toggle="handleRecurringToggle"
            />

            <DisplaySettingsView v-else-if="moreSubView === 'display'" />

            <BackupSettingsView
              v-else-if="moreSubView === 'backup'"
              :drive="drive"
              @export-json="handleExportJson"
              @import-json="handleImportJson"
              @export-csv="handleExportCsv"
              @toast="showToast"
            />

            <GuideView
              v-else-if="moreSubView === 'guide'"
              @navigate="handleGuideNavigate"
              @replay-onboarding="openOnboardingReplay"
            />
          </template>
        </div>
      </Transition>

      <footer
        v-if="activeTab === 'lainnya' && moreSubView === 'menu'"
        class="pt-4 pb-2 text-center text-[11px] text-subtle space-y-0.5"
      >
        <p class="font-medium text-muted tabular-nums flex items-center justify-center gap-2">
          <span>Cataty v{{ appVersion }}</span>
          <span aria-hidden="true" class="text-line">&bull;</span>
          <button
            type="button"
            :disabled="pwa.isCheckingUpdate.value"
            class="font-semibold text-link hover:underline disabled:opacity-60"
            @click="handleCheckForUpdate"
          >
            {{ pwa.isCheckingUpdate.value ? 'Memeriksa...' : 'Cek pembaruan' }}
          </button>
        </p>
        <p class="flex items-center justify-center gap-1">
          <span>Crafted with</span>
          <Heart class="w-3.5 h-3.5 text-expense fill-expense inline" aria-hidden="true" />
          <span class="sr-only">love</span>
          <span>by</span>
          <a
            href="https://awanbeo.my.id"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-link hover:underline"
          >
            Awanbeo
          </a>
        </p>
        <p class="flex items-center justify-center gap-2 pt-1">
          <a href="/privacy.html" class="text-muted hover:text-link hover:underline">
            Kebijakan Privasi
          </a>
          <span aria-hidden="true" class="text-line">&bull;</span>
          <a href="/terms.html" class="text-muted hover:text-link hover:underline">
            Syarat &amp; Ketentuan
          </a>
        </p>
      </footer>
    </main>

    <!-- Transaction Form Modal -->
    <TransactionFormModal
      :open="txModalOpen"
      :initial-type="txModalType"
      :default-date="selectedDate"
      :edit-transaction="editingTx"
      :edit-items="editingTxItems"
      :accounts="store.accounts.value"
      :account-balances="store.accountBalances.value"
      :categories="store.categories.value"
      :merchants="store.merchants.value"
      :transactions="store.transactions.value"
      :transaction-items="store.transactionItems.value"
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

    <!-- Onboarding Modal (First-Run 4 Slide) -->
    <OnboardingModal
      :open="onboardingOpen"
      @complete="handleOnboardingComplete"
      @skip="handleOnboardingSkip"
    />

    <!-- Global Custom Numeric Keypad Rupiah -->
    <NumericKeypadSheet />

    <!-- Toast Notification (placed after modals at z-[60] so it stays visible above dialogs) -->
    <Transition name="toast-pop">
      <div
        v-if="toastMessage"
        :role="toastTone === 'error' ? 'alert' : 'status'"
        :aria-live="toastTone === 'error' ? 'assertive' : 'polite'"
        class="fixed top-16 inset-x-0 z-[60] flex justify-center px-4 pointer-events-none"
      >
        <div
          class="px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg text-center max-w-md border border-white/10"
          :class="toastTone === 'error' ? 'bg-expense-solid text-white' : 'bg-toast text-white'"
        >
          {{ toastMessage }}
        </div>
      </div>
    </Transition>

    <!-- Floating Dock: Slider Tanggal + FAB (+) kanan bawah & FAB Anggaran (transisi dock-fade seragam di luar <main>) -->
    <Transition name="dock-fade" mode="out-in">
      <div
        v-if="activeTab === 'transaksi' && !isDrillDownActive"
        key="dock-transaksi"
        class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none"
      >
      <div class="max-w-3xl mx-auto px-4 space-y-2">
        <!-- Popover Pilih Tanggal -->
        <Transition name="collapse-fade">
          <div
            v-if="datePickerOpen"
            class="pointer-events-auto bg-surface border border-line rounded-2xl p-3 shadow-xl flex items-center gap-2"
          >
            <input
              v-model="selectedDate"
              type="date"
              aria-label="Pilih tanggal transaksi"
              class="flex-1 min-w-0 min-h-11 px-3 rounded-xl bg-canvas border border-line text-sm text-ink"
              @change="datePickerOpen = false"
            />
            <button
              v-if="!isViewingToday"
              type="button"
              class="min-h-11 px-3 rounded-xl bg-info-soft border border-line text-xs font-semibold text-link shrink-0"
              @click="jumpToToday"
            >
              Hari Ini
            </button>
            <button
              type="button"
              class="min-h-11 min-w-11 rounded-xl text-muted hover:bg-soft flex items-center justify-center shrink-0"
              aria-label="Tutup pemilih tanggal"
              @click="datePickerOpen = false"
            >
              <X class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </Transition>

        <div class="flex items-center gap-2.5">
          <!-- Pill Slider Tanggal -->
          <div
            role="group"
            aria-label="Navigasi tanggal transaksi"
            class="pointer-events-auto flex-1 min-w-0 h-12 px-1 rounded-full bg-dock border border-line shadow-lg shadow-black/12 flex items-center justify-between gap-0.5"
          >
            <button
              type="button"
              class="min-h-10 min-w-10 rounded-full flex items-center justify-center text-link hover:bg-info-soft transition-colors shrink-0"
              aria-label="Hari sebelumnya"
              @click="stepDay(-1)"
            >
              <ChevronLeft class="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              class="flex-1 min-w-0 min-h-10 px-1 rounded-full flex items-center justify-center gap-1.5 text-[13px] font-bold text-ink hover:bg-info-soft transition-colors"
              :aria-label="`Pilih tanggal: ${periodLabel}`"
              :aria-expanded="datePickerOpen"
              @click="datePickerOpen = !datePickerOpen"
            >
              <Calendar class="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
              <span class="whitespace-nowrap truncate">{{ periodLabel }}</span>
              <span
                v-if="isViewingToday"
                class="w-1.5 h-1.5 rounded-full bg-[#F5B82E] shrink-0"
                title="Hari ini"
                aria-hidden="true"
              ></span>
            </button>

            <button
              type="button"
              class="min-h-10 min-w-10 rounded-full flex items-center justify-center text-link hover:bg-info-soft transition-colors shrink-0"
              aria-label="Hari berikutnya"
              @click="stepDay(1)"
            >
              <ChevronRight class="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <!-- FAB (+) kanan bawah -->
          <button
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center shadow-lg shadow-primary/35 hover:bg-primary-hover active:scale-95 transition-all"
            aria-label="Catat transaksi baru"
            @click="openAddTransaction('expense')"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>

      <!-- Floating FAB (+) khusus Lainnya -> Anggaran -->
      <div
        v-else-if="activeTab === 'lainnya' && moreSubView === 'budgets'"
        key="dock-budgets"
        class="fixed bottom-[calc(5.375rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[35] pointer-events-none"
      >
        <div class="max-w-3xl mx-auto px-4 flex justify-end">
          <button
            type="button"
            class="pointer-events-auto shrink-0 w-12 h-12 rounded-full bg-primary hover:bg-primary-hover text-white flex items-center justify-center shadow-lg shadow-primary/35 active:scale-95 transition-all"
            aria-label="Atur anggaran baru"
            @click="budgetsViewRef?.openForm()"
          >
            <Plus class="w-5 h-5" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </Transition>

    <!-- Portal root untuk seluruh floating dock/FAB di luar <Transition> agar tidak pernah melompat dari atas -->
    <div id="cataty-dock-portal"></div>

    <!-- Bottom Navigation (5 Tab Langsung) -->
    <nav
      aria-label="Navigasi Utama"
      class="fixed bottom-0 inset-x-0 z-30 bg-dock border-t border-line safe-bottom-nav"
    >
      <div class="max-w-3xl mx-auto px-2 h-16 grid grid-cols-5 items-center gap-1">
        <button
          v-for="item in navItems"
          :key="item.id"
          type="button"
          class="min-h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
          :class="
            activeTab === item.id
              ? 'text-link bg-nav-active font-semibold'
              : 'text-muted hover:text-link'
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
