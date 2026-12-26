import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import Dexie from 'dexie'
import { createCatatyStore } from '../composables/useCatatyDB.js'
import { LedgerValidationError } from '../utils/ledgerEngine.js'
import { getJakartaDateInput } from '../utils/format.js'

function createTestDatabase(name) {
  const testDb = new Dexie(name)
  testDb.version(1).stores({
    accounts:
      'id, name, type, include_in_available_balance, show_balance_on_dashboard, is_active, created_at',
    categories: 'id, name, type, parent_id, is_system, is_active',
    merchants: 'id, name, is_active',
    transactions:
      'id, type, title, transaction_date, account_id, from_account_id, to_account_id, merchant_id, source_type, source_id, deleted_at, created_at',
    transaction_items: 'id, transaction_id, category_id',
    reconciliations: 'id, account_id, transaction_id, reconciled_at',
    receivables: 'id, person_name, account_id, status, due_date, created_at',
    receivable_payments: 'id, receivable_id, account_id, transaction_id, paid_at',
    debts: 'id, lender_name, account_id, status, due_date, created_at',
    debt_payments: 'id, debt_id, account_id, transaction_id, paid_at',
    budgets: 'id, category_id, month_key, &[category_id+month_key]',
    recurring_transactions: 'id, type, next_due_date, is_active'
  })
  return testDb
}

describe('CatatyDB Integration & Atomic Operations', () => {
  let db
  let store
  let mutCount

  beforeEach(async () => {
    mutCount = 0
    db = createTestDatabase(`cataty-test-${Date.now()}-${Math.random()}`)
    store = createCatatyStore(db, {
      onMutated: () => {
        mutCount += 1
      }
    })
    await store.init()
  })

  it('melakukan seeding kategori Bahasa Indonesia dan akun default', () => {
    expect(store.accounts.value.length).toBeGreaterThanOrEqual(3)
    const expCatNames = store.categories.value
      .filter((c) => c.type === 'expense')
      .map((c) => c.name)

    expect(expCatNames).toContain('Makan & Minum')
    expect(expCatNames).toContain('Belum Dikategorikan')
    expect(expCatNames).toContain('Lainnya')
  })

  it('T-12 & Edit/Delete: membuat, mengedit, dan menghapus Expense memperbarui saldo secara atomik', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    // Tambah Income awal 200.000
    await store.createTransaction({
      type: 'income',
      title: 'Gaji',
      transaction_date: '2026-12-08T09:00',
      account_id: mainAcc.id,
      items: [
        {
          description: 'Gaji',
          category_id: store.categories.value.find((c) => c.name === 'Gaji').id,
          amount: 200000
        }
      ]
    })

    // Tambah Expense 50.000
    const { transaction } = await store.createTransaction({
      type: 'expense',
      title: 'Makan Siang',
      transaction_date: '2026-12-08T12:00',
      account_id: mainAcc.id,
      items: [{ description: 'Nasi Padang', category_id: foodCat.id, amount: 50000 }]
    })

    expect(store.accountBalances.value.get(mainAcc.id)).toBe(150000)

    // Edit Expense jadi 75.000
    await store.updateTransaction(transaction.id, {
      type: 'expense',
      title: 'Makan Siang',
      transaction_date: '2026-12-08T12:00',
      account_id: mainAcc.id,
      items: [{ description: 'Nasi Padang + Es Teh', category_id: foodCat.id, amount: 75000 }]
    })

    expect(store.accountBalances.value.get(mainAcc.id)).toBe(125000)

    // Hapus Expense
    await store.deleteTransaction(transaction.id)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(200000)
    expect(mutCount).toBeGreaterThanOrEqual(3)
  })

  it('mengarsipkan kategori custom yang sudah dipakai dan menghapus yang belum dipakai', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const usedCat = await store.createCategory({ name: 'Kopi Spesialti', type: 'expense' })
    const unusedCat = await store.createCategory({ name: 'Hobi Baru', type: 'expense' })

    await store.createTransaction({
      type: 'expense',
      title: 'Ngopi',
      transaction_date: '2026-12-08T15:00',
      account_id: mainAcc.id,
      items: [{ description: 'V60', category_id: usedCat.id, amount: 30000 }]
    })

    const resUsed = await store.deleteOrArchiveCategory(usedCat.id)
    expect(resUsed.action).toBe('archived')
    expect(store.categoriesById.value.get(usedCat.id).is_active).toBe(false)

    const resUnused = await store.deleteOrArchiveCategory(unusedCat.id)
    expect(resUnused.action).toBe('deleted')
    expect(store.categoriesById.value.has(unusedCat.id)).toBe(false)
  })

  it('Reconcile Saldo: menghitung selisih akurat dan membuat adjustment auditable tanpa mengubah Income/Expense', async () => {
    const cashAcc = store.accounts.value.find((a) => a.name === 'Dompet Tunai')
    await store.createTransaction({
      type: 'income',
      title: 'Uang Saku',
      transaction_date: '2026-12-08T08:00',
      account_id: cashAcc.id,
      items: [
        {
          description: 'Tunai',
          category_id: store.categories.value.find((c) => c.name === 'Gaji').id,
          amount: 150000
        }
      ]
    })

    await store.reconcileAccountBalance({
      account_id: cashAcc.id,
      actual_balance: 145000,
      reason: 'Selisih uang kecil'
    })

    expect(store.accountBalances.value.get(cashAcc.id)).toBe(145000)
    expect(store.currentMonthSummary.value.periodIncome).toBe(150000)
    expect(store.currentMonthSummary.value.periodExpense).toBe(0)
    expect(store.reconciliations.value).toHaveLength(1)
  })

  it('Piutang & Utang: memengaruhi kas & Net Worth dengan benar serta memisahkan pokok dan bunga utang', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const salaryCat = store.categories.value.find((c) => c.name === 'Gaji')

    // Saldo awal via gaji 1.000.000
    await store.createTransaction({
      type: 'income',
      title: 'Gaji',
      transaction_date: '2026-12-08T08:00',
      account_id: mainAcc.id,
      items: [{ description: 'Gaji', category_id: salaryCat.id, amount: 1000000 }]
    })

    // Talangi Danu Rp200.000 -> Kas jadi 800.000, Piutang 200.000, Net Worth tetap 1.000.000
    const rec = await store.createReceivable({
      person_name: 'Danu',
      account_id: mainAcc.id,
      principal_amount: 200000
    })
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(800000)
    expect(store.currentMonthSummary.value.totalReceivables).toBe(200000)
    expect(store.currentMonthSummary.value.netWorth).toBe(1000000)

    // Danu bayar sebagian 50.000 -> Kas 850.000, Piutang 150.000
    await store.recordReceivablePayment({
      receivable_id: rec.id,
      account_id: mainAcc.id,
      amount: 50000
    })
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(850000)
    expect(store.currentMonthSummary.value.totalReceivables).toBe(150000)

    // Terima pinjaman 500.000 -> Kas 1.350.000, Utang 500.000, Net Worth tetap 1.000.000
    const debt = await store.createDebt({
      lender_name: 'Koperasi',
      account_id: mainAcc.id,
      principal_amount: 500000
    })
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(1350000)
    expect(store.currentMonthSummary.value.totalDebts).toBe(500000)
    expect(store.currentMonthSummary.value.netWorth).toBe(1000000)

    // Bayar cicilan: pokok 100.000 + bunga 10.000
    await store.recordDebtPayment({
      debt_id: debt.id,
      account_id: mainAcc.id,
      principal_paid: 100000,
      interest_paid: 10000
    })

    // Kas berkurang 110.000 (1.350.000 - 110.000 = 1.240.000)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(1240000)
    // Sisa utang turun jadi 400.000
    expect(store.currentMonthSummary.value.totalDebts).toBe(400000)
    // Bunga 10.000 tercatat sebagai Expense Biaya Keuangan
    expect(store.currentMonthSummary.value.periodExpense).toBe(10000)
    // Net Worth turun tepat 10.000 (sebesar bunga) -> 990.000
    expect(store.currentMonthSummary.value.netWorth).toBe(990000)
  })

  it('menolak pembayarannya jika melebihi sisa piutang', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const rec = await store.createReceivable({
      person_name: 'Budi',
      account_id: mainAcc.id,
      principal_amount: 50000
    })

    await expect(
      store.recordReceivablePayment({
        receivable_id: rec.id,
        account_id: mainAcc.id,
        amount: 60000
      })
    ).rejects.toThrow(LedgerValidationError)
  })

  it('Budget & Recurring: menyimpan anggaran dan mengonfirmasi transaksi berulang ke bulan berikutnya', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const salaryCat = store.categories.value.find((c) => c.type === 'income' && c.name === 'Gaji')
    const internetCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Komunikasi & Internet'
    )

    await store.createTransaction({
      type: 'income',
      title: 'Gaji',
      transaction_date: '2026-12-01T08:00',
      account_id: mainAcc.id,
      items: [{ description: 'Gaji', category_id: salaryCat.id, amount: 500000 }]
    })

    await store.upsertBudget({
      category_id: internetCat.id,
      month_key: '2026-12',
      limit_amount: 300000
    })
    expect(store.budgets.value).toHaveLength(1)

    const rec = await store.createRecurring({
      title: 'Wi-Fi Kos',
      type: 'expense',
      amount: 150000,
      account_id: mainAcc.id,
      category_id: internetCat.id,
      frequency: 'monthly',
      next_due_date: '2026-12-08'
    })

    await store.confirmRecurringTransaction(rec.id)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(350000)
    const updatedRec = store.recurringTransactions.value.find((r) => r.id === rec.id)
    expect(updatedRec.next_due_date).toBe('2027-01-08')
  })

  it('Batch 1 Audit: menghapus note saat edit menjadi null dan menolak edit/hapus transaksi adjustment atau debt', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    const { transaction } = await store.createTransaction({
      type: 'expense',
      title: 'Kopi',
      transaction_date: '2026-12-08T10:00',
      account_id: mainAcc.id,
      note: 'Catatan awal',
      items: [{ description: 'Kopi', category_id: foodCat.id, amount: 15000 }]
    })

    const updated = await store.updateTransaction(transaction.id, {
      type: 'expense',
      title: 'Kopi',
      transaction_date: '2026-12-08T10:00',
      account_id: mainAcc.id,
      note: null,
      items: [{ description: 'Kopi', category_id: foodCat.id, amount: 15000 }]
    })
    expect(updated.transaction.note).toBeNull()

    const { transaction: adjTx } = await store.reconcileAccountBalance({
      account_id: mainAcc.id,
      actual_balance: 0,
      reason: 'Kosongkan'
    })

    await expect(
      store.updateTransaction(adjTx.id, {
        type: 'adjustment',
        title: 'Ubah',
        transaction_date: '2026-12-08T10:00',
        account_id: mainAcc.id,
        total_amount: 1000
      })
    ).rejects.toThrow(LedgerValidationError)
    await expect(store.deleteTransaction(adjTx.id)).rejects.toThrow(LedgerValidationError)

    const debt = await store.createDebt({
      lender_name: 'Bank',
      account_id: mainAcc.id,
      principal_amount: 100000
    })
    const { expenseTxId } = await store.recordDebtPayment({
      debt_id: debt.id,
      account_id: mainAcc.id,
      principal_paid: 50000,
      interest_paid: 5000
    })
    await expect(store.deleteTransaction(expenseTxId)).rejects.toThrow(LedgerValidationError)
  })

  it('Batch 1 Audit: menolak duplikasi nama akun/kategori dan memvalidasi recurring', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const cashAcc = store.accounts.value.find((a) => a.name === 'Dompet Tunai')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    await expect(
      store.updateAccount(cashAcc.id, { name: 'rekening utama' })
    ).rejects.toThrow(LedgerValidationError)

    await expect(
      store.createCategory({ name: 'makan & minum', type: 'expense' })
    ).rejects.toThrow(LedgerValidationError)

    await expect(
      store.createRecurring({
        title: 'Gaji Salah Kategori',
        type: 'income',
        amount: 1000000,
        account_id: mainAcc.id,
        category_id: foodCat.id,
        next_due_date: '2026-12-10'
      })
    ).rejects.toThrow(LedgerValidationError)
  })

  it('Batch 2 Audit: CRUD lengkap kategori, merchant, budget, recurring, serta hapus utang/piutang secara atomik', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    // Update category & protect system category
    const customCat = await store.createCategory({ name: 'Jajan', type: 'expense' })
    const renamedCat = await store.updateCategory(customCat.id, { name: 'Jajan Sore' })
    expect(renamedCat.name).toBe('Jajan Sore')

    const uncat = store.categories.value.find((c) => c.system_key === 'uncategorized')
    await expect(store.updateCategory(uncat.id, { name: 'Ubah' })).rejects.toThrow(LedgerValidationError)

    // Update merchant
    const m = await store.createMerchant({ name: 'Warung A' })
    const m2 = await store.updateMerchant(m.id, { name: 'Warung Baru', is_active: false })
    expect(m2.name).toBe('Warung Baru')
    expect(m2.is_active).toBe(false)

    // Delete budget
    await store.upsertBudget({ category_id: foodCat.id, month_key: '2026-12', limit_amount: 500000 })
    expect(store.budgets.value).toHaveLength(1)
    await store.deleteBudget(store.budgets.value[0].id)
    expect(store.budgets.value).toHaveLength(0)

    // Update & delete recurring
    const rec = await store.createRecurring({
      title: 'Kos',
      type: 'expense',
      amount: 1000000,
      account_id: mainAcc.id,
      category_id: foodCat.id,
      next_due_date: '2026-12-10'
    })
    const updatedRec = await store.updateRecurring(rec.id, {
      title: 'Kos Baru',
      type: 'expense',
      amount: 1200000,
      account_id: mainAcc.id,
      category_id: foodCat.id,
      frequency: 'monthly',
      next_due_date: '2026-12-15'
    })
    expect(updatedRec.amount).toBe(1200000)
    await store.deleteRecurring(rec.id)
    expect(store.recurringTransactions.value).toHaveLength(0)

    // Delete receivable restores balance
    const recv = await store.createReceivable({
      person_name: 'Raka',
      account_id: mainAcc.id,
      principal_amount: 100000
    })
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(-100000)
    await store.deleteReceivable(recv.id)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(0)

    // Delete debt restores balance and soft-deletes interest expense
    const debt = await store.createDebt({
      lender_name: 'Bank X',
      account_id: mainAcc.id,
      principal_amount: 200000
    })
    await store.recordDebtPayment({
      debt_id: debt.id,
      account_id: mainAcc.id,
      principal_paid: 50000,
      interest_paid: 10000
    })
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(140000)
    await store.deleteDebt(debt.id)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(0)
    expect(store.currentMonthSummary.value.periodExpense).toBe(0)
  })

  it('todaySummary hanya menghitung pemasukan dan pengeluaran hari ini namun saldo tetap akumulatif', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const salaryCat = store.categories.value.find((c) => c.type === 'income' && c.name === 'Gaji')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    const today = getJakartaDateInput().slice(0, 10)
    const monthPrefix = today.slice(0, 7)
    const dayNum = Number(today.slice(8, 10))
    const otherDate = `${monthPrefix}-${dayNum === 1 ? '02' : '01'}`

    await store.createTransaction({
      type: 'income',
      title: 'Gaji Kemarin',
      transaction_date: `${otherDate}T09:00`,
      account_id: mainAcc.id,
      items: [{ description: 'Gaji', category_id: salaryCat.id, amount: 500000 }]
    })

    await store.createTransaction({
      type: 'expense',
      title: 'Belanja Kemarin',
      transaction_date: `${otherDate}T13:00`,
      account_id: mainAcc.id,
      items: [{ description: 'Belanja', category_id: foodCat.id, amount: 120000 }]
    })

    await store.createTransaction({
      type: 'income',
      title: 'Bonus Hari Ini',
      transaction_date: `${today}T10:00`,
      account_id: mainAcc.id,
      items: [{ description: 'Bonus', category_id: salaryCat.id, amount: 150000 }]
    })

    await store.createTransaction({
      type: 'expense',
      title: 'Kopi Hari Ini',
      transaction_date: `${today}T14:00`,
      account_id: mainAcc.id,
      items: [{ description: 'Kopi', category_id: foodCat.id, amount: 35000 }]
    })

    expect(store.todaySummary.value.periodIncome).toBe(150000)
    expect(store.todaySummary.value.periodExpense).toBe(35000)
    expect(store.todaySummary.value.availableBalance).toBe(495000)
    expect(store.todaySummary.value.totalTrackedAssets).toBe(495000)
    expect(store.todaySummary.value.netWorth).toBe(495000)
  })

  it('Recurring Harian: memajukan next_due_date 1 hari (lintas bulan/tahun) dan menolak frekuensi tidak valid', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const salaryCat = store.categories.value.find((c) => c.type === 'income' && c.name === 'Gaji')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    await store.createTransaction({
      type: 'income',
      title: 'Saldo Awal Harian',
      transaction_date: '2026-12-30T08:00',
      account_id: mainAcc.id,
      items: [{ description: 'Saldo', category_id: salaryCat.id, amount: 100000 }]
    })

    const dailyRec = await store.createRecurring({
      title: 'Kopi Pagi',
      type: 'expense',
      amount: 20000,
      account_id: mainAcc.id,
      category_id: foodCat.id,
      frequency: 'daily',
      next_due_date: '2026-12-31'
    })

    await store.confirmRecurringTransaction(dailyRec.id)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(80000)
    const updatedRec = store.recurringTransactions.value.find((r) => r.id === dailyRec.id)
    expect(updatedRec.next_due_date).toBe('2027-01-01')

    await expect(
      store.createRecurring({
        title: 'Tidak Valid',
        type: 'expense',
        amount: 10000,
        account_id: mainAcc.id,
        category_id: foodCat.id,
        frequency: 'hourly',
        next_due_date: '2026-12-31'
      })
    ).rejects.toThrow(LedgerValidationError)
  })

  it('Recurring Saldo Tidak Cukup: memblokir expense & transfer tanpa memajukan jadwal, sementara income tetap diizinkan', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const cashAcc = store.accounts.value.find((a) => a.name === 'Dompet Tunai')
    const salaryCat = store.categories.value.find((c) => c.type === 'income' && c.name === 'Gaji')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    await store.createTransaction({
      type: 'income',
      title: 'Uang Awal',
      transaction_date: '2026-12-09T07:00',
      account_id: mainAcc.id,
      items: [{ description: 'Awal', category_id: salaryCat.id, amount: 10000 }]
    })

    const expRec = await store.createRecurring({
      title: 'Langganan Musik',
      type: 'expense',
      amount: 50000,
      account_id: mainAcc.id,
      category_id: foodCat.id,
      frequency: 'monthly',
      next_due_date: '2026-12-09'
    })

    await expect(store.confirmRecurringTransaction(expRec.id)).rejects.toThrow(/Saldo.*tidak cukup/)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(10000)
    expect(store.transactions.value).toHaveLength(1)
    expect(store.recurringTransactions.value.find((r) => r.id === expRec.id).next_due_date).toBe(
      '2026-12-09'
    )

    const tfRec = await store.createRecurring({
      title: 'Topup Tunai',
      type: 'transfer',
      amount: 25000,
      from_account_id: mainAcc.id,
      to_account_id: cashAcc.id,
      frequency: 'weekly',
      next_due_date: '2026-12-09'
    })

    await expect(store.confirmRecurringTransaction(tfRec.id)).rejects.toThrow(/Saldo.*tidak cukup/)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(10000)
    expect(store.accountBalances.value.get(cashAcc.id)).toBe(0)
    expect(store.transactions.value).toHaveLength(1)
    expect(store.recurringTransactions.value.find((r) => r.id === tfRec.id).next_due_date).toBe(
      '2026-12-09'
    )

    const incRec = await store.createRecurring({
      title: 'Uang Saku',
      type: 'income',
      amount: 30000,
      account_id: cashAcc.id,
      category_id: salaryCat.id,
      frequency: 'daily',
      next_due_date: '2026-12-09'
    })

    await store.confirmRecurringTransaction(incRec.id)
    expect(store.accountBalances.value.get(cashAcc.id)).toBe(30000)
    expect(store.recurringTransactions.value.find((r) => r.id === incRec.id).next_due_date).toBe(
      '2026-12-10'
    )
  })

  it('P1: advanceDueDate menjaga tanggal akhir bulan & tahun kabisat tanpa melompati bulan', async () => {
    expect(store.advanceDueDate('2026-01-31', 'monthly', 31)).toBe('2026-02-28')
    expect(store.advanceDueDate('2026-02-28', 'monthly', 31)).toBe('2026-03-31')
    expect(store.advanceDueDate('2026-03-31', 'monthly', 31)).toBe('2026-04-30')
    expect(store.advanceDueDate('2028-02-29', 'yearly', 29)).toBe('2029-02-28')
    expect(store.advanceDueDate('2031-02-28', 'yearly', 29)).toBe('2032-02-29')
    expect(() => store.advanceDueDate('2026-02-30', 'monthly')).toThrow(LedgerValidationError)
    expect(() => store.advanceDueDate('2026-01-10', 'quarterly')).toThrow(LedgerValidationError)
  })

  it('P1: operasi konkuren (double-submit) recurring, piutang, utang, dan reconcile tetap atomik tanpa duplikasi', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const salaryCat = store.categories.value.find((c) => c.type === 'income' && c.name === 'Gaji')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    await store.createTransaction({
      type: 'income',
      title: 'Modal',
      transaction_date: '2026-12-01T08:00',
      account_id: mainAcc.id,
      items: [{ description: 'Modal', category_id: salaryCat.id, amount: 100000 }]
    })

    // Recurring double-submit + expectedDueDate
    const rec = await store.createRecurring({
      title: 'Tagihan',
      type: 'expense',
      amount: 60000,
      account_id: mainAcc.id,
      category_id: foodCat.id,
      frequency: 'monthly',
      next_due_date: '2026-01-31'
    })
    const recResults = await Promise.allSettled([
      store.confirmRecurringTransaction(rec.id, null, { expectedDueDate: '2026-01-31' }),
      store.confirmRecurringTransaction(rec.id, null, { expectedDueDate: '2026-01-31' })
    ])
    expect(recResults.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(recResults.filter((r) => r.status === 'rejected')).toHaveLength(1)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(40000)
    expect(store.recurringTransactions.value.find((r) => r.id === rec.id).next_due_date).toBe(
      '2026-02-28'
    )

    // Paused recurring rejected
    await store.toggleRecurring(rec.id, false)
    await expect(store.confirmRecurringTransaction(rec.id)).rejects.toThrow(/dijeda/i)

    // Receivable double-submit overpayment guard
    const recv = await store.createReceivable({
      person_name: 'Sinta',
      account_id: mainAcc.id,
      principal_amount: 40000
    })
    const recvResults = await Promise.allSettled([
      store.recordReceivablePayment({ receivable_id: recv.id, account_id: mainAcc.id, amount: 40000 }),
      store.recordReceivablePayment({ receivable_id: recv.id, account_id: mainAcc.id, amount: 40000 })
    ])
    expect(recvResults.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(recvResults.filter((r) => r.status === 'rejected')).toHaveLength(1)
    expect(store.receivablePayments.value).toHaveLength(1)
    expect(store.receivables.value.find((r) => r.id === recv.id).paid_amount).toBe(40000)

    // Debt double-submit overpayment guard
    const debt = await store.createDebt({
      lender_name: 'Teman',
      account_id: mainAcc.id,
      principal_amount: 50000
    })
    const debtResults = await Promise.allSettled([
      store.recordDebtPayment({ debt_id: debt.id, account_id: mainAcc.id, principal_paid: 50000 }),
      store.recordDebtPayment({ debt_id: debt.id, account_id: mainAcc.id, principal_paid: 50000 })
    ])
    expect(debtResults.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(debtResults.filter((r) => r.status === 'rejected')).toHaveLength(1)
    expect(store.debtPayments.value).toHaveLength(1)
    expect(store.debts.value.find((d) => d.id === debt.id).paid_principal).toBe(50000)

    // Reconcile double-submit guard
    const reconcileResults = await Promise.allSettled([
      store.reconcileAccountBalance({ account_id: mainAcc.id, actual_balance: 90000, reason: 'Cek' }),
      store.reconcileAccountBalance({ account_id: mainAcc.id, actual_balance: 90000, reason: 'Cek' })
    ])
    expect(reconcileResults.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(reconcileResults.filter((r) => r.status === 'rejected')).toHaveLength(1)
    expect(store.reconciliations.value).toHaveLength(1)
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(90000)
  })

  it('P2: hanya Belum Dikategorikan yang terkunci sistem, kategori bawaan lain bisa diedit/dihapus, subkategori maks 1 tingkat, bunga utang fallback aman, dan reconcile negatif', async () => {
    const mainAcc = store.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )
    const finCat = store.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Biaya Keuangan'
    )
    const uncatExp = store.categories.value.find(
      (c) => c.type === 'expense' && c.system_key === 'uncategorized'
    )

    // Hanya Belum Dikategorikan yang terlindungi sistem
    await expect(store.updateCategory(uncatExp.id, { name: 'Lain' })).rejects.toThrow(/sistem/i)
    await expect(store.updateCategory(uncatExp.id, { is_active: false })).rejects.toThrow(/sistem/i)
    await expect(store.deleteOrArchiveCategory(uncatExp.id)).rejects.toThrow(/Belum Dikategorikan/i)

    // Kategori bawaan lain (termasuk Biaya Keuangan) kini bebas diedit & dihapus bila kosong
    await store.updateCategory(finCat.id, { name: 'Admin Bank' })
    const delFinRes = await store.deleteOrArchiveCategory(finCat.id)
    expect(delFinRes.action).toBe('deleted')

    // Bunga utang tetap bisa dicatat meski Biaya Keuangan sudah dihapus (fallback ke kategori aktif)
    const interestDebt = await store.createDebt({
      lender_name: 'Koperasi',
      principal_amount: 100000,
      account_id: null
    })
    await store.recordDebtPayment({
      debt_id: interestDebt.id,
      principal_paid: 50000,
      interest_paid: 5000,
      account_id: mainAcc.id
    })

    // Cegah nesting 3 level & hapus induk dengan anak aktif
    const parent = await store.createCategory({ name: 'Hobi', type: 'expense' })
    const child = await store.createCategory({ name: 'Buku', type: 'expense', parent_id: parent.id })
    await expect(
      store.updateCategory(parent.id, { parent_id: foodCat.id })
    ).rejects.toThrow(/maksimal 1 tingkat/i)
    await expect(store.deleteOrArchiveCategory(parent.id)).rejects.toThrow(/subkategori aktif/i)
    await store.deleteOrArchiveCategory(child.id)

    // Kategori hanya dipakai oleh transaksi yang sudah dihapus dapat dihapus bersih
    const tempCat = await store.createCategory({ name: 'Sementara', type: 'expense' })
    const { transaction: tempTx } = await store.createTransaction({
      type: 'expense',
      title: 'Tes Hapus',
      transaction_date: '2026-12-21T10:00',
      account_id: mainAcc.id,
      items: [{ description: 'Item', category_id: tempCat.id, amount: 5000 }]
    })
    await store.deleteTransaction(tempTx.id)
    const delRes = await store.deleteOrArchiveCategory(tempCat.id)
    expect(delRes.action).toBe('deleted')

    // Kategori yang dipakai budget wajib diarsipkan (bukan dihapus)
    const budgetCat = await store.createCategory({ name: 'Ngopi', type: 'expense' })
    await store.upsertBudget({ category_id: budgetCat.id, month_key: '2026-12', limit_amount: 100000 })
    const archRes = await store.deleteOrArchiveCategory(budgetCat.id)
    expect(archRes.action).toBe('archived')

    // createTransaction menolak adjustment manual
    await expect(
      store.createTransaction({
        type: 'adjustment',
        title: 'Hack',
        transaction_date: '2026-12-21T10:00',
        account_id: mainAcc.id,
        total_amount: 10000
      })
    ).rejects.toThrow(/Reconcile/i)

    // Reconcile mendukung saldo aktual negatif (overdraft)
    await store.reconcileAccountBalance({
      account_id: mainAcc.id,
      actual_balance: -25000,
      reason: 'Overdraft'
    })
    expect(store.accountBalances.value.get(mainAcc.id)).toBe(-25000)

    // Bunga saja pada utang open menjaga status tetap open & utang settled menolak pembayaran
    const debt = await store.createDebt({
      lender_name: 'Bank Y',
      account_id: mainAcc.id,
      principal_amount: 100000
    })
    await store.recordDebtPayment({
      debt_id: debt.id,
      account_id: mainAcc.id,
      principal_paid: 0,
      interest_paid: 5000
    })
    expect(store.debts.value.find((d) => d.id === debt.id).status).toBe('open')

    await store.recordDebtPayment({
      debt_id: debt.id,
      account_id: mainAcc.id,
      principal_paid: 100000,
      interest_paid: 0
    })
    expect(store.debts.value.find((d) => d.id === debt.id).status).toBe('settled')
    await expect(
      store.recordDebtPayment({
        debt_id: debt.id,
        account_id: mainAcc.id,
        principal_paid: 0,
        interest_paid: 1000
      })
    ).rejects.toThrow(/lunas/i)

    // Transaksi baru menolak akun terarsip
    await store.updateAccount(mainAcc.id, { is_active: false })
    await expect(
      store.createTransaction({
        type: 'expense',
        title: 'Gagal Arsip',
        transaction_date: '2026-12-21T11:00',
        account_id: mainAcc.id,
        items: [{ description: 'Tes', category_id: foodCat.id, amount: 10000 }]
      })
    ).rejects.toThrow(/diarsipkan/i)
  })

  it('P3: no-op delete/toggle tidak memicu onMutated dan createMerchant menolak duplikat arsip dengan pesan jelas', async () => {
    const beforeMut = mutCount
    expect(await store.deleteBudget('tidak-ada')).toBe(false)
    expect(await store.deleteRecurring('tidak-ada')).toBe(false)
    expect(await store.toggleRecurring('tidak-ada', false)).toBe(false)
    expect(mutCount).toBe(beforeMut)

    const m = await store.createMerchant({ name: 'Toko Lama' })
    await store.updateMerchant(m.id, { is_active: false })
    await expect(store.createMerchant({ name: 'toko lama' })).rejects.toThrow(/arsip/i)
  })
})
