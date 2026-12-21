import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import Dexie from 'dexie'
import { createCatatyStore } from '../composables/useCatatyDB.js'
import {
  exportDatabaseSnapshot,
  restoreDatabaseSnapshot,
  generateTransactionsCsv
} from '../utils/exportHelper.js'

function createTestDb(name) {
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

describe('Export & Restore Snapshot Helper', () => {
  let dbA
  let dbB
  let storeA
  let storeB

  beforeEach(async () => {
    const suffix = `${Date.now()}-${Math.random()}`
    dbA = createTestDb(`cataty-exp-a-${suffix}`)
    dbB = createTestDb(`cataty-exp-b-${suffix}`)
    storeA = createCatatyStore(dbA)
    storeB = createCatatyStore(dbB)
    await storeA.init()
    await storeB.init()
  })

  it('mengekspor dan memulihkan seluruh snapshot JSON antar database tanpa kehilangan data', async () => {
    const mainAcc = storeA.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = storeA.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    await storeA.createTransaction({
      type: 'expense',
      title: 'Bakso Pak Kumis',
      transaction_date: '2026-12-08T12:00',
      account_id: mainAcc.id,
      items: [{ description: 'Bakso', category_id: foodCat.id, amount: 22000 }]
    })

    const snapshot = await exportDatabaseSnapshot(dbA)
    expect(snapshot.app).toBe('cataty')
    expect(snapshot.data.transactions).toHaveLength(1)

    await restoreDatabaseSnapshot(dbB, snapshot)
    await storeB.reloadAll()

    expect(storeB.transactions.value).toHaveLength(1)
    expect(storeB.transactions.value[0].title).toBe('Bakso Pak Kumis')
    expect(storeB.accountBalances.value.get(mainAcc.id)).toBe(-22000)
  })

  it('menolak file JSON yang bukan cadangan Cataty', async () => {
    await expect(
      restoreDatabaseSnapshot(dbB, { app: 'lainnya', data: {} })
    ).rejects.toThrow('bukan file cadangan Cataty')
  })

  it('menghasilkan CSV transaksi dengan header jelas dan baris item', async () => {
    const mainAcc = storeA.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = storeA.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    await storeA.createTransaction({
      type: 'expense',
      title: 'Makan Malam',
      transaction_date: '2026-12-08T19:00',
      account_id: mainAcc.id,
      items: [{ description: 'Nasi Goreng', category_id: foodCat.id, amount: 25000 }]
    })

    const csv = generateTransactionsCsv({
      transactions: storeA.transactions.value,
      transactionItems: storeA.transactionItems.value,
      accounts: storeA.accounts.value,
      categories: storeA.categories.value,
      merchants: storeA.merchants.value
    })

    expect(csv).toContain('ID,Tanggal,Tipe,Judul,Akun')
    expect(csv).toContain('Makan Malam')
    expect(csv).toContain('Makan & Minum')
    expect(csv).toContain('25000')
  })

  it('menetralkan formula injection CSV sambil menjaga angka negatif tetap numerik dan menolak schemaVersion salah', async () => {
    const mainAcc = storeA.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = storeA.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )

    const csv = generateTransactionsCsv({
      transactions: [
        {
          id: 'tx-sec',
          type: 'expense',
          title: '=HYPERLINK("http://evil.example","Klik")',
          transaction_date: '2026-12-08T19:00',
          account_id: mainAcc.id,
          total_amount: 10000,
          note: '+cmd|calc',
          deleted_at: null
        },
        {
          id: 'tx-adj',
          type: 'adjustment',
          title: 'Penyesuaian',
          transaction_date: '2026-12-08T19:05',
          account_id: mainAcc.id,
          total_amount: -5000,
          deleted_at: null
        }
      ],
      transactionItems: [
        {
          id: 'i-sec',
          transaction_id: 'tx-sec',
          description: '@SUM(A1)',
          category_id: foodCat.id,
          amount: 10000
        }
      ],
      accounts: storeA.accounts.value,
      categories: storeA.categories.value,
      merchants: []
    })

    expect(csv).toContain("'=HYPERLINK(")
    expect(csv).toContain("'+cmd|calc")
    expect(csv).toContain("'@SUM(A1)")
    expect(csv).toContain(',-5000,')

    await expect(
      restoreDatabaseSnapshot(dbB, {
        app: 'cataty',
        schemaVersion: 99,
        data: { accounts: [], categories: [] }
      })
    ).rejects.toThrow('Versi skema cadangan tidak didukung')

    await expect(
      restoreDatabaseSnapshot(dbB, {
        app: 'cataty',
        schemaVersion: 1,
        data: { accounts: [], categories: [], transactions: 'bukan-array' }
      })
    ).rejects.toThrow('tabel transactions tidak valid')
  })

  it('P1: menolak snapshot tidak lengkap, FK putus, total item tidak cocok, angka rusak, dan key terlarang', async () => {
    const valid = await exportDatabaseSnapshot(dbA)

    // Hilang tabel transactions
    const missingTable = structuredClone(valid)
    delete missingTable.data.transactions
    await expect(restoreDatabaseSnapshot(dbB, missingTable)).rejects.toThrow(
      'tabel transactions hilang'
    )

    // Foreign key & mismatch total item
    const mainAcc = valid.data.accounts[0]
    const foodCat = valid.data.categories.find((c) => c.type === 'expense')
    const badTotal = structuredClone(valid)
    badTotal.data.transactions.push({
      id: 'tx-bad',
      type: 'expense',
      title: 'Mismatch',
      transaction_date: '2026-12-21T10:00',
      total_amount: 50000,
      account_id: mainAcc.id,
      deleted_at: null
    })
    badTotal.data.transaction_items.push({
      id: 'item-bad',
      transaction_id: 'tx-bad',
      description: 'Kurang',
      category_id: foodCat.id,
      amount: 30000
    })
    await expect(restoreDatabaseSnapshot(dbB, badTotal)).rejects.toThrow(/tidak cocok/i)

    // Duplicate ID
    const dupId = structuredClone(valid)
    dupId.data.accounts.push({ ...dupId.data.accounts[0] })
    await expect(restoreDatabaseSnapshot(dbB, dupId)).rejects.toThrow(/duplikat ID/i)

    // Bad opening_balance (negative / float)
    const badBalance = structuredClone(valid)
    badBalance.data.accounts[0].opening_balance = 100.5
    await expect(restoreDatabaseSnapshot(dbB, badBalance)).rejects.toThrow(/saldo awal/i)

    // Forbidden __proto__ key via JSON.parse
    const polluted = JSON.parse(JSON.stringify(valid))
    Object.defineProperty(polluted.data.accounts[0], '__proto__', {
      value: { polluted: true },
      enumerable: true,
      configurable: true
    })
    await expect(restoreDatabaseSnapshot(dbB, polluted)).rejects.toThrow(/properti terlarang/i)
  })

  it('P2: menetralkan CSV formula injection dengan spasi atau newline di depan formula', () => {
    const mainAcc = storeA.accounts.value.find((a) => a.name === 'Rekening Utama')
    const foodCat = storeA.categories.value.find(
      (c) => c.type === 'expense' && c.name === 'Makan & Minum'
    )
    const csv = generateTransactionsCsv({
      transactions: [
        {
          id: 'tx-ws',
          type: 'expense',
          title: '  =SUM(1,2)',
          transaction_date: '2026-12-21T10:00',
          account_id: mainAcc.id,
          total_amount: 10000,
          note: '\n+cmd|calc',
          deleted_at: null
        }
      ],
      transactionItems: [
        {
          id: 'i-ws',
          transaction_id: 'tx-ws',
          description: '\t@HYPERLINK("x")',
          category_id: foodCat.id,
          amount: 10000
        }
      ],
      accounts: storeA.accounts.value,
      categories: storeA.categories.value,
      merchants: []
    })

    expect(csv).toContain("'  =SUM(1,2)")
    expect(csv).toContain("'\n+cmd|calc")
    expect(csv).toContain("'\t@HYPERLINK")
  })

  it('P3: CSV transaksi tanpa item tidak salah berlabel Penyesuaian untuk expense/income', () => {
    const mainAcc = storeA.accounts.value.find((a) => a.name === 'Rekening Utama')
    const csv = generateTransactionsCsv({
      transactions: [
        {
          id: 'tx-empty-exp',
          type: 'expense',
          title: 'Tanpa Item',
          transaction_date: '2026-12-21T10:00',
          account_id: mainAcc.id,
          total_amount: 5000,
          deleted_at: null
        }
      ],
      transactionItems: [],
      accounts: storeA.accounts.value,
      categories: storeA.categories.value,
      merchants: []
    })

    expect(csv).not.toContain(',Penyesuaian,')
    expect(csv).toContain('Tanpa Item')
  })
})
