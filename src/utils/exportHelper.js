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

export function validateBackupSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') {
    throw new Error('Format file cadangan tidak valid.')
  }
  if (snapshot.app !== 'cataty') {
    throw new Error('File ini bukan file cadangan Cataty.')
  }
  if (snapshot.schemaVersion !== 1) {
    throw new Error(`Versi skema cadangan tidak didukung: ${snapshot.schemaVersion}`)
  }
  if (!snapshot.data || typeof snapshot.data !== 'object') {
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
  return true
}

export async function restoreDatabaseSnapshot(database, snapshot) {
  validateBackupSnapshot(snapshot)

  const tableObjects = BACKUP_TABLES.map((name) => database[name])
  await database.transaction('rw', tableObjects, async () => {
    for (const tableName of BACKUP_TABLES) {
      await database[tableName].clear()
      const rows = Array.isArray(snapshot.data[tableName]) ? snapshot.data[tableName] : []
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
  if (/^[=+\-@\t\r]/.test(str)) {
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
          tx.type === 'transfer' ? 'Transfer' : 'Penyesuaian',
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
