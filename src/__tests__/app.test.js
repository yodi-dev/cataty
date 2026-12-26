import 'fake-indexeddb/auto'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import pkg from '../../package.json'
import App from '../App.vue'
import AccountsView from '../components/AccountsView.vue'
import DebtsView from '../components/DebtsView.vue'
import ReconcileModal from '../components/ReconcileModal.vue'
import CategoriesView from '../components/CategoriesView.vue'
import TransactionHistoryView from '../components/TransactionHistoryView.vue'
import TransactionFormModal from '../components/TransactionFormModal.vue'
import BackupSettingsView from '../components/BackupSettingsView.vue'
import RecurringView from '../components/RecurringView.vue'
import BudgetsView from '../components/BudgetsView.vue'
import ReportsView from '../components/ReportsView.vue'
import CurrencyInput from '../components/CurrencyInput.vue'
import { formatTanggalSingkat, getJakartaDateInput } from '../utils/format.js'

describe('Cataty App Shell & Fase 2 Flows', () => {
  beforeEach(() => {
    localStorage.setItem('cataty_onboarded', 'true')
  })

  it('v1.3.0: merender header bersih (by Awanbeo tanpa versi), unified hero card, slider tanggal floating, dan 5 tab', async () => {
    localStorage.removeItem('cataty_hide_asset_metrics')
    const wrapper = mount(App)
    await flushPromises()

    const header = wrapper.find('header')
    expect(header.text()).toContain('Cataty')
    expect(header.text()).toContain('by Awanbeo')
    expect(header.text()).not.toContain(`v${pkg.version}`)
    expect(header.find('button[aria-label="Cari dan filter transaksi"]').exists()).toBe(false)
    // Tag sinkronisasi tersembunyi saat aman / tidak perlu sinkronisasi
    expect(header.find('button[aria-label^="Status cadangan Google Drive"]').exists()).toBe(false)

    expect(wrapper.text()).toContain('Saldo Tersedia')
    expect(wrapper.text()).toContain('Masuk')
    expect(wrapper.text()).toContain('Keluar')
    expect(wrapper.text()).toContain('Selisih')
    // Total Aset & Net Worth terlipat secara default
    expect(wrapper.text()).not.toContain('Total Aset')
    expect(wrapper.text()).not.toContain('Net Worth')
    expect(wrapper.text()).not.toContain('Harian')
    expect(wrapper.text()).not.toContain('Bulanan')

    const navLabels = wrapper.findAll('nav button').map((b) => b.text().trim())
    expect(navLabels).toEqual(['Transaksi', 'Akun', 'Laporan', 'Utang', 'Lainnya'])
    expect(wrapper.find('button[aria-label="Catat transaksi baru"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Hari sebelumnya"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Hari berikutnya"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('dapat membuka dan melipat Total Aset dan Net Worth dengan ikon mata', async () => {
    localStorage.removeItem('cataty_hide_asset_metrics')
    const wrapper = mount(App)
    await flushPromises()

    try {
      const toggleBtn = wrapper.find(
        'button[aria-label="Tampilkan atau sembunyikan Total Aset dan Net Worth"]'
      )
      expect(toggleBtn.exists()).toBe(true)
      expect(toggleBtn.attributes('aria-expanded')).toBe('false')
      expect(wrapper.text()).not.toContain('Total Aset')
      expect(wrapper.text()).not.toContain('Net Worth')

      await toggleBtn.trigger('click')
      expect(toggleBtn.attributes('aria-expanded')).toBe('true')
      expect(localStorage.getItem('cataty_hide_asset_metrics')).toBe('false')
      expect(wrapper.text()).toContain('Total Aset')
      expect(wrapper.text()).toContain('Net Worth')

      const heroCard = wrapper.find('section[aria-label="Ringkasan Saldo dan Arus Kas Harian"]')
      expect(heroCard.find('p').text()).toBe('Saldo Tersedia')
      expect(heroCard.findAll('p')[1].text()).toContain('Rp')

      await toggleBtn.trigger('click')
      expect(toggleBtn.attributes('aria-expanded')).toBe('false')
      expect(localStorage.getItem('cataty_hide_asset_metrics')).toBe('true')
      expect(wrapper.text()).not.toContain('Total Aset')
      expect(wrapper.text()).not.toContain('Net Worth')
    } finally {
      localStorage.removeItem('cataty_hide_asset_metrics')
      wrapper.unmount()
    }
  })

  it('v1.3.0: dapat pindah ke Akun/Utang 1-tap dan membuka modal Catat Transaksi dari FAB kanan bawah', async () => {
    const wrapper = mount(App)
    await flushPromises()

    const akunTab = wrapper.findAll('nav button').find((btn) => btn.text().includes('Akun'))
    await akunTab.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Akun & Dompet')

    const utangTab = wrapper.findAll('nav button').find((btn) => btn.text().includes('Utang'))
    await utangTab.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Utang & Pinjaman')

    await wrapper.findAll('nav button').find((btn) => btn.text().includes('Transaksi')).trigger('click')
    await flushPromises()
    const fab = wrapper.find('button[aria-label="Catat transaksi baru"]')
    await fab.trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Catat Transaksi')
    wrapper.unmount()
  })

  it('AccountsView mengurutkan akun (Tersedia -> paling sering dipakai -> Non-Tersedia), label Bahasa Indonesia, dan menampilkan sheet riwayat setengah layar dengan lazy load', async () => {
    const accounts = [
      { id: '1', name: 'Tabungan Emas', type: 'savings', include_in_available_balance: false, is_active: true },
      { id: '2', name: 'Dompet Tunai', type: 'cash', include_in_available_balance: true, is_active: true },
      { id: '3', name: 'BCA Utama', type: 'bank', include_in_available_balance: true, is_active: true }
    ]
    const balances = new Map([
      ['1', 500000],
      ['2', 100000],
      ['3', 400000]
    ])
    const transactions = [
      ...Array.from({ length: 18 }, (_, i) => ({
        id: `tx-${i + 1}`,
        type: 'expense',
        title: `Transaksi BCA ${i + 1}`,
        transaction_date: `2026-12-${String(Math.max(1, 22 - i)).padStart(2, '0')}T10:00`,
        account_id: '3',
        total_amount: 10000 + i,
        deleted_at: null
      })),
      {
        id: 'tx-tabungan',
        type: 'transfer',
        title: 'Nabung Emas',
        transaction_date: '2026-12-22T12:00',
        from_account_id: '3',
        to_account_id: '1',
        total_amount: 200000,
        deleted_at: null
      }
    ]

    const wrapper = mount(AccountsView, {
      props: { accounts, accountBalances: balances, transactions }
    })

    expect(wrapper.text()).toContain('Total Saldo Aktif')
    expect(wrapper.text()).toContain('Total Saldo Tersedia')
    expect(wrapper.text()).toContain('Total Non-Tersedia')
    // BCA Utama paling sering dipakai -> di atas Dompet Tunai; Non-Tersedia (Tabungan Emas) selalu paling bawah
    const headings = wrapper.findAll('article h3').map((h) => h.text())
    expect(headings).toEqual(['BCA Utama', 'Dompet Tunai', 'Tabungan Emas'])

    // Tap baris akun -> buka sheet riwayat setengah layar + 3 tombol sejajar + lazy load 15 item awal
    await wrapper.find('button[aria-label="Aksi akun BCA Utama"]').trigger('click')
    expect(wrapper.text()).toContain('Sesuaikan')
    expect(wrapper.text()).toContain('Edit')
    expect(wrapper.text()).toContain('Arsipkan')
    expect(wrapper.text()).toContain('Riwayat Transaksi (19)')
    expect(wrapper.text()).toContain('Muat lebih banyak (4 tersisa)')
    expect(wrapper.text()).toContain('Ke Tabungan Emas')

    // Klik lazy load -> tampilkan sisanya
    await wrapper.findAll('[role="dialog"] button').find((b) => b.text().includes('Muat lebih banyak')).trigger('click')
    expect(wrapper.text()).not.toContain('Muat lebih banyak')

    // Tap baris transaksi di riwayat akun -> muncul aksi Edit & Hapus inline
    await wrapper.find('button[aria-label="Rincian transaksi Nabung Emas"]').trigger('click')
    expect(wrapper.find('button[aria-label="Edit transaksi Nabung Emas"]').exists()).toBe(true)
    await wrapper.find('button[aria-label="Hapus transaksi Nabung Emas"]').trigger('click')
    expect(wrapper.text()).toContain('Hapus transaksi ini?')
    await wrapper.findAll('[role="dialog"] button').find((b) => b.text().trim() === 'Ya, Hapus').trigger('click')
    expect(wrapper.emitted('delete-tx')[0]).toEqual(['tx-tabungan'])

    // Sub-mode Sesuaikan Saldo di dalam modal yang sama -> mendukung nilai 0 (Rp0) & reason + kembali
    await wrapper.findAll('[role="dialog"] button').find((b) => b.text().trim() === 'Sesuaikan').trigger('click')
    expect(wrapper.text()).toContain('Sesuaikan Saldo')
    expect(wrapper.text()).toContain('Saldo Asli Saat Ini')
    const actualInput = wrapper.find('#inline-reconcile-actual')
    await actualInput.setValue('0')
    expect(actualInput.element.value).toBe('0')
    expect(actualInput.attributes('required')).toBeUndefined()
    await wrapper.find('#inline-reconcile-note').setValue('Kosongkan saldo dompet')
    await wrapper.find('[role="dialog"] form').trigger('submit')
    expect(wrapper.emitted('reconcile-submit')[0][0].payload).toEqual({
      account_id: '3',
      actual_balance: 0,
      reason: 'Kosongkan saldo dompet'
    })
    // Panggil onDone agar kembali ke riwayat
    wrapper.emitted('reconcile-submit')[0][0].onDone()
    await flushPromises()
    expect(wrapper.text()).toContain('Riwayat Transaksi (19)')

    // Sub-mode Edit Akun di dalam modal yang sama + kembali
    await wrapper.findAll('[role="dialog"] button').find((b) => b.text().trim() === 'Edit').trigger('click')
    expect(wrapper.text()).toContain('Edit Akun')
    expect(wrapper.find('#inline-acc-name').element.value).toBe('BCA Utama')
    await wrapper.find('button[aria-label="Kembali ke riwayat akun"]').trigger('click')
    expect(wrapper.text()).toContain('Riwayat Transaksi (19)')
    expect(wrapper.emitted('view-history')).toBeUndefined()

    // Tutup modal akun -> FAB (+) kanan bawah membuka Bottom Sheet Akun Baru
    await wrapper.find('button[aria-label="Tutup aksi akun"]').trigger('click')
    await wrapper.find('button[aria-label="Tambah akun baru"]').trigger('click')
    expect(wrapper.text()).toContain('Akun Baru')
    expect(wrapper.find('#acc-name').exists()).toBe(true)
  })

  it('DebtsView menampilkan ringkasan Utang Saya vs Utang Orang ke Saya, melipat catatan Lunas, dan bisa berpindah tab Orang Berutang', async () => {
    const wrapper = mount(DebtsView, {
      props: {
        debts: [
          { id: 'd1', lender_name: 'Koperasi', title: 'Pinjaman', principal_amount: 500000, paid_principal: 0, status: 'open' },
          { id: 'd2', lender_name: 'Lunas Bank', title: 'Cicilan Selesai', principal_amount: 200000, paid_principal: 200000, status: 'settled' }
        ],
        receivables: [
          { id: 'r1', person_name: 'Danu', title: 'Talangan', principal_amount: 150000, paid_amount: 0, status: 'open' },
          { id: 'r2', person_name: 'Sinta', title: 'Sudah Bayar', principal_amount: 50000, paid_amount: 50000, status: 'settled' }
        ],
        accounts: [{ id: 'a1', name: 'BCA', is_active: true }]
      }
    })

    expect(wrapper.text()).toContain('Utang Saya')
    expect(wrapper.text()).toContain('Utang Orang ke Saya')
    expect(wrapper.text()).toContain('Koperasi')
    expect(wrapper.text()).not.toContain('Lunas Bank')
    expect(wrapper.text()).toContain('Sudah Lunas (1)')

    await wrapper.findAll('button').find((b) => b.text().includes('Sudah Lunas (1)')).trigger('click')
    expect(wrapper.text()).toContain('Lunas Bank')

    // Tab 2 kolom floating di bawah + FAB (+) mengikuti tab aktif
    await wrapper.find('button[aria-label="Catat utang saya baru"]').trigger('click')
    expect(wrapper.find('[role="dialog"][aria-label="Catat Utang Saya"]').exists()).toBe(true)
    await wrapper.find('button[aria-label="Tutup form utang"]').trigger('click')

    const tabOrang = wrapper.findAll('[role="tab"]').find((b) => b.text().includes('Orang Berutang'))
    await tabOrang.trigger('click')
    expect(wrapper.text()).toContain('Danu')
    expect(wrapper.text()).not.toContain('Sinta')
    await wrapper.find('button[aria-label="Catat utang orang baru"]').trigger('click')
    expect(wrapper.find('[role="dialog"][aria-label="Catat Utang Orang"]').exists()).toBe(true)
    await wrapper.find('button[aria-label="Tutup form piutang"]').trigger('click')

    await wrapper.findAll('button').find((b) => b.text().includes('Sudah Lunas (1)')).trigger('click')
    expect(wrapper.text()).toContain('Sinta')
  })

  it('ReconcileModal dapat mencocokkan saldo menjadi Rp0 (allowZero)', async () => {
    const wrapper = mount(ReconcileModal, {
      props: {
        open: false,
        account: { id: 'a1', name: 'Dompet Tunai' },
        systemBalance: 25000
      }
    })

    await wrapper.setProps({ open: true })
    const numericInput = wrapper.find('#reconcile-actual')
    await numericInput.setValue('0')
    expect(numericInput.element.value).toBe('0')

    await wrapper.find('form').trigger('submit')
    const emitted = wrapper.emitted('submit')
    expect(emitted).toBeDefined()
    expect(emitted[0][0].payload).toMatchObject({
      account_id: 'a1',
      actual_balance: 0
    })
  })

  it('CategoriesView mengelompokkan subkategori di bawah induknya dan menampilkan bagian Diarsipkan', () => {
    const categories = [
      { id: 'c1', name: 'Makan & Minum', type: 'expense', parent_id: null, is_system: true, is_active: true },
      { id: 'c2', name: 'Transportasi', type: 'expense', parent_id: null, is_system: true, is_active: true },
      { id: 'c3', name: 'Kopi', type: 'expense', parent_id: 'c1', is_system: false, is_active: true },
      { id: 'c4', name: 'Arsip Lama', type: 'expense', parent_id: null, is_system: false, is_active: false }
    ]

    const wrapper = mount(CategoriesView, { props: { categories } })
    const text = wrapper.text()
    expect(text).toContain('Diarsipkan')
    expect(text).toContain('Arsip Lama')
    expect(text.indexOf('Kopi')).toBeGreaterThan(text.indexOf('Makan & Minum'))
    expect(text.indexOf('Kopi')).toBeLessThan(text.indexOf('Transportasi'))
  })

  it('TransactionHistoryView dapat memperluas detail transaksi multi-item', async () => {
    const wrapper = mount(TransactionHistoryView, {
      props: {
        accounts: [{ id: 'a1', name: 'BCA' }],
        categories: [
          { id: 'c1', name: 'Makan & Minum', type: 'expense' },
          { id: 'c2', name: 'Kebutuhan Rumah', type: 'expense' }
        ],
        merchants: [{ id: 'm1', name: 'Mirota' }],
        transactions: [
          {
            id: 'tx1',
            type: 'expense',
            title: 'Belanja Bulanan',
            transaction_date: '2026-12-08T10:00',
            total_amount: 90000,
            account_id: 'a1',
            merchant_id: 'm1',
            note: 'Stok kos',
            deleted_at: null
          }
        ],
        transactionItems: [
          { id: 'i1', transaction_id: 'tx1', description: 'Beras', category_id: 'c1', amount: 65000 },
          { id: 'i2', transaction_id: 'tx1', description: 'Sabun', category_id: 'c2', amount: 25000 }
        ]
      }
    })

    expect(wrapper.text()).toContain('Multi-item (2)')
    expect(wrapper.text()).not.toContain('Beras')

    const expandBtn = wrapper.find('button[aria-label="Rincian transaksi Belanja Bulanan"]')
    await expandBtn.trigger('click')
    expect(wrapper.text()).toContain('Beras')
    expect(wrapper.text()).toContain('Sabun')
    expect(wrapper.text()).toContain('Catatan: Stok kos')
  })

  it('ReconcileModal dan TransactionFormModal menutup via tombol Escape dan klik backdrop, serta memiliki label aksesibilitas', async () => {
    const recWrapper = mount(ReconcileModal, {
      props: {
        open: true,
        account: { id: 'a1', name: 'Dompet Tunai' },
        systemBalance: 25000
      }
    })

    expect(recWrapper.find('label[for="reconcile-actual"]').exists()).toBe(true)
    expect(recWrapper.find('#reconcile-actual').exists()).toBe(true)

    await recWrapper.find('[role="dialog"]').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(recWrapper.emitted('close')).toHaveLength(2)
    recWrapper.unmount()

    const txWrapper = mount(TransactionFormModal, {
      props: {
        open: true,
        accounts: [{ id: 'a1', name: 'BCA', is_active: true }],
        categories: [{ id: 'c1', name: 'Makan', type: 'expense', is_active: true }]
      }
    })

    await txWrapper.find('[role="dialog"]').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(txWrapper.emitted('close')).toHaveLength(2)
    txWrapper.unmount()
  })

  it('menampilkan tag versi aplikasi dan footer Crafted with love by Awanbeo di tab Lainnya', async () => {
    const wrapper = mount(App)
    await flushPromises()

    expect(wrapper.find('footer').exists()).toBe(false)

    await wrapper.findAll('nav button').find((btn) => btn.text().includes('Lainnya')).trigger('click')
    await flushPromises()

    expect(wrapper.find('footer').exists()).toBe(true)
    expect(wrapper.text()).toContain(`v${pkg.version}`)
    expect(wrapper.text()).toContain('Crafted with')
    expect(wrapper.text()).toContain('love')
    expect(wrapper.text()).toContain('Awanbeo')

    const authorLink = wrapper.find('footer a[href="https://awanbeo.my.id"]')
    expect(authorLink.exists()).toBe(true)
    expect(authorLink.attributes('target')).toBe('_blank')
    expect(authorLink.attributes('rel')).toBe('noopener noreferrer')

    const privacyLink = wrapper.find('footer a[href="/privacy.html"]')
    expect(privacyLink.exists()).toBe(true)
    expect(privacyLink.text()).toContain('Kebijakan Privasi')

    const termsLink = wrapper.find('footer a[href="/terms.html"]')
    expect(termsLink.exists()).toBe(true)
    expect(termsLink.text()).toContain('Syarat & Ketentuan')
    wrapper.unmount()
  })

  it('BackupSettingsView menyatukan tombol Sinkronkan Sekarang dan melipat Opsi Lanjutan', async () => {
    const remoteConflictFile = ref(null)
    const syncNow = vi.fn(async () => {
      const file = { id: 'f1', modifiedTime: '2026-12-08T18:00:00.000Z', size: '4096' }
      remoteConflictFile.value = file
      return { status: 'conflict', remoteFile: file }
    })

    const mockDrive = {
      isOnline: ref(true),
      isConfigured: ref(true),
      isConnected: ref(true),
      userProfile: ref({ email: 'yodi@example.com' }),
      lastBackupTime: ref(null),
      remoteConflictFile,
      revisions: ref([]),
      isLoadingRevisions: ref(false),
      autoBackupEnabled: ref(true),
      hasPendingBackup: ref(false),
      isConnecting: ref(false),
      isSyncing: ref(false),
      isBackingUp: ref(false),
      isRestoring: ref(false),
      connect: vi.fn(),
      disconnect: vi.fn(),
      setAutoBackupEnabled: vi.fn(),
      syncNow,
      backupNow: vi.fn(),
      restoreFromDrive: vi.fn(),
      listBackupRevisions: vi.fn(async () => []),
      restoreFromRevision: vi.fn()
    }

    const wrapper = mount(BackupSettingsView, {
      props: { drive: mockDrive }
    })

    expect(wrapper.text()).toContain('Sinkronkan Sekarang')
    expect(wrapper.text()).not.toContain('Riwayat Versi Google Drive')
    expect(wrapper.text()).not.toContain('Pulihkan Data Terbaru dari Drive')

    const advBtn = wrapper.findAll('button').find((b) => b.text().includes('Opsi Lanjutan'))
    expect(advBtn).toBeDefined()
    await advBtn.trigger('click')

    expect(wrapper.text()).toContain('Pulihkan Data Terbaru dari Drive')
    expect(wrapper.text()).toContain('Riwayat Versi Google Drive')

    const syncBtn = wrapper.findAll('button').find((b) => b.text().includes('Sinkronkan Sekarang'))
    await syncBtn.trigger('click')
    await flushPromises()

    expect(syncNow).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).toContain('Data Google Drive Berbeda')
    expect(wrapper.text()).toContain('Pulihkan dari Drive')
    expect(wrapper.text()).toContain('Timpa Drive dengan Data Perangkat Ini')
  })

  it('kontrol select dan input tanggal di panel filter TransactionHistoryView memiliki w-full, min-w-0, dan target sentuh min-h-11', async () => {
    const wrapper = mount(TransactionHistoryView, {
      props: {
        accounts: [{ id: 'a1', name: 'BCA' }],
        categories: [{ id: 'c1', name: 'Makan & Minum', type: 'expense' }],
        merchants: [{ id: 'm1', name: 'Mirota' }],
        transactions: [],
        transactionItems: []
      }
    })

    const filterBtn = wrapper.findAll('button').find((b) => b.text().includes('Filter'))
    expect(filterBtn).toBeDefined()
    await filterBtn.trigger('click')

    const controls = wrapper.findAll('select, input[type="date"]')
    expect(controls).toHaveLength(6)
    for (const ctrl of controls) {
      expect(ctrl.classes()).toContain('w-full')
      expect(ctrl.classes()).toContain('min-w-0')
      expect(ctrl.classes()).toContain('min-h-11')
    }
  })

  it('RecurringView mendukung frekuensi Harian (daily) pada daftar dan formulir tambah jadwal', async () => {
    const wrapper = mount(RecurringView, {
      props: {
        accounts: [{ id: 'a1', name: 'Dompet Tunai', is_active: true }],
        categories: [{ id: 'c1', name: 'Makan & Minum', type: 'expense', is_active: true }],
        recurringList: [
          {
            id: 'r1',
            title: 'Sarapan',
            type: 'expense',
            amount: 15000,
            account_id: 'a1',
            category_id: 'c1',
            frequency: 'daily',
            next_due_date: '2026-12-09',
            is_active: true
          }
        ]
      }
    })

    expect(wrapper.text()).toContain('Sarapan')
    expect(wrapper.text()).toContain('Harian')

    const addBtn = wrapper.find('button[aria-label="Tambah jadwal berulang"]')
    await addBtn.trigger('click')

    const freqSelect = wrapper.find('#rec-freq')
    const options = freqSelect.findAll('option').map((o) => ({
      value: o.element.value,
      text: o.text()
    }))
    expect(options).toContainEqual({ value: 'daily', text: 'Harian' })

    await wrapper.find('#rec-title').setValue('Parkir Harian')
    await wrapper.find('#rec-amount').setValue('5000')
    await freqSelect.setValue('daily')
    await wrapper.find('form').trigger('submit')

    const emitted = wrapper.emitted('create')
    expect(emitted).toBeDefined()
    expect(emitted[0][0].payload).toMatchObject({
      title: 'Parkir Harian',
      amount: 5000,
      frequency: 'daily'
    })
  })

  it('RecurringView menampilkan badge Saldo kurang hanya saat saldo akun tidak mencukupi', () => {
    const recurringList = [
      {
        id: 'r1',
        title: 'Listrik',
        type: 'expense',
        amount: 100000,
        account_id: 'a1',
        category_id: 'c1',
        frequency: 'monthly',
        next_due_date: '2026-12-09',
        is_active: true
      }
    ]

    const insufficientWrapper = mount(RecurringView, {
      props: {
        accounts: [{ id: 'a1', name: 'BCA', is_active: true }],
        accountBalances: new Map([['a1', 50000]]),
        categories: [{ id: 'c1', name: 'Tempat Tinggal', type: 'expense', is_active: true }],
        recurringList
      }
    })
    expect(insufficientWrapper.text()).toContain('Saldo kurang')

    const sufficientWrapper = mount(RecurringView, {
      props: {
        accounts: [{ id: 'a1', name: 'BCA', is_active: true }],
        accountBalances: new Map([['a1', 150000]]),
        categories: [{ id: 'c1', name: 'Tempat Tinggal', type: 'expense', is_active: true }],
        recurringList
      }
    })
    expect(sufficientWrapper.text()).not.toContain('Saldo kurang')
  })

  it('RecurringView menyinkronkan dropdown kategori saat jenis berganti antara Pengeluaran dan Pemasukan serta mendukung subkategori dan arsip saat edit', async () => {
    const categories = [
      { id: 'exp-1', name: 'Makan & Minum', type: 'expense', parent_id: null, is_active: true },
      { id: 'exp-sub', name: 'Kopi', type: 'expense', parent_id: 'exp-1', is_active: true },
      { id: 'exp-2', name: 'Transportasi', type: 'expense', parent_id: null, is_active: true },
      { id: 'inc-1', name: 'Gaji', type: 'income', parent_id: null, is_active: true },
      { id: 'inc-old', name: 'Bonus Lama', type: 'income', parent_id: null, is_active: false }
    ]

    const wrapper = mount(RecurringView, {
      props: {
        accounts: [{ id: 'a1', name: 'BCA', is_active: true }],
        categories,
        recurringList: [
          {
            id: 'r-inc',
            title: 'Bonus Tahunan',
            type: 'income',
            amount: 1000000,
            account_id: 'a1',
            category_id: 'inc-old',
            frequency: 'yearly',
            next_due_date: '2026-12-31',
            is_active: true
          }
        ]
      }
    })

    const addBtn = wrapper.find('button[aria-label="Tambah jadwal berulang"]')
    await addBtn.trigger('click')

    // Awalnya expense -> hanya kategori expense dengan subkategori di bawah induknya
    let catSelect = wrapper.find('#rec-category')
    let optionTexts = catSelect.findAll('option').map((o) => o.text())
    expect(optionTexts).toEqual(['Makan & Minum', '↳ Kopi', 'Transportasi'])
    expect(catSelect.element.value).toBe('exp-1')

    // Tab 3 kolom di bawah (Keluar | Masuk | Transfer)
    const tabLabels = wrapper.findAll('[role="tab"]').map((t) => t.text().trim())
    expect(tabLabels).toEqual(['Keluar', 'Masuk', 'Transfer'])

    // Ganti ke income via tab bottom dock -> opsi & value otomatis sinkron ke kategori income
    await wrapper.findAll('[role="tab"]').find((t) => t.text().trim() === 'Masuk').trigger('click')
    catSelect = wrapper.find('#rec-category')
    optionTexts = catSelect.findAll('option').map((o) => o.text())
    expect(optionTexts).toEqual(['Gaji'])
    expect(catSelect.element.value).toBe('inc-1')

    await wrapper.find('#rec-title').setValue('Gaji Bulanan')
    await wrapper.find('#rec-amount').setValue('5000000')
    await wrapper.find('form').trigger('submit')

    const emitted = wrapper.emitted('create')
    expect(emitted).toBeDefined()
    expect(emitted[0][0].payload).toMatchObject({
      type: 'income',
      category_id: 'inc-1'
    })

    // Tutup dan buka kembali tambah -> ganti ke income lalu balik ke expense
    await wrapper.find('button[aria-label="Tutup form jadwal berulang"]').trigger('click')
    await addBtn.trigger('click')
    await wrapper.findAll('[role="tab"]').find((t) => t.text().trim() === 'Masuk').trigger('click')
    expect(wrapper.find('#rec-category').element.value).toBe('inc-1')
    await wrapper.findAll('[role="tab"]').find((t) => t.text().trim() === 'Keluar').trigger('click')
    catSelect = wrapper.find('#rec-category')
    expect(catSelect.findAll('option').map((o) => o.text())).toEqual([
      'Makan & Minum',
      '↳ Kopi',
      'Transportasi'
    ])
    expect(catSelect.element.value).toBe('exp-1')

    // Edit jadwal income dengan kategori terarsip tetap mempertahankan kategorinya
    const editBtn = wrapper.find('button[aria-label="Edit jadwal Bonus Tahunan"]')
    await editBtn.trigger('click')
    catSelect = wrapper.find('#rec-category')
    expect(catSelect.findAll('option').map((o) => o.text())).toContain('Bonus Lama (Diarsipkan)')
    expect(catSelect.element.value).toBe('inc-old')
  })

  it('P2: BudgetsView menjumlahkan subkategori ke budget induk dengan progressbar aksesibel', () => {
    const monthKey = getJakartaDateInput().slice(0, 7)
    const wrapper = mount(BudgetsView, {
      props: {
        budgets: [{ id: 'b1', category_id: 'food', month_key: monthKey, limit_amount: 100000 }],
        categories: [
          { id: 'food', name: 'Makan & Minum', type: 'expense', parent_id: null, is_active: true },
          { id: 'coffee', name: 'Kopi', type: 'expense', parent_id: 'food', is_active: true }
        ],
        expenseBreakdown: [
          { categoryId: 'food', total: 60000 },
          { categoryId: 'coffee', total: 50000 }
        ]
      }
    })

    expect(wrapper.text()).toContain('Melebihi')
    expect(wrapper.text()).toContain('110%')
    expect(wrapper.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('110')
  })

  it('P2: CurrencyInput meneruskan aria-label ke input, mendukung nilai negatif, dan formatTanggalSingkat konsisten WIB', async () => {
    const wrapper = mount(CurrencyInput, {
      props: { id: 'test-amt', modelValue: -15000, allowNegative: true },
      attrs: { 'aria-label': 'Saldo rekonsiliasi' }
    })
    const input = wrapper.find('input#test-amt')
    expect(input.attributes('aria-label')).toBe('Saldo rekonsiliasi')
    expect(input.element.value).toBe('-15.000')

    await input.setValue('-25000')
    expect(wrapper.emitted('update:modelValue')[0]).toEqual([-25000])

    expect(formatTanggalSingkat('2026-12-08T00:30')).toBe('8 Des 2026')
    expect(formatTanggalSingkat('2026-12-08T23:45')).toBe('8 Des 2026')
  })

  it('P2: CategoriesView mereset form saat berpindah tab Pengeluaran ke Pemasukan dan mendukung tap-to-expand Edit kategori bawaan', async () => {
    const wrapper = mount(CategoriesView, {
      props: {
        categories: [
          { id: 'e1', name: 'Makan', type: 'expense', parent_id: null, is_active: true, is_system: true },
          { id: 'i1', name: 'Gaji', type: 'income', parent_id: null, is_active: true, is_system: false }
        ]
      }
    })
    // Tap baris kategori (konsep sama dengan Transaksi) untuk membuka aksi Edit
    await wrapper.find('button[aria-label="Rincian kategori Makan"]').trigger('click')
    await wrapper.find('button[aria-label="Edit kategori Makan"]').trigger('click')
    expect(wrapper.find('#cat-name').exists()).toBe(true)

    const incomeTab = wrapper.findAll('[role="tab"]').find((b) => b.text().includes('Pemasukan'))
    await incomeTab.trigger('click')
    expect(wrapper.find('#cat-name').exists()).toBe(false)
  })

  it('v1.4.0 UX: TransactionFormModal memakai defaultDate slider, tab 3 kolom di bawah, auto-buka picker akun grid/list, dan melipat Opsi Lainnya', async () => {
    const wrapper = mount(TransactionFormModal, {
      props: {
        open: false,
        defaultDate: '2026-12-20',
        accounts: [
          { id: 'a1', name: 'BRI', is_active: true },
          { id: 'a2', name: 'Tunai', is_active: true }
        ],
        accountBalances: new Map([
          ['a1', 500000],
          ['a2', 100000]
        ]),
        categories: [
          { id: 'c1', name: 'Makan', type: 'expense', is_active: true },
          { id: 'c2', name: 'Gaji', type: 'income', is_active: true }
        ]
      }
    })

    await wrapper.setProps({ open: true })
    // Default date mengikuti Date Slider
    expect(wrapper.find('#tx-date').element.value.slice(0, 10)).toBe('2026-12-20')

    // Otomatis membuka picker akun grid 3 kolom saat akun > 1 tanpa ada akun yang pre-selected
    expect(wrapper.text()).toContain('Dari Akun Mana?')
    const briGridBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'BRI')
    expect(briGridBtn.classes()).not.toContain('bg-primary')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.find('button[aria-label="Ubah ke tampilan daftar"]').trigger('click')
    expect(wrapper.text()).toContain('Rp')
    await wrapper.findAll('button').find((b) => b.text().includes('Tunai')).trigger('click')
    expect(wrapper.text()).not.toContain('Dari Akun Mana?')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined()

    // Opsi lainnya (Merchant, Multi-Item, Catatan) terlipat secara default
    expect(wrapper.find('#tx-merchant').exists()).toBe(false)
    expect(wrapper.find('#tx-note').exists()).toBe(false)
    await wrapper.findAll('button').find((b) => b.text().includes('Opsi Lainnya')).trigger('click')
    expect(wrapper.find('#tx-merchant').exists()).toBe(true)
    expect(wrapper.find('#tx-note').exists()).toBe(true)

    // Tab 3 kolom di bawah (Keluar | Masuk | Transfer)
    const tabLabels = wrapper.findAll('[role="tab"]').map((t) => t.text().trim())
    expect(tabLabels).toEqual(['Keluar', 'Masuk', 'Transfer'])

    // Mode Transfer: setelah akun dipilih di Keluar, pindah ke Transfer otomatis buka picker lagi (2x picker)
    // sementara pindah Keluar ↔ Masuk tidak membuka picker ulang
    await wrapper.findAll('[role="tab"]').find((t) => t.text().trim() === 'Masuk').trigger('click')
    expect(wrapper.text()).not.toContain('Masuk ke Akun Mana?')

    await wrapper.findAll('[role="tab"]').find((t) => t.text().trim() === 'Transfer').trigger('click')
    expect(wrapper.text()).toContain('Dari Akun Mana?')
    expect(wrapper.text()).toContain('1/2')
    await wrapper.findAll('button').find((b) => b.text().includes('BRI') && b.text().includes('Rp')).trigger('click')
    expect(wrapper.text()).toContain('Ke Akun Mana?')
    expect(wrapper.text()).toContain('2/2')
    // Pada langkah 2/2 Transfer, akun asal dinonaktifkan & akun tujuan belum ada yang terpilih
    const asalOpt = wrapper.findAll('button').find((b) => b.text().includes('BRI') && b.text().includes('Asal'))
    expect(asalOpt.attributes('disabled')).toBeDefined()
    const tunaiOpt = wrapper.findAll('button').find((b) => b.text().includes('Tunai') && b.text().includes('Rp'))
    expect(tunaiOpt.classes()).not.toContain('bg-info-soft')
    await tunaiOpt.trigger('click')
    expect(wrapper.text()).not.toContain('Ke Akun Mana?')

    // Kembali dari Transfer ke Keluar juga otomatis membuka picker lagi
    await wrapper.findAll('[role="tab"]').find((t) => t.text().trim() === 'Keluar').trigger('click')
    expect(wrapper.text()).toContain('Dari Akun Mana?')
    wrapper.unmount()
  })

  it('swipe horizontal antar 5 tab utama berpindah halaman dengan guard tepi layar iOS dan scroll vertikal', async () => {
    const wrapper = mount(App)
    await flushPromises()
    const main = wrapper.find('main').element

    const fireSwipe = (startX, startY, endX, endY) => {
      const start = new Event('touchstart', { bubbles: true })
      Object.defineProperty(start, 'touches', { value: [{ clientX: startX, clientY: startY }] })
      main.dispatchEvent(start)

      const end = new Event('touchend', { bubbles: true })
      Object.defineProperty(end, 'changedTouches', { value: [{ clientX: endX, clientY: endY }] })
      main.dispatchEvent(end)
    }

    // Edge swipe dari tepi kiri (x=10) diabaikan (jaga gesture Back iOS)
    fireSwipe(10, 200, 150, 200)
    await flushPromises()
    expect(wrapper.text()).toContain('Saldo Tersedia')

    // Scroll vertikal miring diabaikan
    fireSwipe(200, 300, 130, 120)
    await flushPromises()
    expect(wrapper.text()).toContain('Saldo Tersedia')

    // Swipe kiri dari area aman -> Transaksi ke Akun
    fireSwipe(260, 300, 120, 305)
    await flushPromises()
    expect(wrapper.text()).toContain('Akun & Dompet')

    // Swipe kanan -> Akun kembali ke Transaksi
    fireSwipe(120, 300, 260, 302)
    await flushPromises()
    expect(wrapper.text()).toContain('Saldo Tersedia')
    wrapper.unmount()
  })

  it('CategoriesView auto-pilih warna unik, menandai warna terpakai, dan mencegah simpan warna duplikat', async () => {
    const wrapper = mount(CategoriesView, {
      props: {
        categories: [
          { id: 'e1', name: 'Makan', type: 'expense', color: '#0A4D7A', parent_id: null, is_active: true, is_system: false },
          { id: 'e2', name: 'Transport', type: 'expense', color: '#2B8CE8', parent_id: null, is_active: true, is_system: false }
        ]
      }
    })

    await wrapper.find('button[aria-label="Tambah kategori baru"]').trigger('click')
    // Warna default harus langsung memilih warna yang belum dipakai (bukan #0A4D7A / #2B8CE8)
    expect(wrapper.find('#cat-color').element.value.toUpperCase()).not.toBe('#0A4D7A')
    expect(wrapper.find('#cat-color').element.value.toUpperCase()).not.toBe('#2B8CE8')
    expect(wrapper.text()).toContain('Unik')

    // Pilih warna yang sudah dipakai Makan (#0A4D7A) -> muncul peringatan & Simpan nonaktif
    const usedSwatch = wrapper.find('button[role="radio"][aria-label*="sudah dipakai Makan"]')
    expect(usedSwatch.exists()).toBe(true)
    await usedSwatch.trigger('click')
    expect(wrapper.text()).toContain('Sudah dipakai oleh')
    expect(wrapper.text()).toContain('Makan')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()

    // Klik 1-tap "Warna Lain" -> kembali unik & Simpan aktif
    await wrapper.findAll('button').find((b) => b.text().includes('Warna Lain')).trigger('click')
    expect(wrapper.text()).toContain('Unik')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeUndefined()
  })

  it('Lainnya -> Anggaran menampilkan FAB + di luar Transition dan membuka Bottom Sheet Atur Anggaran', async () => {
    const wrapper = mount(App)
    await flushPromises()
    await wrapper.findAll('nav button').find((b) => b.text().includes('Lainnya')).trigger('click')
    await flushPromises()
    await wrapper.findAll('button').find((b) => b.text().includes('Anggaran (Budget)')).trigger('click')
    await flushPromises()

    const fab = wrapper.find('button[aria-label="Atur anggaran baru"]')
    expect(fab.exists()).toBe(true)
    await fab.trigger('click')
    expect(wrapper.find('[role="dialog"][aria-label="Atur anggaran"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('v1.4.3: ReportsView memakai floating dock 1 baris (Slider Periode + tombol Bulanan/Ringkasan), Donut SVG, Bottom Sheet kategori, dan Rekap Saldo Bulanan', async () => {
    const monthKey = getJakartaDateInput().slice(0, 7)
    const accounts = [{ id: 'a1', name: 'BCA', opening_balance: 1000000, is_active: true }]
    const categories = [{ id: 'c1', name: 'Makan & Minum', type: 'expense', color: '#C41E3A', is_active: true }]
    const transactions = [
      { id: 't1', type: 'income', title: 'Gaji', account_id: 'a1', total_amount: 2000000, transaction_date: `${monthKey}-05T09:00`, deleted_at: null },
      { id: 't2', type: 'expense', title: 'Makan Siang', account_id: 'a1', total_amount: 50000, transaction_date: `${monthKey}-10T12:00`, deleted_at: null },
      { id: 't3', type: 'adjustment', title: 'Koreksi Bank', account_id: 'a1', total_amount: -10000, transaction_date: `${monthKey}-12T15:00`, deleted_at: null }
    ]
    const transactionItems = [
      { id: 'i1', transaction_id: 't2', description: 'Nasi Padang', category_id: 'c1', amount: 50000 }
    ]

    const wrapper = mount(ReportsView, {
      props: {
        accounts,
        accountBalances: new Map([['a1', 2940000]]),
        categories,
        transactions,
        transactionItems
      }
    })

    // Tanpa tab Anggaran -> hanya floating dock 1 baris (Slider Periode + tombol Bulanan)
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Anggaran')
    expect(wrapper.find('svg[role="img"]').exists()).toBe(true)
    expect(wrapper.find('div[aria-label="Navigasi periode laporan"]').exists()).toBe(true)
    expect(wrapper.find('div[aria-label="Filter tipe kategori"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Ketuk grafik untuk ganti ke')

    // Ketuk seluruh area Donut Chart untuk berganti Keluar -> Masuk -> Keluar
    await wrapper.find('button[aria-label="Ganti grafik ke pemasukan"]').trigger('click')
    expect(wrapper.text()).toContain('Rincian Pemasukan')
    await wrapper.find('button[aria-label="Ganti grafik ke pengeluaran"]').trigger('click')
    expect(wrapper.text()).toContain('Rincian Pengeluaran')

    // Tap baris kategori -> buka Bottom Sheet setengah layar tanpa emit select-category
    await wrapper.findAll('section button').find((b) => b.text().includes('Makan & Minum')).trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Makan Siang')
    expect(wrapper.emitted('select-category')).toBeUndefined()
    await wrapper.find('button[aria-label="Tutup rincian kategori"]').trigger('click')

    // Klik tombol Bulanan -> Rekap Arus Saldo Bulanan & tombol berubah menjadi Ringkasan
    const toggleBtn = wrapper.find('button[aria-label="Buka rekap bulanan"]')
    expect(toggleBtn.text()).toContain('Bulanan')
    await toggleBtn.trigger('click')
    expect(wrapper.text()).toContain('Saldo Awal')
    expect(wrapper.text()).toContain('Penyesuaian Saldo')
    expect(wrapper.text()).toContain('Saldo Akhir')
    expect(wrapper.find('div[aria-label="Navigasi periode laporan"]').exists()).toBe(false)

    // Klik tombol Ringkasan -> kembali ke Ringkasan Laporan + Slider Periode
    const backBtn = wrapper.find('button[aria-label="Kembali ke ringkasan laporan"]')
    expect(backBtn.text()).toContain('Ringkasan')
    await backBtn.trigger('click')
    expect(wrapper.find('svg[role="img"]').exists()).toBe(true)
    expect(wrapper.find('div[aria-label="Navigasi periode laporan"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('v1.5.2: Chip cepat TransactionFormModal hanya mengisi judul & kategori saat akun & nominal sudah diisi, ikut isi akun & nominal saat kosong, dan terfilter live tanpa dropdown', async () => {
    const accounts = [
      { id: 'a1', name: 'Tunai', type: 'cash', opening_balance: 500000, include_in_available_balance: true, is_active: true },
      { id: 'a2', name: 'BRI', type: 'bank', opening_balance: 1000000, include_in_available_balance: true, is_active: true }
    ]
    const categories = [
      { id: 'c-uncat', name: 'Lainnya', type: 'expense', system_key: 'uncategorized', is_active: true },
      { id: 'c-kopi', name: 'Kopi & Jajan', type: 'expense', is_active: true },
      { id: 'c-makan', name: 'Makan', type: 'expense', is_active: true }
    ]
    const merchants = [{ id: 'm1', name: 'Kedai Kopi', is_active: true }]
    const transactions = [
      {
        id: 'tx-1',
        type: 'expense',
        title: 'Kopi Susu',
        transaction_date: '2026-12-20T09:00',
        total_amount: 18000,
        account_id: 'a1',
        merchant_id: 'm1',
        deleted_at: null
      },
      {
        id: 'tx-2',
        type: 'expense',
        title: 'Makan Siang',
        transaction_date: '2026-12-21T12:00',
        total_amount: 30000,
        account_id: 'a1',
        merchant_id: null,
        deleted_at: null
      }
    ]
    const transactionItems = [
      { id: 'i1', transaction_id: 'tx-1', description: 'Kopi Susu', category_id: 'c-kopi', amount: 18000 },
      { id: 'i2', transaction_id: 'tx-2', description: 'Makan Siang', category_id: 'c-makan', amount: 30000 }
    ]

    const wrapper = mount(TransactionFormModal, {
      props: {
        open: false,
        initialType: 'expense',
        defaultDate: '2026-12-26',
        accounts,
        categories,
        merchants,
        transactions,
        transactionItems
      }
    })

    // Kasus 1: Akun & Nominal SUDAH diisi -> tap chip hanya isi judul & kategori
    await wrapper.setProps({ open: true })
    await wrapper.find('button[aria-label="Ubah ke tampilan daftar"]').trigger('click')
    await wrapper.findAll('button').find((b) => b.text().includes('BRI')).trigger('click')
    await wrapper.find('#tx-amount-main').setValue('45000')

    // Ketik 'kop' -> filter live di chip, tidak ada dropdown Rekomendasi Histori
    await wrapper.find('#tx-title').setValue('kop')
    expect(wrapper.text()).not.toContain('Rekomendasi Histori')
    const chipBtn = wrapper.findAll('button').find((b) => b.text().trim() === 'Kopi Susu')
    expect(chipBtn).toBeDefined()
    expect(wrapper.findAll('button').some((b) => b.text().trim() === 'Makan Siang')).toBe(false)

    await chipBtn.trigger('click')
    expect(wrapper.find('#tx-title').element.value).toBe('Kopi Susu')
    expect(wrapper.find('#tx-category-main').element.value).toBe('c-kopi')
    // Akun BRI dan nominal 45.000 tidak tertimpa, Opsi Lainnya tetap tertutup
    expect(wrapper.find('button[aria-label^="Pilih akun:"]').text()).toContain('BRI')
    expect(wrapper.find('#tx-amount-main').element.value).toBe('45.000')
    expect(wrapper.find('#tx-merchant').exists()).toBe(false)

    // Kasus 2: Akun & Nominal MASIH kosong -> tap chip ikut mengisi akun & nominal
    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    // Tutup AccountPickerSheet tanpa memilih akun dulu
    await wrapper.find('button[aria-label="Tutup pilihan akun"]').trigger('click')
    await wrapper.findAll('button').find((b) => b.text().trim() === 'Makan Siang').trigger('click')
    expect(wrapper.find('#tx-title').element.value).toBe('Makan Siang')
    expect(wrapper.find('#tx-category-main').element.value).toBe('c-makan')
    expect(wrapper.find('button[aria-label^="Pilih akun:"]').text()).toContain('Tunai')
    expect(wrapper.find('#tx-amount-main').element.value).toBe('30.000')
    wrapper.unmount()
  })

  it('v1.5.2: CategoriesView menghapus tag kategori bawaan, memperjelas visual subkategori, mengizinkan hapus kategori bawaan biasa, dan menampilkan transaksi pemakai kategori', async () => {
    const accounts = [{ id: 'a1', name: 'BCA', is_active: true }]
    const categories = [
      { id: 'c-food', name: 'Makan & Minum', type: 'expense', parent_id: null, color: '#EA580C', is_system: true, is_active: true },
      { id: 'c-kopi', name: 'Kopi', type: 'expense', parent_id: 'c-food', color: '#0A4D7A', is_system: false, is_active: true },
      { id: 'c-empty', name: 'Hiburan', type: 'expense', parent_id: null, color: '#9333EA', is_system: true, is_active: true },
      { id: 'c-uncat', name: 'Belum Dikategorikan', type: 'expense', parent_id: null, color: '#64748B', system_key: 'uncategorized', is_system: true, is_active: true }
    ]
    const transactions = [
      { id: 'tx1', type: 'expense', title: 'Es Kopi Susu', transaction_date: '2026-12-25T10:00', total_amount: 20000, account_id: 'a1', deleted_at: null }
    ]
    const transactionItems = [
      { id: 'i1', transaction_id: 'tx1', description: 'Es Kopi Susu', category_id: 'c-kopi', amount: 20000 }
    ]

    const wrapper = mount(CategoriesView, {
      props: { accounts, categories, transactions, transactionItems }
    })

    // Tag "Kategori bawaan" dihapus & induk punya badge '1 sub' & anak punya indent pl-9
    expect(wrapper.text()).not.toContain('Kategori bawaan')
    expect(wrapper.text()).toContain('1 sub')
    const childBtn = wrapper.find('button[aria-label="Rincian kategori Kopi"]')
    expect(childBtn.classes()).toContain('pl-9')

    // Belum Dikategorikan tidak punya tombol Hapus
    await wrapper.find('button[aria-label="Rincian kategori Belum Dikategorikan"]').trigger('click')
    expect(wrapper.find('button[aria-label="Hapus atau arsipkan kategori Belum Dikategorikan"]').exists()).toBe(false)

    // Kategori bawaan kosong (Hiburan) langsung emit delete-or-archive saat Hapus diklik
    await wrapper.find('button[aria-label="Rincian kategori Hiburan"]').trigger('click')
    await wrapper.find('button[aria-label="Hapus atau arsipkan kategori Hiburan"]').trigger('click')
    expect(wrapper.emitted('delete-or-archive')?.[0]).toEqual(['c-empty'])

    // Kategori yang masih dipakai transaksi (Kopi) membuka Bottom Sheet daftar transaksi
    await childBtn.trigger('click')
    await wrapper.find('button[aria-label="Hapus atau arsipkan kategori Kopi"]').trigger('click')
    expect(wrapper.text()).toContain('Hapus Kopi')
    expect(wrapper.text()).toContain('Es Kopi Susu')
    const hardDelBtn = wrapper.findAll('button').find((b) => b.text().includes('Hapus Permanen'))
    expect(hardDelBtn.attributes('disabled')).toBeDefined()

    // Klik Ubah pada transaksi memancarkan edit-transaction
    await wrapper.find('button[aria-label="Ubah kategori transaksi Es Kopi Susu"]').trigger('click')
    expect(wrapper.emitted('edit-transaction')).toHaveLength(1)

    // Klik Arsipkan Saja memancarkan delete-or-archive
    const archiveBtn = wrapper.findAll('button').find((b) => b.text().includes('Arsipkan Saja'))
    await archiveBtn.trigger('click')
    expect(wrapper.emitted('delete-or-archive')?.[1]).toEqual(['c-kopi'])
    wrapper.unmount()
  })

  it('Lainnya -> Panduan menampilkan 6 topik akordeon dan tombol pintas Buka Akun berpindah ke tab Akun', async () => {
    const wrapper = mount(App)
    await flushPromises()

    await wrapper.findAll('nav button').find((b) => b.text().includes('Lainnya')).trigger('click')
    await flushPromises()

    const guideMenuBtn = wrapper.findAll('button').find((b) => b.text().includes('Panduan'))
    expect(guideMenuBtn).toBeDefined()
    await guideMenuBtn.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Panduan Penggunaan')
    expect(wrapper.text()).toContain('Mulai Pertama Kali (3 Langkah)')
    expect(wrapper.text()).toContain('Atur akun & saldo awal')

    const installBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Pasang di Layar HP (Android & iPhone)'))
    await installBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('iPhone (Safari)')
    expect(wrapper.text()).toContain('Android (Chrome)')

    // Buka lagi topik #1 lalu tekan tombol pintas Buka Akun
    await wrapper.findAll('button').find((b) => b.text().includes('Mulai Pertama Kali (3 Langkah)')).trigger('click')
    await flushPromises()
    await wrapper.findAll('button').find((b) => b.text().trim() === 'Buka Akun').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Total Saldo Tersedia')
    wrapper.unmount()
  })

  it('OnboardingModal tampil 1x untuk pengguna baru tanpa transaksi, bisa navigasi ke Akun, dan dapat diputar ulang dari Panduan', async () => {
    localStorage.removeItem('cataty_onboarded')
    const wrapper = mount(App)
    await vi.waitFor(() => {
      expect(wrapper.find('[role="dialog"][aria-label="Pengenalan Cataty"]').exists()).toBe(true)
    }, { timeout: 2000 })
    expect(wrapper.text()).toContain('Catatan keuangan ringan & pribadi')

    // Lanjut 3x ke slide ke-4
    for (let i = 0; i < 3; i += 1) {
      await wrapper.findAll('button').find((b) => b.text().trim() === 'Lanjut').trigger('click')
    }
    expect(wrapper.text()).toContain('Pasang di layar HP & siap pakai')

    // Klik Atur Akun Dulu -> simpan flag, tutup modal, pindah ke tab Akun
    await wrapper.findAll('button').find((b) => b.text().trim() === 'Atur Akun Dulu').trigger('click')
    await flushPromises()
    expect(localStorage.getItem('cataty_onboarded')).toBe('true')
    expect(wrapper.find('[role="dialog"][aria-label="Pengenalan Cataty"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Total Saldo Tersedia')

    // Buka Lainnya -> Panduan -> Lihat Pengenalan Awal Lagi -> lalu Lewati
    await wrapper.findAll('nav button').find((b) => b.text().includes('Lainnya')).trigger('click')
    await flushPromises()
    await wrapper.findAll('button').find((b) => b.text().includes('Panduan')).trigger('click')
    await flushPromises()
    await wrapper.findAll('button').find((b) => b.text().includes('Lihat Pengenalan Awal Lagi')).trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="dialog"][aria-label="Pengenalan Cataty"]').exists()).toBe(true)
    await wrapper.findAll('button').find((b) => b.text().trim() === 'Lewati').trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="dialog"][aria-label="Pengenalan Cataty"]').exists()).toBe(false)
    wrapper.unmount()
  })
})
