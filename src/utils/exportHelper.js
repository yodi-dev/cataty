import { getJakartaNowISO } from './format.js'

export const BACKUP_TABLES = [
  'accounts',
  'categories',
  'merchants',
  'transactions',
  'transaction_items',
  'reconciliations',
  'receivables',
  'receivable_payments',
  'debts',
  'debt_payments',
  'budgets',
  'recurring_transactions'
]

export async function exportDatabaseSnapshot(database) {
  const data = {}
  for (const tableName of BACKUP_TABLES) {
    data[tableName] = await database[tableName].toArray()
  }

  return {
    app: 'cataty',
    schemaVersion: 1,
    exportedAt: getJakartaNowISO(),
    data
  }
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const VALID_ACCOUNT_TYPES = new Set(['cash', 'bank', 'e_wallet', 'savings', 'investment', 'other'])
const VALID_CATEGORY_TYPES = new Set(['income', 'expense'])
const VALID_TX_TYPES = new Set(['income', 'expense', 'transfer', 'adjustment'])
const VALID_RECURRING_TYPES = new Set(['income', 'expense', 'transfer'])
const VALID_FREQUENCIES = new Set(['daily', 'weekly', 'monthly', 'yearly'])

const isPlainObject = (val) => typeof val === 'object' && val !== null && !Array.isArray(val)

const isNonEmptyString = (val) => typeof val === 'string' && val.trim().length > 0

const isSafeNonNegInt = (val) => Number.isSafeInteger(val) && val >= 0

const isSafePosInt = (val) => Number.isSafeInteger(val) && val > 0

const assertNoForbiddenKeys = (value, path = 'root', seen = new Set()) => {
  if (typeof value !== 'object' || value === null || seen.has(value)) return
  seen.add(value)
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoForbiddenKeys(value[i], `${path}[${i}]`, seen)
    }
    return
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`File cadangan tidak valid: mengandung properti terlarang (${key}).`)
    }
    assertNoForbiddenKeys(value[key], `${path}.${key}`, seen)
  }
}

const buildUniqueIdMap = (rows, tableName) => {
  const map = new Map()
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i]
    if (!isPlainObject(row) || !isNonEmptyString(row.id)) {
      throw new Error(`File cadangan rusak: baris ${i + 1} pada tabel ${tableName} tidak memiliki ID valid.`)
    }
    if (map.has(row.id)) {
      throw new Error(`File cadangan rusak: duplikat ID "${row.id}" pada tabel ${tableName}.`)
    }
    map.set(row.id, row)
  }
  return map
}

export function validateBackupSnapshot(snapshot) {
  if (!isPlainObject(snapshot)) {
    throw new Error('Format file cadangan tidak valid.')
  }
  if (snapshot.app !== 'cataty') {
    throw new Error('File ini bukan file cadangan Cataty.')
  }
  if (snapshot.schemaVersion !== 1) {
    throw new Error(`Versi skema cadangan tidak didukung: ${snapshot.schemaVersion}`)
  }
  if (!isPlainObject(snapshot.data)) {
    throw new Error('Data tabel pada file cadangan tidak ditemukan.')
  }
  if (!Array.isArray(snapshot.data.accounts) || !Array.isArray(snapshot.data.categories)) {
    throw new Error('File cadangan rusak: tabel accounts atau categories hilang.')
  }
  for (const tableName of BACKUP_TABLES) {
    if (snapshot.data[tableName] !== undefined && !Array.isArray(snapshot.data[tableName])) {
      throw new Error(`File cadangan rusak: tabel ${tableName} tidak valid.`)
    }
  }
  for (const tableName of BACKUP_TABLES) {
    if (!Object.prototype.hasOwnProperty.call(snapshot.data, tableName)) {
      throw new Error(`File cadangan tidak lengkap: tabel ${tableName} hilang.`)
    }
  }

  assertNoForbiddenKeys(snapshot)

  const { data } = snapshot
  const accountsMap = buildUniqueIdMap(data.accounts, 'accounts')
  const categoriesMap = buildUniqueIdMap(data.categories, 'categories')
  const merchantsMap = buildUniqueIdMap(data.merchants, 'merchants')
  const txsMap = buildUniqueIdMap(data.transactions, 'transactions')
  const itemsMap = buildUniqueIdMap(data.transaction_items, 'transaction_items')
  buildUniqueIdMap(data.reconciliations, 'reconciliations')
  const receivablesMap = buildUniqueIdMap(data.receivables, 'receivables')
  buildUniqueIdMap(data.receivable_payments, 'receivable_payments')
  const debtsMap = buildUniqueIdMap(data.debts, 'debts')
  buildUniqueIdMap(data.debt_payments, 'debt_payments')
  buildUniqueIdMap(data.budgets, 'budgets')
  buildUniqueIdMap(data.recurring_transactions, 'recurring_transactions')

  for (const acc of data.accounts) {
    if (!isNonEmptyString(acc.name) || !VALID_ACCOUNT_TYPES.has(acc.type)) {
      throw new Error(`File cadangan rusak: data akun "${acc.id}" tidak valid.`)
    }
    if (!isSafeNonNegInt(acc.opening_balance)) {
      throw new Error(`File cadangan rusak: saldo awal akun "${acc.name}" tidak valid.`)
    }
  }

  for (const cat of data.categories) {
    if (!isNonEmptyString(cat.name) || !VALID_CATEGORY_TYPES.has(cat.type)) {
      throw new Error(`File cadangan rusak: data kategori "${cat.id}" tidak valid.`)
    }
    if (cat.parent_id !== null && cat.parent_id !== undefined) {
      if (cat.parent_id === cat.id || !categoriesMap.has(cat.parent_id)) {
        throw new Error(`File cadangan rusak: parent_id kategori "${cat.name}" tidak valid.`)
      }
    }
  }

  for (const merc of data.merchants) {
    if (!isNonEmptyString(merc.name)) {
      throw new Error(`File cadangan rusak: data merchant "${merc.id}" tidak valid.`)
    }
  }

  for (const tx of data.transactions) {
    if (!VALID_TX_TYPES.has(tx.type) || !isNonEmptyString(tx.title) || !isNonEmptyString(tx.transaction_date)) {
      throw new Error(`File cadangan rusak: data transaksi "${tx.id}" tidak valid.`)
    }
    if (tx.merchant_id !== null && tx.merchant_id !== undefined && !merchantsMap.has(tx.merchant_id)) {
      throw new Error(`File cadangan rusak: merchant_id transaksi "${tx.title}" tidak ditemukan.`)
    }
    if (tx.type === 'transfer') {
      if (
        !accountsMap.has(tx.from_account_id) ||
        !accountsMap.has(tx.to_account_id) ||
        tx.from_account_id === tx.to_account_id ||
        !isSafePosInt(tx.total_amount)
      ) {
        throw new Error(`File cadangan rusak: data transfer "${tx.title}" tidak valid.`)
      }
    } else if (tx.type === 'adjustment') {
      if (!accountsMap.has(tx.account_id) || !Number.isSafeInteger(tx.total_amount) || tx.total_amount === 0) {
        throw new Error(`File cadangan rusak: data penyesuaian "${tx.title}" tidak valid.`)
      }
    } else if (!accountsMap.has(tx.account_id) || !isSafePosInt(tx.total_amount)) {
      throw new Error(`File cadangan rusak: nominal atau akun transaksi "${tx.title}" tidak valid.`)
    }
  }

  const itemTotalsByTx = new Map()
  for (const item of itemsMap.values()) {
    const parentTx = txsMap.get(item.transaction_id)
    const cat = categoriesMap.get(item.category_id)
    if (!parentTx || !cat || !isNonEmptyString(item.description) || !isSafePosInt(item.amount)) {
      throw new Error(`File cadangan rusak: item transaksi "${item.id}" tidak valid.`)
    }
    if ((parentTx.type === 'income' || parentTx.type === 'expense') && cat.type !== parentTx.type) {
      throw new Error(`File cadangan rusak: tipe kategori item "${item.description}" tidak sesuai transaksi.`)
    }
    itemTotalsByTx.set(parentTx.id, (itemTotalsByTx.get(parentTx.id) || 0) + item.amount)
  }

  for (const tx of data.transactions) {
    if (tx.type === 'income' || tx.type === 'expense') {
      const sumItems = itemTotalsByTx.get(tx.id) || 0
      if (sumItems !== tx.total_amount) {
        throw new Error(
          `File cadangan rusak: total item transaksi "${tx.title}" (${sumItems}) tidak cocok (${tx.total_amount}).`
        )
      }
    }
  }

  for (const rec of data.reconciliations) {
    if (
      !accountsMap.has(rec.account_id) ||
      !txsMap.has(rec.transaction_id) ||
      !Number.isSafeInteger(rec.system_balance) ||
      !Number.isSafeInteger(rec.actual_balance) ||
      !Number.isSafeInteger(rec.delta_amount) ||
      rec.actual_balance - rec.system_balance !== rec.delta_amount
    ) {
      throw new Error(`File cadangan rusak: data rekonsiliasi "${rec.id}" tidak valid.`)
    }
  }

  for (const r of data.receivables) {
    const paid = r.paid_amount ?? 0
    if (
      !isNonEmptyString(r.person_name) ||
      !accountsMap.has(r.account_id) ||
      !isSafePosInt(r.principal_amount) ||
      !isSafeNonNegInt(paid) ||
      paid > r.principal_amount
    ) {
      throw new Error(`File cadangan rusak: data piutang "${r.id}" tidak valid.`)
    }
  }

  for (const p of data.receivable_payments) {
    if (!receivablesMap.has(p.receivable_id) || !accountsMap.has(p.account_id) || !isSafePosInt(p.amount)) {
      throw new Error(`File cadangan rusak: pembayaran piutang "${p.id}" tidak valid.`)
    }
  }

  for (const d of data.debts) {
    const paid = d.paid_principal ?? 0
    if (
      !isNonEmptyString(d.lender_name) ||
      (d.account_id !== null && d.account_id !== undefined && !accountsMap.has(d.account_id)) ||
      !isSafePosInt(d.principal_amount) ||
      !isSafeNonNegInt(paid) ||
      paid > d.principal_amount
    ) {
      throw new Error(`File cadangan rusak: data utang "${d.id}" tidak valid.`)
    }
  }

  for (const p of data.debt_payments) {
    if (
      !debtsMap.has(p.debt_id) ||
      !accountsMap.has(p.account_id) ||
      !isSafeNonNegInt(p.principal_paid) ||
      !isSafeNonNegInt(p.interest_paid ?? 0) ||
      (p.expense_transaction_id !== null &&
        p.expense_transaction_id !== undefined &&
        !txsMap.has(p.expense_transaction_id))
    ) {
      throw new Error(`File cadangan rusak: pembayaran utang "${p.id}" tidak valid.`)
    }
  }

  for (const b of data.budgets) {
    const cat = categoriesMap.get(b.category_id)
    if (!cat || cat.type !== 'expense' || !isNonEmptyString(b.month_key) || !isSafePosInt(b.limit_amount)) {
      throw new Error(`File cadangan rusak: data anggaran "${b.id}" tidak valid.`)
    }
  }

  for (const rec of data.recurring_transactions) {
    if (
      !isNonEmptyString(rec.title) ||
      !VALID_RECURRING_TYPES.has(rec.type) ||
      !isSafePosInt(rec.amount) ||
      !VALID_FREQUENCIES.has(rec.frequency) ||
      !isNonEmptyString(rec.next_due_date)
    ) {
      throw new Error(`File cadangan rusak: jadwal berulang "${rec.id}" tidak valid.`)
    }
    if (rec.type === 'transfer') {
      if (
        !accountsMap.has(rec.from_account_id) ||
        !accountsMap.has(rec.to_account_id) ||
        rec.from_account_id === rec.to_account_id
      ) {
        throw new Error(`File cadangan rusak: akun transfer jadwal berulang "${rec.title}" tidak valid.`)
      }
    } else {
      const cat = categoriesMap.get(rec.category_id)
      if (!accountsMap.has(rec.account_id) || !cat || cat.type !== rec.type) {
        throw new Error(`File cadangan rusak: akun atau kategori jadwal berulang "${rec.title}" tidak valid.`)
      }
    }
  }

  return true
}

export async function restoreDatabaseSnapshot(database, snapshot) {
  validateBackupSnapshot(snapshot)

  const tableObjects = BACKUP_TABLES.map((name) => database[name])
  await database.transaction('rw', tableObjects, async () => {
    for (const tableName of BACKUP_TABLES) {
      await database[tableName].clear()
      const rows = snapshot.data[tableName]
      if (rows.length > 0) {
        await database[tableName].bulkAdd(rows)
      }
    }
  })
}

const escapeCsvCell = (val) => {
  if (typeof val === 'number') {
    return String(val)
  }
  let str = String(val ?? '')
  if (/^[\t\r]|^[\s\u00A0]*[=+\-@]/.test(str)) {
    str = `'${str}`
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function generateTransactionsCsv({
  transactions = [],
  transactionItems = [],
  accounts = [],
  categories = [],
  merchants = []
}) {
  const accountsMap = new Map(accounts.map((a) => [a.id, a.name]))
  const categoriesMap = new Map(categories.map((c) => [c.id, c.name]))
  const merchantsMap = new Map(merchants.map((m) => [m.id, m.name]))

  const itemsByTx = new Map()
  for (const item of transactionItems) {
    if (!itemsByTx.has(item.transaction_id)) itemsByTx.set(item.transaction_id, [])
    itemsByTx.get(item.transaction_id).push(item)
  }

  const headers = [
    'ID',
    'Tanggal',
    'Tipe',
    'Judul',
    'Akun',
    'Dari Akun',
    'Ke Akun',
    'Merchant',
    'Kategori',
    'Rincian Item',
    'Nominal (IDR)',
    'Catatan'
  ]

  const rows = [headers.map(escapeCsvCell).join(',')]
  const activeTxs = transactions
    .filter((t) => !t.deleted_at)
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))

  for (const tx of activeTxs) {
    const items = itemsByTx.get(tx.id) || []
    if (items.length === 0) {
      rows.push(
        [
          tx.id,
          tx.transaction_date,
          tx.type,
          tx.title,
          accountsMap.get(tx.account_id) || '',
          accountsMap.get(tx.from_account_id) || '',
          accountsMap.get(tx.to_account_id) || '',
          merchantsMap.get(tx.merchant_id) || '',
          tx.type === 'transfer' ? 'Transfer' : tx.type === 'adjustment' ? 'Penyesuaian' : '',
          tx.title,
          tx.total_amount,
          tx.note || ''
        ]
          .map(escapeCsvCell)
          .join(',')
      )
    } else {
      for (const item of items) {
        rows.push(
          [
            tx.id,
            tx.transaction_date,
            tx.type,
            tx.title,
            accountsMap.get(tx.account_id) || '',
            '',
            '',
            merchantsMap.get(tx.merchant_id) || '',
            categoriesMap.get(item.category_id) || '',
            item.description,
            item.amount,
            tx.note || ''
          ]
            .map(escapeCsvCell)
            .join(',')
        )
      }
    }
  }

  return rows.join('\r\n')
}
