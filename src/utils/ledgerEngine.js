import { normalizeTitle, getJakartaDateInput } from './format.js'

export class LedgerValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'LedgerValidationError'
  }
}

export function assertPositiveInteger(value, fieldName = 'nominal') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new LedgerValidationError(`${fieldName} harus berupa bilangan bulat lebih dari 0.`)
  }
  return value
}

export function assertNonNegativeInteger(value, fieldName = 'nominal') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new LedgerValidationError(`${fieldName} harus berupa bilangan bulat minimal 0.`)
  }
  return value
}

export function validateTransactionPayload(payload, { accountsById, categoriesById }) {
  if (!payload || typeof payload !== 'object') {
    throw new LedgerValidationError('Data transaksi tidak valid.')
  }

  const { type, title, transaction_date: txDate } = payload
  if (!['income', 'expense', 'transfer', 'adjustment'].includes(type)) {
    throw new LedgerValidationError(`Tipe transaksi tidak dikenal: ${type}`)
  }

  if (!String(title || '').trim()) {
    throw new LedgerValidationError('Judul transaksi wajib diisi.')
  }

  if (!txDate) {
    throw new LedgerValidationError('Tanggal transaksi wajib diisi.')
  }

  if (type === 'transfer') {
    if (!payload.from_account_id || !payload.to_account_id) {
      throw new LedgerValidationError('Akun asal dan akun tujuan wajib dipilih.')
    }
    if (payload.from_account_id === payload.to_account_id) {
      throw new LedgerValidationError('Akun asal dan akun tujuan transfer tidak boleh sama.')
    }
    if (!accountsById.has(payload.from_account_id) || !accountsById.has(payload.to_account_id)) {
      throw new LedgerValidationError('Akun asal atau tujuan tidak ditemukan.')
    }
    if (payload.account_id) {
      throw new LedgerValidationError('Transaksi transfer tidak boleh memiliki account_id tunggal.')
    }
    const totalAmount = assertPositiveInteger(payload.total_amount, 'Nominal transfer')
    return {
      ...payload,
      title: String(title).trim(),
      account_id: null,
      total_amount: totalAmount,
      items: []
    }
  }

  if (type === 'adjustment') {
    if (!payload.account_id || !accountsById.has(payload.account_id)) {
      throw new LedgerValidationError('Akun untuk penyesuaian saldo tidak ditemukan.')
    }
    if (typeof payload.total_amount !== 'number' || !Number.isInteger(payload.total_amount) || payload.total_amount === 0) {
      throw new LedgerValidationError('Nominal penyesuaian harus berupa bilangan bulat bukan nol.')
    }
    return {
      ...payload,
      title: String(title).trim(),
      from_account_id: null,
      to_account_id: null,
      items: []
    }
  }

  // Income atau Expense
  if (!payload.account_id || !accountsById.has(payload.account_id)) {
    throw new LedgerValidationError('Akun transaksi tidak ditemukan.')
  }
  if (payload.from_account_id || payload.to_account_id) {
    throw new LedgerValidationError('Transaksi pemasukan/pengeluaran tidak boleh memiliki akun transfer.')
  }

  const items = Array.isArray(payload.items) ? payload.items : []
  if (items.length === 0) {
    throw new LedgerValidationError('Transaksi wajib memiliki minimal satu item.')
  }

  let computedTotal = 0
  const validatedItems = items.map((item, idx) => {
    const desc = String(item.description || '').trim()
    if (!desc) {
      throw new LedgerValidationError(`Deskripsi item ke-${idx + 1} wajib diisi.`)
    }
    const category = categoriesById.get(item.category_id)
    if (!category) {
      throw new LedgerValidationError(`Kategori item ke-${idx + 1} tidak ditemukan.`)
    }
    if (category.type !== type) {
      throw new LedgerValidationError(
        `Kategori "${category.name}" (${category.type}) tidak dapat dipakai untuk transaksi ${type}.`
      )
    }
    const amount = assertPositiveInteger(item.amount, `Nominal item ke-${idx + 1}`)
    computedTotal += amount
    return {
      ...item,
      description: desc,
      amount
    }
  })

  if (
    payload.total_amount !== undefined &&
    payload.total_amount !== null &&
    payload.total_amount !== computedTotal
  ) {
    throw new LedgerValidationError(
      `Total transaksi (${payload.total_amount}) tidak sama dengan jumlah item (${computedTotal}).`
    )
  }

  return {
    ...payload,
    title: String(title).trim(),
    from_account_id: null,
    to_account_id: null,
    total_amount: computedTotal,
    items: validatedItems
  }
}

export function computeAccountBalances({
  accounts = [],
  transactions = [],
  receivables = [],
  receivablePayments = [],
  debts = [],
  debtPayments = []
}) {
  const balances = new Map()
  for (const acc of accounts) {
    balances.set(acc.id, Number.isInteger(acc.opening_balance) ? acc.opening_balance : 0)
  }

  const addDelta = (accountId, delta) => {
    if (!accountId || !balances.has(accountId)) return
    balances.set(accountId, balances.get(accountId) + delta)
  }

  for (const tx of transactions) {
    if (tx.deleted_at) continue
    if (tx.type === 'income') {
      addDelta(tx.account_id, tx.total_amount)
    } else if (tx.type === 'expense') {
      addDelta(tx.account_id, -tx.total_amount)
    } else if (tx.type === 'transfer') {
      addDelta(tx.from_account_id, -tx.total_amount)
      addDelta(tx.to_account_id, tx.total_amount)
    } else if (tx.type === 'adjustment') {
      addDelta(tx.account_id, tx.total_amount)
    }
  }

  // Talangan / Piutang: keluar kas saat memberi talangan, masuk kas saat dibayar
  for (const rec of receivables) {
    if (rec.account_id) {
      addDelta(rec.account_id, -rec.principal_amount)
    }
  }
  for (const pay of receivablePayments) {
    if (pay.account_id) {
      addDelta(pay.account_id, pay.amount)
    }
  }

  // Utang / Pinjaman: masuk kas saat terima pinjaman, keluar kas untuk pokok utang (bunga dicatat via transaksi expense)
  for (const debt of debts) {
    if (debt.account_id) {
      addDelta(debt.account_id, debt.principal_amount)
    }
  }
  for (const pay of debtPayments) {
    if (pay.account_id && pay.principal_paid > 0) {
      addDelta(pay.account_id, -pay.principal_paid)
    }
  }

  return balances
}

function isWithinDateRange(dateStr, startDate, endDate) {
  if (!dateStr) return false
  const datePart = String(dateStr).slice(0, 10)
  if (startDate && datePart < startDate) return false
  if (endDate && datePart > endDate) return false
  return true
}

export function computeSummaryMetrics({
  accounts = [],
  accountBalances = new Map(),
  receivables = [],
  debts = [],
  transactions = [],
  startDate = null,
  endDate = null
}) {
  let availableBalance = 0
  let totalTrackedAssets = 0

  for (const acc of accounts) {
    if (!acc.is_active) continue
    const bal = accountBalances.get(acc.id) ?? 0
    totalTrackedAssets += bal
    if (acc.include_in_available_balance) {
      availableBalance += bal
    }
  }

  let totalReceivables = 0
  for (const rec of receivables) {
    const remaining = rec.principal_amount - (rec.paid_amount || 0)
    if (remaining > 0) totalReceivables += remaining
  }

  let totalDebts = 0
  for (const debt of debts) {
    const remaining = debt.principal_amount - (debt.paid_principal || 0)
    if (remaining > 0) totalDebts += remaining
  }

  const netWorth = totalTrackedAssets + totalReceivables - totalDebts

  let periodIncome = 0
  let periodExpense = 0

  for (const tx of transactions) {
    if (tx.deleted_at) continue
    if (startDate || endDate) {
      if (!isWithinDateRange(tx.transaction_date, startDate, endDate)) continue
    }
    if (tx.type === 'income') {
      periodIncome += tx.total_amount
    } else if (tx.type === 'expense') {
      periodExpense += tx.total_amount
    }
  }

  return {
    availableBalance,
    totalTrackedAssets,
    totalReceivables,
    totalDebts,
    netWorth,
    periodIncome,
    periodExpense,
    netCashFlow: periodIncome - periodExpense
  }
}

export function computeCategoryBreakdown({
  transactions = [],
  transactionItems = [],
  categories = [],
  type = 'expense',
  startDate = null,
  endDate = null
}) {
  const validTxIds = new Set()
  for (const tx of transactions) {
    if (tx.deleted_at || tx.type !== type) continue
    if (startDate || endDate) {
      if (!isWithinDateRange(tx.transaction_date, startDate, endDate)) continue
    }
    validTxIds.add(tx.id)
  }

  const totalsByCategory = new Map()
  for (const item of transactionItems) {
    if (!validTxIds.has(item.transaction_id)) continue
    totalsByCategory.set(
      item.category_id,
      (totalsByCategory.get(item.category_id) || 0) + item.amount
    )
  }

  const categoriesById = new Map(categories.map((c) => [c.id, c]))
  const breakdown = []

  for (const [categoryId, total] of totalsByCategory.entries()) {
    if (total <= 0) continue
    const cat = categoriesById.get(categoryId)
    breakdown.push({
      categoryId,
      name: cat?.name || 'Tidak Diketahui',
      color: cat?.color || '#64748B',
      icon: cat?.icon || 'Tag',
      systemKey: cat?.system_key || null,
      parentId: cat?.parent_id || null,
      total
    })
  }

  breakdown.sort((a, b) => b.total - a.total)
  return breakdown
}

export function getAutoFillSuggestions({
  titleQuery,
  transactions = [],
  transactionItems = [],
  limit = 5
}) {
  const normalizedQuery = normalizeTitle(titleQuery)
  if (!normalizedQuery) return []

  const itemsByTx = new Map()
  for (const item of transactionItems) {
    if (!itemsByTx.has(item.transaction_id)) {
      itemsByTx.set(item.transaction_id, [])
    }
    itemsByTx.get(item.transaction_id).push(item)
  }

  const matching = transactions
    .filter((tx) => {
      if (tx.deleted_at || tx.type === 'adjustment') return false
      return normalizeTitle(tx.title).includes(normalizedQuery)
    })
    .sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)))

  const seenSignatures = new Set()
  const suggestions = []

  for (const tx of matching) {
    const txItems = itemsByTx.get(tx.id) || []
    const sig = `${tx.type}|${normalizeTitle(tx.title)}|${tx.account_id || ''}|${tx.merchant_id || ''}|${txItems.map((i) => i.category_id).join(',')}`
    if (seenSignatures.has(sig)) continue
    seenSignatures.add(sig)

    suggestions.push({
      sourceTransactionId: tx.id,
      title: tx.title,
      type: tx.type,
      account_id: tx.account_id,
      from_account_id: tx.from_account_id,
      to_account_id: tx.to_account_id,
      merchant_id: tx.merchant_id,
      total_amount: tx.total_amount,
      transaction_date: tx.transaction_date,
      items: txItems.map((i) => ({
        description: i.description,
        category_id: i.category_id,
        amount: i.amount
      }))
    })

    if (suggestions.length >= limit) break
  }

  return suggestions
}

/**
 * Mengembalikan rekomendasi chip cepat untuk input transaksi berdasarkan frekuensi pemakaian
 * (lalu tanggal terbaru) pada tipe transaksi aktif, dengan dukungan filter live saat mengetik judul.
 */
export function getQuickChipSuggestions({
  transactions = [],
  transactionItems = [],
  type = 'expense',
  query = '',
  limit = 6
}) {
  if (!['income', 'expense'].includes(type) || !Array.isArray(transactions) || transactions.length === 0) {
    return []
  }

  const itemsByTx = new Map()
  for (const item of transactionItems) {
    if (!itemsByTx.has(item.transaction_id)) {
      itemsByTx.set(item.transaction_id, [])
    }
    itemsByTx.get(item.transaction_id).push(item)
  }

  const groups = new Map()
  for (const tx of transactions) {
    if (!tx || tx.deleted_at || tx.type !== type) continue
    const rawTitle = String(tx.title || '').trim()
    const normalizedTitle = normalizeTitle(rawTitle)
    if (!normalizedTitle) continue

    const txDate = String(tx.transaction_date || '')
    const mainCategoryId = (itemsByTx.get(tx.id) || [])[0]?.category_id || ''

    let group = groups.get(normalizedTitle)
    if (!group) {
      group = {
        normalizedTitle,
        type,
        sourceTransactionId: tx.id,
        title: rawTitle,
        usageCount: 0,
        latestDate: txDate,
        account_id: tx.account_id || '',
        total_amount: Number(tx.total_amount) || 0,
        categoryCounts: new Map()
      }
      groups.set(normalizedTitle, group)
    }

    group.usageCount += 1
    if (txDate >= group.latestDate) {
      group.latestDate = txDate
      group.sourceTransactionId = tx.id
      group.title = rawTitle
      group.account_id = tx.account_id || ''
      group.total_amount = Number(tx.total_amount) || 0
    }

    if (mainCategoryId) {
      const catEntry = group.categoryCounts.get(mainCategoryId) || { count: 0, latestDate: '' }
      catEntry.count += 1
      if (txDate > catEntry.latestDate) catEntry.latestDate = txDate
      group.categoryCounts.set(mainCategoryId, catEntry)
    }
  }

  const normalizedQuery = normalizeTitle(query)
  const candidates = []

  for (const group of groups.values()) {
    if (normalizedQuery) {
      if (!group.normalizedTitle.includes(normalizedQuery)) continue
      if (group.normalizedTitle === normalizedQuery) continue
    }

    let bestCategoryId = ''
    let bestCatCount = -1
    let bestCatLatest = ''
    for (const [catId, meta] of group.categoryCounts.entries()) {
      if (
        meta.count > bestCatCount ||
        (meta.count === bestCatCount && meta.latestDate > bestCatLatest)
      ) {
        bestCategoryId = catId
        bestCatCount = meta.count
        bestCatLatest = meta.latestDate
      }
    }

    candidates.push({
      sourceTransactionId: group.sourceTransactionId,
      normalizedTitle: group.normalizedTitle,
      type: group.type,
      title: group.title,
      usageCount: group.usageCount,
      latestDate: group.latestDate,
      category_id: bestCategoryId,
      account_id: group.account_id,
      total_amount: group.total_amount
    })
  }

  candidates.sort((a, b) => {
    if (normalizedQuery) {
      const aPrefix = a.normalizedTitle.startsWith(normalizedQuery) ? 1 : 0
      const bPrefix = b.normalizedTitle.startsWith(normalizedQuery) ? 1 : 0
      if (bPrefix !== aPrefix) return bPrefix - aPrefix
    }
    if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount
    return b.latestDate.localeCompare(a.latestDate)
  })

  return candidates.slice(0, limit)
}

export function computeMonthlyTrend({ transactions = [], months = 6, endMonthKey = null }) {
  const resolvedEndMonth = endMonthKey || getJakartaDateInput().slice(0, 7)
  const baseDate = new Date(`${resolvedEndMonth}-01T00:00:00Z`)
  const monthKeys = []

  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() - i, 1))
    monthKeys.push(d.toISOString().slice(0, 7))
  }

  const buckets = new Map(
    monthKeys.map((key) => [key, { monthKey: key, income: 0, expense: 0 }])
  )

  for (const tx of transactions) {
    if (tx.deleted_at || !['income', 'expense'].includes(tx.type)) continue
    const mKey = String(tx.transaction_date || '').slice(0, 7)
    if (!buckets.has(mKey)) continue
    const b = buckets.get(mKey)
    if (tx.type === 'income') b.income += tx.total_amount
    else b.expense += tx.total_amount
  }

  return Array.from(buckets.values())
}

const ACCOUNT_TYPE_SORT_ORDER = {
  cash: 1,
  bank: 2,
  e_wallet: 3,
  savings: 4,
  investment: 5,
  other: 6
}

/**
 * Mengurutkan akun:
 * 1) Saldo Tersedia (include_in_available_balance = true) selalu di atas Non-Tersedia.
 * 2) Di dalam tiap grup, urut dari akun yang paling sering dipakai transaksi aktif.
 * 3) Jika jumlah pemakaian sama, fallback ke urutan jenis akun lalu abjad.
 */
export function sortAccountsByUsage(accounts = [], transactions = []) {
  const usageCounts = new Map()
  for (const tx of transactions) {
    if (tx?.deleted_at) continue
    if (tx.account_id) {
      usageCounts.set(tx.account_id, (usageCounts.get(tx.account_id) ?? 0) + 1)
    }
    if (tx.from_account_id) {
      usageCounts.set(tx.from_account_id, (usageCounts.get(tx.from_account_id) ?? 0) + 1)
    }
    if (tx.to_account_id) {
      usageCounts.set(tx.to_account_id, (usageCounts.get(tx.to_account_id) ?? 0) + 1)
    }
  }

  return [...accounts].sort((a, b) => {
    const availDiff = (b.include_in_available_balance ? 1 : 0) - (a.include_in_available_balance ? 1 : 0)
    if (availDiff !== 0) return availDiff

    const usageDiff = (usageCounts.get(b.id) ?? 0) - (usageCounts.get(a.id) ?? 0)
    if (usageDiff !== 0) return usageDiff

    const typeDiff = (ACCOUNT_TYPE_SORT_ORDER[a.type] ?? 99) - (ACCOUNT_TYPE_SORT_ORDER[b.type] ?? 99)
    if (typeDiff !== 0) return typeDiff

    return String(a.name).localeCompare(String(b.name), 'id')
  })
}

/**
 * Menghitung laporan arus saldo bulanan (Saldo Awal, Pemasukan, Pengeluaran,
 * Selisih, Penyesuaian Saldo/Reconcile, dan Saldo Akhir) untuk seluruh akun aktif.
 * Urutan hasil: bulan terbaru paling atas.
 */
export function computeMonthlyBalanceStatement({
  accounts = [],
  transactions = [],
  endMonthKey = null,
  months = 12
}) {
  const activeAccounts = accounts.filter((a) => a.is_active)
  const activeIds = new Set(activeAccounts.map((a) => a.id))
  const totalOpening = activeAccounts.reduce(
    (sum, a) => sum + (Number(a.opening_balance) || 0),
    0
  )

  const resolvedEnd = endMonthKey || getJakartaDateInput().slice(0, 7)
  const monthlyDeltas = new Map()
  let earliestMonth = resolvedEnd

  for (const tx of transactions) {
    if (tx?.deleted_at) continue
    const mKey = String(tx.transaction_date || '').slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(mKey)) continue
    if (mKey > resolvedEnd) continue
    if (mKey < earliestMonth) earliestMonth = mKey

    if (!monthlyDeltas.has(mKey)) {
      monthlyDeltas.set(mKey, { income: 0, expense: 0, correction: 0 })
    }
    const bucket = monthlyDeltas.get(mKey)
    const amount = Number(tx.total_amount) || 0

    if (tx.type === 'income' && activeIds.has(tx.account_id)) {
      bucket.income += amount
    } else if (tx.type === 'expense' && activeIds.has(tx.account_id)) {
      bucket.expense += amount
    } else if (tx.type === 'adjustment' && activeIds.has(tx.account_id)) {
      bucket.correction += amount
    } else if (tx.type === 'transfer') {
      const fromActive = activeIds.has(tx.from_account_id)
      const toActive = activeIds.has(tx.to_account_id)
      if (fromActive && !toActive) bucket.correction -= amount
      else if (!fromActive && toActive) bucket.correction += amount
    }
  }

  // Bangun daftar bulan kronologis dari earliestMonth sampai resolvedEnd
  const allMonths = []
  let [curY, curM] = earliestMonth.split('-').map(Number)
  const [endY, endM] = resolvedEnd.split('-').map(Number)
  let safety = 0
  while ((curY < endY || (curY === endY && curM <= endM)) && safety < 240) {
    allMonths.push(`${curY}-${String(curM).padStart(2, '0')}`)
    curM += 1
    if (curM > 12) {
      curM = 1
      curY += 1
    }
    safety += 1
  }

  let runningBalance = totalOpening
  const statements = []
  for (const mKey of allMonths) {
    const d = monthlyDeltas.get(mKey) || { income: 0, expense: 0, correction: 0 }
    const startBalance = runningBalance
    const netCashFlow = d.income - d.expense
    const endBalance = startBalance + netCashFlow + d.correction
    runningBalance = endBalance

    statements.push({
      monthKey: mKey,
      startBalance,
      income: d.income,
      expense: d.expense,
      netCashFlow,
      correction: d.correction,
      endBalance
    })
  }

  const trimmed = months > 0 ? statements.slice(-months) : statements
  return trimmed.reverse()
}
