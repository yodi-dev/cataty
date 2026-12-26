import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  LedgerValidationError,
  validateTransactionPayload,
  computeAccountBalances,
  computeSummaryMetrics,
  computeCategoryBreakdown,
  getAutoFillSuggestions,
  getQuickChipSuggestions,
  computeMonthlyTrend,
  computeMonthlyBalanceStatement
} from '../utils/ledgerEngine.js'
import { getMonthEndDate, formatBulanSingkat } from '../utils/format.js'

const makeAccounts = () => [
  {
    id: 'acc-main',
    name: 'Rekening Utama',
    type: 'bank',
    opening_balance: 1000000,
    include_in_available_balance: true,
    show_balance_on_dashboard: true,
    is_active: true
  },
  {
    id: 'acc-savings',
    name: 'Tabungan',
    type: 'savings',
    opening_balance: 0,
    include_in_available_balance: false,
    show_balance_on_dashboard: false,
    is_active: true
  },
  {
    id: 'acc-emergency',
    name: 'Dana Darurat',
    type: 'savings',
    opening_balance: 500000,
    include_in_available_balance: false,
    show_balance_on_dashboard: false,
    is_active: true
  }
]

const makeCategories = () => [
  { id: 'cat-food', name: 'Makan & Minum', type: 'expense', system_key: null },
  { id: 'cat-house', name: 'Kebutuhan Rumah', type: 'expense', system_key: null },
  { id: 'cat-uncat-exp', name: 'Belum Dikategorikan', type: 'expense', system_key: 'uncategorized' },
  { id: 'cat-other-exp', name: 'Lainnya', type: 'expense', system_key: 'other' },
  { id: 'cat-salary', name: 'Gaji', type: 'income', system_key: null }
]

describe('Ledger Engine & Financial Invariants', () => {
  it('T-07: menolak total transaksi yang tidak sama dengan jumlah item', () => {
    const accountsById = new Map(makeAccounts().map((a) => [a.id, a]))
    const categoriesById = new Map(makeCategories().map((c) => [c.id, c]))

    expect(() =>
      validateTransactionPayload(
        {
          type: 'expense',
          title: 'Belanja',
          transaction_date: '2026-12-08T10:00',
          account_id: 'acc-main',
          total_amount: 99999,
          items: [
            { description: 'Beras', category_id: 'cat-food', amount: 30000 },
            { description: 'Sabun', category_id: 'cat-house', amount: 20000 }
          ]
        },
        { accountsById, categoriesById }
      )
    ).toThrow(LedgerValidationError)
  })

  it('T-08: menolak kategori Expense dipakai pada transaksi Income', () => {
    const accountsById = new Map(makeAccounts().map((a) => [a.id, a]))
    const categoriesById = new Map(makeCategories().map((c) => [c.id, c]))

    expect(() =>
      validateTransactionPayload(
        {
          type: 'income',
          title: 'Masuk',
          transaction_date: '2026-12-08T10:00',
          account_id: 'acc-main',
          items: [{ description: 'Item', category_id: 'cat-food', amount: 50000 }]
        },
        { accountsById, categoriesById }
      )
    ).toThrow(LedgerValidationError)
  })

  it('T-09: menolak transfer dengan akun asal dan tujuan sama', () => {
    const accountsById = new Map(makeAccounts().map((a) => [a.id, a]))
    const categoriesById = new Map(makeCategories().map((c) => [c.id, c]))

    expect(() =>
      validateTransactionPayload(
        {
          type: 'transfer',
          title: 'Transfer Gagal',
          transaction_date: '2026-12-08T10:00',
          from_account_id: 'acc-main',
          to_account_id: 'acc-main',
          total_amount: 50000
        },
        { accountsById, categoriesById }
      )
    ).toThrow(LedgerValidationError)
  })

  it('T-01 s/d T-05 & T-14: menghitung saldo akun, Available Balance, Total Aset, dan Net Cash Flow secara konsisten', () => {
    const accounts = makeAccounts()
    const transactions = [
      // T-01: Expense Rp25.000
      {
        id: 'tx-1',
        type: 'expense',
        title: 'Makan Siang',
        transaction_date: '2026-12-08T12:00',
        total_amount: 25000,
        account_id: 'acc-main',
        deleted_at: null
      },
      // T-02: Income Rp100.000
      {
        id: 'tx-2',
        type: 'income',
        title: 'Bonus',
        transaction_date: '2026-12-08T13:00',
        total_amount: 100000,
        account_id: 'acc-main',
        deleted_at: null
      },
      // T-03 & T-04: Transfer Rp10.000 ke Tabungan
      {
        id: 'tx-3',
        type: 'transfer',
        title: 'Nabung',
        transaction_date: '2026-12-08T14:00',
        total_amount: 10000,
        from_account_id: 'acc-main',
        to_account_id: 'acc-savings',
        deleted_at: null
      },
      // T-05: Transfer kembali Rp4.000 dari Tabungan
      {
        id: 'tx-4',
        type: 'transfer',
        title: 'Tarik Tabungan',
        transaction_date: '2026-12-08T15:00',
        total_amount: 4000,
        from_account_id: 'acc-savings',
        to_account_id: 'acc-main',
        deleted_at: null
      },
      // T-14: Transfer Rp50.000 ke Dana Darurat
      {
        id: 'tx-5',
        type: 'transfer',
        title: 'Isi Dana Darurat',
        transaction_date: '2026-12-08T16:00',
        total_amount: 50000,
        from_account_id: 'acc-main',
        to_account_id: 'acc-emergency',
        deleted_at: null
      }
    ]

    const balances = computeAccountBalances({ accounts, transactions })
    // Main: 1.000.000 - 25.000 + 100.000 - 10.000 + 4.000 - 50.000 = 1.019.000
    expect(balances.get('acc-main')).toBe(1019000)
    // Savings: 0 + 10.000 - 4.000 = 6.000
    expect(balances.get('acc-savings')).toBe(6000)
    // Emergency: 500.000 + 50.000 = 550.000
    expect(balances.get('acc-emergency')).toBe(550000)

    const summary = computeSummaryMetrics({
      accounts,
      accountBalances: balances,
      transactions,
      startDate: '2026-12-01',
      endDate: '2026-12-31'
    })

    expect(summary.availableBalance).toBe(1019000)
    expect(summary.totalTrackedAssets).toBe(1019000 + 6000 + 550000)
    expect(summary.periodIncome).toBe(100000)
    expect(summary.periodExpense).toBe(25000)
    expect(summary.netCashFlow).toBe(75000)
  })

  it('T-06 & T-11: multi-item breakdown per kategori dan menyembunyikan kategori tanpa transaksi', () => {
    const categories = makeCategories()
    const transactions = [
      {
        id: 'tx-multi',
        type: 'expense',
        title: 'Belanja Mirota',
        transaction_date: '2026-12-08T17:00',
        total_amount: 50000,
        account_id: 'acc-main',
        deleted_at: null
      }
    ]
    const transactionItems = [
      { id: 'i-1', transaction_id: 'tx-multi', description: 'Beras', category_id: 'cat-food', amount: 30000 },
      { id: 'i-2', transaction_id: 'tx-multi', description: 'Sabun', category_id: 'cat-house', amount: 20000 }
    ]

    const breakdown = computeCategoryBreakdown({
      transactions,
      transactionItems,
      categories,
      type: 'expense',
      startDate: '2026-12-01',
      endDate: '2026-12-31'
    })

    expect(breakdown).toHaveLength(2)
    expect(breakdown[0]).toMatchObject({ categoryId: 'cat-food', total: 30000 })
    expect(breakdown[1]).toMatchObject({ categoryId: 'cat-house', total: 20000 })
  })

  it('T-13: rekomendasi auto-fill berdasarkan kemiripan title tanpa duplikasi', () => {
    const transactions = [
      {
        id: 'tx-a',
        type: 'expense',
        title: 'Trans Jogja',
        transaction_date: '2026-12-01T08:00',
        total_amount: 3600,
        account_id: 'acc-main',
        merchant_id: null,
        deleted_at: null
      },
      {
        id: 'tx-b',
        type: 'expense',
        title: 'Trans Jogja',
        transaction_date: '2026-12-08T08:00',
        total_amount: 3600,
        account_id: 'acc-main',
        merchant_id: null,
        deleted_at: null
      }
    ]
    const transactionItems = [
      { id: 'ia', transaction_id: 'tx-a', description: 'Tiket', category_id: 'cat-food', amount: 3600 },
      { id: 'ib', transaction_id: 'tx-b', description: 'Tiket', category_id: 'cat-food', amount: 3600 }
    ]

    const suggestions = getAutoFillSuggestions({
      titleQuery: '  trans jogja ',
      transactions,
      transactionItems
    })

    expect(suggestions).toHaveLength(1)
    expect(suggestions[0].sourceTransactionId).toBe('tx-b')
  })

  it('menghitung tren bulanan Income vs Expense tanpa memasukkan Transfer', () => {
    const transactions = [
      { id: '1', type: 'income', transaction_date: '2026-11-10T10:00', total_amount: 500000, deleted_at: null },
      { id: '2', type: 'expense', transaction_date: '2026-12-01T10:00', total_amount: 200000, deleted_at: null },
      { id: '3', type: 'transfer', transaction_date: '2026-12-02T10:00', total_amount: 300000, deleted_at: null }
    ]
    const trend = computeMonthlyTrend({ transactions, months: 3, endMonthKey: '2026-12' })
    expect(trend).toHaveLength(3)
    expect(trend[1]).toEqual({ monthKey: '2026-11', income: 500000, expense: 0 })
    expect(trend[2]).toEqual({ monthKey: '2026-12', income: 0, expense: 200000 })
  })

  it('getMonthEndDate dan formatBulanSingkat menghitung akhir bulan dan nama bulan Indonesia dengan akurat', () => {
    expect(getMonthEndDate('2026-02')).toBe('2026-02-28')
    expect(getMonthEndDate('2028-02')).toBe('2028-02-29')
    expect(getMonthEndDate('2026-04')).toBe('2026-04-30')
    expect(getMonthEndDate('2026-12')).toBe('2026-12-31')
    expect(formatBulanSingkat('2026-08')).toBe('Agu')
    expect(formatBulanSingkat('2026-12')).toBe('Des')
    expect(getMonthEndDate('2026-13')).toBe('2026-13-28')
  })

  it('P3: computeMonthlyTrend tanpa endMonthKey memakai bulan WIB bukan UTC', () => {
    vi.useFakeTimers()
    // 2026-12-31 18:00 UTC = 2027-01-01 01:00 WIB
    vi.setSystemTime(new Date('2026-12-31T18:00:00Z'))
    try {
      const trend = computeMonthlyTrend({ transactions: [], months: 2 })
      expect(trend.map((t) => t.monthKey)).toEqual(['2026-12', '2027-01'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('v1.4.0: computeMonthlyBalanceStatement menghitung Saldo Awal, Masuk, Keluar, Selisih, Penyesuaian, dan Saldo Akhir secara akurat', () => {
    const accounts = [
      { id: 'a1', name: 'BCA', opening_balance: 1000000, is_active: true },
      { id: 'a2', name: 'Arsip', opening_balance: 999999, is_active: false }
    ]
    const transactions = [
      { id: 't1', type: 'income', account_id: 'a1', total_amount: 500000, transaction_date: '2026-11-10T09:00', deleted_at: null },
      { id: 't2', type: 'expense', account_id: 'a1', total_amount: 200000, transaction_date: '2026-11-20T12:00', deleted_at: null },
      { id: 't3', type: 'adjustment', account_id: 'a1', total_amount: -50000, transaction_date: '2026-12-05T15:00', deleted_at: null },
      { id: 't4', type: 'expense', account_id: 'a1', total_amount: 100000, transaction_date: '2026-12-10T18:00', deleted_at: null }
    ]

    const stmts = computeMonthlyBalanceStatement({
      accounts,
      transactions,
      endMonthKey: '2026-12',
      months: 12
    })

    expect(stmts.map((s) => s.monthKey)).toEqual(['2026-12', '2026-11'])
    expect(stmts[1]).toMatchObject({
      monthKey: '2026-11',
      startBalance: 1000000,
      income: 500000,
      expense: 200000,
      netCashFlow: 300000,
      correction: 0,
      endBalance: 1300000
    })
    expect(stmts[0]).toMatchObject({
      monthKey: '2026-12',
      startBalance: 1300000,
      income: 0,
      expense: 100000,
      netCashFlow: -100000,
      correction: -50000,
      endBalance: 1150000
    })
  })

  it('v1.5.2: getQuickChipSuggestions mengurutkan berdasarkan frekuensi & terbaru, memfilter live saat mengetik, dan memfilter tipe aktif', () => {
    const transactions = [
      { id: 't1', type: 'expense', title: 'Kopi Susu', transaction_date: '2026-12-01T08:00', total_amount: 18000, account_id: 'a1', deleted_at: null },
      { id: 't2', type: 'expense', title: 'Kopi Susu', transaction_date: '2026-12-05T08:00', total_amount: 20000, account_id: 'a2', deleted_at: null },
      { id: 't3', type: 'expense', title: 'Kopi Susu', transaction_date: '2026-12-06T08:00', total_amount: 22000, account_id: 'a2', deleted_at: null },
      { id: 't4', type: 'expense', title: 'Makan Siang', transaction_date: '2026-12-10T12:00', total_amount: 25000, account_id: 'a1', deleted_at: null },
      { id: 't5', type: 'expense', title: 'Es Kopi', transaction_date: '2026-12-09T14:00', total_amount: 15000, account_id: 'a1', deleted_at: null },
      { id: 't6', type: 'expense', title: 'Es Kopi', transaction_date: '2026-12-11T14:00', total_amount: 15000, account_id: 'a1', deleted_at: null },
      { id: 't7', type: 'income', title: 'Gaji Bulanan', transaction_date: '2026-12-01T09:00', total_amount: 5000000, account_id: 'a1', deleted_at: null },
      { id: 't8', type: 'expense', title: 'Dihapus', transaction_date: '2026-12-12T09:00', total_amount: 99000, account_id: 'a1', deleted_at: '2026-12-12T10:00' }
    ]
    const transactionItems = [
      { id: 'i1', transaction_id: 't1', category_id: 'cat-jajan', amount: 18000 },
      { id: 'i2', transaction_id: 't2', category_id: 'cat-kopi', amount: 20000 },
      { id: 'i3', transaction_id: 't3', category_id: 'cat-kopi', amount: 22000 },
      { id: 'i4', transaction_id: 't4', category_id: 'cat-makan', amount: 25000 },
      { id: 'i5', transaction_id: 't5', category_id: 'cat-kopi', amount: 15000 },
      { id: 'i6', transaction_id: 't6', category_id: 'cat-kopi', amount: 15000 },
      { id: 'i7', transaction_id: 't7', category_id: 'cat-gaji', amount: 5000000 }
    ]

    // Tanpa query: Kopi Susu (3x) -> Es Kopi (2x) -> Makan Siang (1x), Gaji & Dihapus tidak masuk
    const initial = getQuickChipSuggestions({ transactions, transactionItems, type: 'expense' })
    expect(initial.map((c) => c.title)).toEqual(['Kopi Susu', 'Es Kopi', 'Makan Siang'])
    expect(initial[0].category_id).toBe('cat-kopi')
    expect(initial[0].total_amount).toBe(22000)

    // Filter live 'kopi': prefix 'Kopi Susu' lebih dulu dari substring 'Es Kopi'
    const filtered = getQuickChipSuggestions({ transactions, transactionItems, type: 'expense', query: 'kopi' })
    expect(filtered.map((c) => c.title)).toEqual(['Kopi Susu', 'Es Kopi'])

    // Exact match disembunyikan
    const exact = getQuickChipSuggestions({ transactions, transactionItems, type: 'expense', query: 'kopi susu' })
    expect(exact).toHaveLength(0)

    // Tipe income hanya mengembalikan pemasukan
    const incomeOnly = getQuickChipSuggestions({ transactions, transactionItems, type: 'income' })
    expect(incomeOnly.map((c) => c.title)).toEqual(['Gaji Bulanan'])
  })
})
