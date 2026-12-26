import { ref, computed } from 'vue'
import defaultDb from '../db/index.js'
import { seedInitialData } from '../db/seedData.js'
import { formatRupiah, getJakartaNowISO, getMonthKey, getMonthEndDate } from '../utils/format.js'
import { useClock } from './useClock.js'
import {
  LedgerValidationError,
  assertNonNegativeInteger,
  assertPositiveInteger,
  validateTransactionPayload,
  computeAccountBalances,
  computeSummaryMetrics,
  computeCategoryBreakdown,
  getAutoFillSuggestions
} from '../utils/ledgerEngine.js'

const generateId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function createCatatyStore(database = defaultDb, { onMutated = null } = {}) {
  const accounts = ref([])
  const categories = ref([])
  const merchants = ref([])
  const transactions = ref([])
  const transactionItems = ref([])
  const reconciliations = ref([])
  const receivables = ref([])
  const receivablePayments = ref([])
  const debts = ref([])
  const debtPayments = ref([])
  const budgets = ref([])
  const recurringTransactions = ref([])
  const isReady = ref(false)

  const notifyMutated = () => {
    if (typeof onMutated === 'function') {
      onMutated()
    }
  }

  const reloadAll = async () => {
    const [
      accs,
      cats,
      mercs,
      txs,
      items,
      recs,
      recvs,
      recvPays,
      debtList,
      debtPayList,
      budgetList,
      recurringList
    ] = await Promise.all([
      database.accounts.toArray(),
      database.categories.toArray(),
      database.merchants.toArray(),
      database.transactions.toArray(),
      database.transaction_items.toArray(),
      database.reconciliations.toArray(),
      database.receivables.toArray(),
      database.receivable_payments.toArray(),
      database.debts.toArray(),
      database.debt_payments.toArray(),
      database.budgets.toArray(),
      database.recurring_transactions.toArray()
    ])

    accounts.value = accs
    categories.value = cats
    merchants.value = mercs
    transactions.value = txs
    transactionItems.value = items
    reconciliations.value = recs
    receivables.value = recvs
    receivablePayments.value = recvPays
    debts.value = debtList
    debtPayments.value = debtPayList
    budgets.value = budgetList
    recurringTransactions.value = recurringList
  }

  const init = async () => {
    await seedInitialData(database)
    await reloadAll()
    isReady.value = true
  }

  // Computed Maps & Balances
  const accountsById = computed(() => new Map(accounts.value.map((a) => [a.id, a])))
  const categoriesById = computed(() => new Map(categories.value.map((c) => [c.id, c])))

  const accountBalances = computed(() =>
    computeAccountBalances({
      accounts: accounts.value,
      transactions: transactions.value,
      receivables: receivables.value,
      receivablePayments: receivablePayments.value,
      debts: debts.value,
      debtPayments: debtPayments.value
    })
  )

  const { todayDate, currentMonthKey } = useClock()

  const currentMonthSummary = computed(() => {
    const monthPrefix = currentMonthKey.value
    return computeSummaryMetrics({
      accounts: accounts.value,
      accountBalances: accountBalances.value,
      receivables: receivables.value,
      debts: debts.value,
      transactions: transactions.value,
      startDate: `${monthPrefix}-01`,
      endDate: getMonthEndDate(monthPrefix)
    })
  })

  const todaySummary = computed(() => {
    const today = todayDate.value
    return computeSummaryMetrics({
      accounts: accounts.value,
      accountBalances: accountBalances.value,
      receivables: receivables.value,
      debts: debts.value,
      transactions: transactions.value,
      startDate: today,
      endDate: today
    })
  })

  // --- Accounts ---
  const createAccount = async (payload) => {
    const name = String(payload.name || '').trim()
    if (!name) throw new LedgerValidationError('Nama akun wajib diisi.')

    const duplicate = accounts.value.find(
      (a) => a.name.trim().toLowerCase() === name.toLowerCase()
    )
    if (duplicate) throw new LedgerValidationError(`Akun "${name}" sudah ada.`)

    const openingBalance = assertNonNegativeInteger(
      payload.opening_balance ?? 0,
      'Saldo awal'
    )
    const now = getJakartaNowISO()
    const record = {
      id: generateId(),
      name,
      type: payload.type || 'other',
      opening_balance: openingBalance,
      include_in_available_balance: Boolean(payload.include_in_available_balance),
      show_balance_on_dashboard: Boolean(payload.show_balance_on_dashboard),
      is_active: true,
      created_at: now,
      updated_at: now
    }

    await database.accounts.add(record)
    await reloadAll()
    notifyMutated()
    return record
  }

  const updateAccount = async (id, patch) => {
    const existing = await database.accounts.get(id)
    if (!existing) throw new LedgerValidationError('Akun tidak ditemukan.')

    const nextName = patch.name !== undefined ? String(patch.name).trim() : existing.name
    if (!nextName) throw new LedgerValidationError('Nama akun wajib diisi.')

    const duplicate = accounts.value.find(
      (a) => a.id !== id && a.name.trim().toLowerCase() === nextName.toLowerCase()
    )
    if (duplicate) throw new LedgerValidationError(`Akun "${nextName}" sudah ada.`)

    const updated = {
      ...existing,
      name: nextName,
      type: patch.type ?? existing.type,
      include_in_available_balance:
        patch.include_in_available_balance ?? existing.include_in_available_balance,
      show_balance_on_dashboard:
        patch.show_balance_on_dashboard ?? existing.show_balance_on_dashboard,
      is_active: patch.is_active ?? existing.is_active,
      updated_at: getJakartaNowISO()
    }

    await database.accounts.put(updated)
    await reloadAll()
    notifyMutated()
    return updated
  }

  // --- Categories ---
  const createCategory = async (payload) => {
    const name = String(payload.name || '').trim()
    if (!name) throw new LedgerValidationError('Nama kategori wajib diisi.')
    if (!['income', 'expense'].includes(payload.type)) {
      throw new LedgerValidationError('Tipe kategori harus income atau expense.')
    }

    const duplicate = categories.value.find(
      (c) => c.type === payload.type && c.name.trim().toLowerCase() === name.toLowerCase()
    )
    if (duplicate) {
      throw new LedgerValidationError(`Kategori "${name}" sudah ada pada tipe ${payload.type}.`)
    }

    if (payload.parent_id) {
      const parent = await database.categories.get(payload.parent_id)
      if (!parent || parent.type !== payload.type) {
        throw new LedgerValidationError('Kategori induk tidak valid.')
      }
      if (parent.parent_id) {
        throw new LedgerValidationError('Subkategori maksimal 1 tingkat.')
      }
    }

    const record = {
      id: generateId(),
      name,
      type: payload.type,
      parent_id: payload.parent_id || null,
      color: payload.color || '#0369A1',
      icon: payload.icon || 'Tag',
      system_key: null,
      is_system: false,
      is_active: true,
      created_at: getJakartaNowISO()
    }

    await database.categories.add(record)
    await reloadAll()
    notifyMutated()
    return record
  }

  const isProtectedSystemCategory = (cat) => Boolean(cat?.system_key === 'uncategorized')

  const updateCategory = async (id, patch) => {
    const existing = await database.categories.get(id)
    if (!existing) throw new LedgerValidationError('Kategori tidak ditemukan.')

    if (isProtectedSystemCategory(existing)) {
      if (patch.name !== undefined && String(patch.name).trim() !== existing.name) {
        throw new LedgerValidationError('Nama kategori sistem tidak dapat diubah.')
      }
      if (patch.is_active === false) {
        throw new LedgerValidationError('Kategori sistem tidak dapat diarsipkan.')
      }
    }

    const nextName = patch.name !== undefined ? String(patch.name).trim() : existing.name
    if (!nextName) throw new LedgerValidationError('Nama kategori wajib diisi.')

    const duplicate = categories.value.find(
      (c) =>
        c.id !== id &&
        c.type === existing.type &&
        c.name.trim().toLowerCase() === nextName.toLowerCase()
    )
    if (duplicate) {
      throw new LedgerValidationError(`Kategori "${nextName}" sudah ada pada tipe ${existing.type}.`)
    }

    let nextParentId = existing.parent_id
    if (patch.parent_id !== undefined) {
      nextParentId = patch.parent_id || null
      if (nextParentId) {
        if (nextParentId === id) {
          throw new LedgerValidationError('Kategori tidak dapat menjadi induk dirinya sendiri.')
        }
        const childCount = await database.categories.where('parent_id').equals(id).count()
        if (childCount > 0) {
          throw new LedgerValidationError(
            'Kategori yang memiliki subkategori tidak dapat dijadikan subkategori (maksimal 1 tingkat).'
          )
        }
        const parent = await database.categories.get(nextParentId)
        if (!parent || parent.type !== existing.type || !parent.is_active) {
          throw new LedgerValidationError('Kategori induk tidak valid atau sedang diarsipkan.')
        }
        if (parent.parent_id) {
          throw new LedgerValidationError('Subkategori maksimal 1 tingkat.')
        }
      }
    }

    const updated = {
      ...existing,
      name: nextName,
      parent_id: nextParentId,
      color: patch.color ?? existing.color,
      is_active: patch.is_active ?? existing.is_active
    }
    await database.categories.put(updated)
    await reloadAll()
    notifyMutated()
    return updated
  }

  const deleteOrArchiveCategory = async (id) => {
    let result = { action: 'deleted' }
    await database.transaction(
      'rw',
      [
        database.categories,
        database.transactions,
        database.transaction_items,
        database.budgets,
        database.recurring_transactions
      ],
      async () => {
        const cat = await database.categories.get(id)
        if (!cat) throw new LedgerValidationError('Kategori tidak ditemukan.')
        if (isProtectedSystemCategory(cat)) {
          throw new LedgerValidationError('Kategori "Belum Dikategorikan" tidak dapat dihapus.')
        }

        const childCats = await database.categories.where('parent_id').equals(id).toArray()
        if (childCats.some((c) => c.is_active)) {
          throw new LedgerValidationError(
            'Kategori induk masih memiliki subkategori aktif. Pindahkan atau arsipkan subkategori terlebih dahulu.'
          )
        }

        const items = await database.transaction_items.where('category_id').equals(id).toArray()
        let liveUsedCount = 0
        if (items.length > 0) {
          const txIds = [...new Set(items.map((i) => i.transaction_id))]
          const parentTxs = await database.transactions.bulkGet(txIds)
          const liveTxIds = new Set(
            parentTxs.filter((tx) => tx && !tx.deleted_at).map((tx) => tx.id)
          )
          liveUsedCount = items.filter((i) => liveTxIds.has(i.transaction_id)).length
        }

        const budgetCount = await database.budgets.where('category_id').equals(id).count()
        const recurringList = await database.recurring_transactions.toArray()
        const recurringCount = recurringList.filter((r) => r.category_id === id).length

        if (liveUsedCount > 0 || budgetCount > 0 || recurringCount > 0 || childCats.length > 0) {
          await database.categories.update(id, { is_active: false })
          result = { action: 'archived' }
          return
        }

        await database.categories.delete(id)
        result = { action: 'deleted' }
      }
    )

    await reloadAll()
    notifyMutated()
    return result
  }

  // --- Merchants ---
  const createMerchant = async (payload) => {
    const name = String(payload.name || '').trim()
    if (!name) throw new LedgerValidationError('Nama merchant wajib diisi.')

    const duplicate = merchants.value.find(
      (m) => m.name.trim().toLowerCase() === name.toLowerCase()
    )
    if (duplicate) {
      if (!duplicate.is_active) {
        throw new LedgerValidationError(
          `Merchant "${duplicate.name}" ada di arsip. Aktifkan kembali dari menu Merchant.`
        )
      }
      return duplicate
    }

    const record = {
      id: generateId(),
      name,
      note: payload.note || null,
      is_active: true,
      created_at: getJakartaNowISO()
    }
    await database.merchants.add(record)
    await reloadAll()
    notifyMutated()
    return record
  }

  const updateMerchant = async (id, patch) => {
    const existing = await database.merchants.get(id)
    if (!existing) throw new LedgerValidationError('Merchant tidak ditemukan.')

    const nextName = patch.name !== undefined ? String(patch.name).trim() : existing.name
    if (!nextName) throw new LedgerValidationError('Nama merchant wajib diisi.')

    const duplicate = merchants.value.find(
      (m) => m.id !== id && m.name.trim().toLowerCase() === nextName.toLowerCase()
    )
    if (duplicate) throw new LedgerValidationError(`Merchant "${nextName}" sudah ada.`)

    const updated = {
      ...existing,
      name: nextName,
      note: patch.note !== undefined ? patch.note || null : existing.note,
      is_active: patch.is_active ?? existing.is_active
    }
    await database.merchants.put(updated)
    await reloadAll()
    notifyMutated()
    return updated
  }

  // --- Transactions (Income, Expense, Transfer) ---
  const createTransaction = async (payload) => {
    if (payload?.type === 'adjustment') {
      throw new LedgerValidationError(
        'Penyesuaian saldo hanya dapat dibuat melalui fitur Cocokkan Saldo (Reconcile).'
      )
    }
    const validated = validateTransactionPayload(payload, {
      accountsById: accountsById.value,
      categoriesById: categoriesById.value
    })
    if (validated.type === 'transfer') {
      if (
        !accountsById.value.get(validated.from_account_id)?.is_active ||
        !accountsById.value.get(validated.to_account_id)?.is_active
      ) {
        throw new LedgerValidationError('Tidak dapat mencatat transfer memakai akun yang diarsipkan.')
      }
    } else if (!accountsById.value.get(validated.account_id)?.is_active) {
      throw new LedgerValidationError('Tidak dapat mencatat transaksi memakai akun yang diarsipkan.')
    }

    const now = getJakartaNowISO()
    const txId = generateId()

    const txRecord = {
      id: txId,
      type: validated.type,
      title: validated.title,
      transaction_date: validated.transaction_date,
      total_amount: validated.total_amount,
      account_id: validated.account_id || null,
      from_account_id: validated.from_account_id || null,
      to_account_id: validated.to_account_id || null,
      merchant_id: validated.merchant_id || null,
      source_type: validated.source_type || 'manual',
      source_id: validated.source_id || null,
      note: validated.note || null,
      deleted_at: null,
      created_at: now,
      updated_at: now
    }

    const itemRecords = (validated.items || []).map((item) => ({
      id: generateId(),
      transaction_id: txId,
      description: item.description,
      category_id: item.category_id,
      amount: item.amount
    }))

    await database.transaction('rw', [database.transactions, database.transaction_items], async () => {
      await database.transactions.add(txRecord)
      if (itemRecords.length > 0) {
        await database.transaction_items.bulkAdd(itemRecords)
      }
    })

    await reloadAll()
    notifyMutated()
    return { transaction: txRecord, items: itemRecords }
  }

  const updateTransaction = async (id, payload) => {
    const existing = await database.transactions.get(id)
    if (!existing || existing.deleted_at) {
      throw new LedgerValidationError('Transaksi tidak ditemukan.')
    }
    if (existing.type === 'adjustment' || existing.source_type === 'debt') {
      throw new LedgerValidationError(
        'Transaksi penyesuaian saldo atau bunga utang tidak dapat diedit langsung.'
      )
    }

    const validated = validateTransactionPayload(payload, {
      accountsById: accountsById.value,
      categoriesById: categoriesById.value
    })

    const now = getJakartaNowISO()
    const updatedTx = {
      ...existing,
      type: validated.type,
      title: validated.title,
      transaction_date: validated.transaction_date,
      total_amount: validated.total_amount,
      account_id: validated.account_id || null,
      from_account_id: validated.from_account_id || null,
      to_account_id: validated.to_account_id || null,
      merchant_id: validated.merchant_id || null,
      note: validated.note !== undefined ? validated.note : existing.note,
      updated_at: now
    }

    const itemRecords = (validated.items || []).map((item) => ({
      id: generateId(),
      transaction_id: id,
      description: item.description,
      category_id: item.category_id,
      amount: item.amount
    }))

    await database.transaction('rw', [database.transactions, database.transaction_items], async () => {
      await database.transactions.put(updatedTx)
      await database.transaction_items.where('transaction_id').equals(id).delete()
      if (itemRecords.length > 0) {
        await database.transaction_items.bulkAdd(itemRecords)
      }
    })

    await reloadAll()
    notifyMutated()
    return { transaction: updatedTx, items: itemRecords }
  }

  const deleteTransaction = async (id) => {
    const existing = await database.transactions.get(id)
    if (!existing || existing.deleted_at) {
      throw new LedgerValidationError('Transaksi tidak ditemukan.')
    }
    if (existing.type === 'adjustment' || existing.source_type === 'debt') {
      throw new LedgerValidationError(
        'Transaksi penyesuaian saldo atau bunga utang tidak dapat dihapus langsung.'
      )
    }

    const now = getJakartaNowISO()
    await database.transaction('rw', [database.transactions, database.transaction_items], async () => {
      await database.transactions.update(id, { deleted_at: now, updated_at: now })
    })

    await reloadAll()
    notifyMutated()
  }

  // --- Reconcile Balance ---
  const reconcileAccountBalance = async ({ account_id, actual_balance, reason }) => {
    if (typeof actual_balance !== 'number' || !Number.isSafeInteger(actual_balance)) {
      throw new LedgerValidationError('Saldo aktual harus berupa bilangan bulat yang valid.')
    }
    const actualBal = actual_balance
    const now = getJakartaNowISO()
    const txId = generateId()
    const recId = generateId()
    const noteText = String(reason || 'Cocokkan saldo aktual').trim()
    let txRecord = null
    let recRecord = null

    await database.transaction(
      'rw',
      [
        database.accounts,
        database.transactions,
        database.receivables,
        database.receivable_payments,
        database.debts,
        database.debt_payments,
        database.reconciliations
      ],
      async () => {
        const account = await database.accounts.get(account_id)
        if (!account) {
          throw new LedgerValidationError('Akun tidak ditemukan.')
        }
        const [
          freshAccounts,
          freshTxs,
          freshReceivables,
          freshReceivablePayments,
          freshDebts,
          freshDebtPayments
        ] = await Promise.all([
          database.accounts.toArray(),
          database.transactions.toArray(),
          database.receivables.toArray(),
          database.receivable_payments.toArray(),
          database.debts.toArray(),
          database.debt_payments.toArray()
        ])
        const freshBalances = computeAccountBalances({
          accounts: freshAccounts,
          transactions: freshTxs,
          receivables: freshReceivables,
          receivablePayments: freshReceivablePayments,
          debts: freshDebts,
          debtPayments: freshDebtPayments
        })
        const systemBal = freshBalances.get(account_id) ?? 0
        const delta = actualBal - systemBal

        if (delta === 0) {
          throw new LedgerValidationError('Saldo aktual sudah sama dengan saldo sistem.')
        }

        txRecord = {
          id: txId,
          type: 'adjustment',
          title: `Penyesuaian Saldo: ${account.name}`,
          transaction_date: now,
          total_amount: delta,
          account_id,
          from_account_id: null,
          to_account_id: null,
          merchant_id: null,
          source_type: 'reconcile',
          source_id: recId,
          note: noteText,
          deleted_at: null,
          created_at: now,
          updated_at: now
        }

        recRecord = {
          id: recId,
          account_id,
          system_balance: systemBal,
          actual_balance: actualBal,
          delta_amount: delta,
          transaction_id: txId,
          reason: noteText,
          reconciled_at: now
        }

        await database.transactions.add(txRecord)
        await database.reconciliations.add(recRecord)
      }
    )

    await reloadAll()
    notifyMutated()
    return { reconciliation: recRecord, transaction: txRecord }
  }

  // --- Piutang / Talangan ---
  const createReceivable = async ({ person_name, title, account_id, principal_amount, due_date, note }) => {
    if (!String(person_name || '').trim()) {
      throw new LedgerValidationError('Nama peminjam wajib diisi.')
    }
    const sourceAcc = accountsById.value.get(account_id)
    if (!sourceAcc || !sourceAcc.is_active) {
      throw new LedgerValidationError('Akun sumber talangan tidak ditemukan atau sedang diarsipkan.')
    }
    const amount = assertPositiveInteger(principal_amount, 'Nominal piutang')
    const record = {
      id: generateId(),
      person_name: String(person_name).trim(),
      title: String(title || `Talangan ${person_name}`).trim(),
      account_id,
      principal_amount: amount,
      paid_amount: 0,
      status: 'open',
      due_date: due_date || null,
      note: note || null,
      created_at: getJakartaNowISO()
    }

    await database.receivables.add(record)
    await reloadAll()
    notifyMutated()
    return record
  }

  const recordReceivablePayment = async ({ receivable_id, account_id, amount, note }) => {
    const payAmount = assertPositiveInteger(amount, 'Nominal pembayaran piutang')
    let payment = null

    await database.transaction(
      'rw',
      [database.accounts, database.receivables, database.receivable_payments],
      async () => {
        const rec = await database.receivables.get(receivable_id)
        if (!rec) throw new LedgerValidationError('Data piutang tidak ditemukan.')
        const acc = await database.accounts.get(account_id)
        if (!acc) throw new LedgerValidationError('Akun penerima pengembalian tidak ditemukan.')

        const remaining = rec.principal_amount - (rec.paid_amount || 0)
        if (payAmount > remaining) {
          throw new LedgerValidationError(`Pembayaran melebihi sisa piutang (${remaining}).`)
        }

        const nextPaid = (rec.paid_amount || 0) + payAmount
        const nextStatus = nextPaid >= rec.principal_amount ? 'settled' : 'partial'
        payment = {
          id: generateId(),
          receivable_id,
          account_id,
          amount: payAmount,
          paid_at: getJakartaNowISO(),
          note: note || null
        }

        await database.receivable_payments.add(payment)
        await database.receivables.update(receivable_id, {
          paid_amount: nextPaid,
          status: nextStatus
        })
      }
    )

    await reloadAll()
    notifyMutated()
    return payment
  }

  const deleteReceivable = async (id) => {
    const existing = await database.receivables.get(id)
    if (!existing) throw new LedgerValidationError('Data piutang tidak ditemukan.')

    await database.transaction(
      'rw',
      [database.receivables, database.receivable_payments],
      async () => {
        await database.receivable_payments.where('receivable_id').equals(id).delete()
        await database.receivables.delete(id)
      }
    )

    await reloadAll()
    notifyMutated()
  }

  // --- Utang / Pinjaman ---
  const createDebt = async ({ lender_name, title, account_id, principal_amount, due_date, note }) => {
    if (!String(lender_name || '').trim()) {
      throw new LedgerValidationError('Nama pemberi pinjaman wajib diisi.')
    }
    if (account_id) {
      const targetAcc = accountsById.value.get(account_id)
      if (!targetAcc || !targetAcc.is_active) {
        throw new LedgerValidationError('Akun penerima dana pinjaman tidak ditemukan atau sedang diarsipkan.')
      }
    }
    const amount = assertPositiveInteger(principal_amount, 'Nominal utang')
    const record = {
      id: generateId(),
      lender_name: String(lender_name).trim(),
      title: String(title || `Pinjaman ${lender_name}`).trim(),
      account_id: account_id || null,
      principal_amount: amount,
      paid_principal: 0,
      status: 'open',
      due_date: due_date || null,
      note: note || null,
      created_at: getJakartaNowISO()
    }

    await database.debts.add(record)
    await reloadAll()
    notifyMutated()
    return record
  }

  const recordDebtPayment = async ({ debt_id, account_id, principal_paid, interest_paid = 0, note }) => {
    const principal = assertNonNegativeInteger(principal_paid, 'Pokok utang')
    const interest = assertNonNegativeInteger(interest_paid, 'Bunga/admin utang')
    if (principal === 0 && interest === 0) {
      throw new LedgerValidationError('Pokok atau bunga pembayaran harus lebih dari 0.')
    }

    const now = getJakartaNowISO()
    const paymentId = generateId()
    let expenseTxId = null

    await database.transaction(
      'rw',
      [
        database.accounts,
        database.categories,
        database.debts,
        database.debt_payments,
        database.transactions,
        database.transaction_items
      ],
      async () => {
        const debt = await database.debts.get(debt_id)
        if (!debt) throw new LedgerValidationError('Data utang tidak ditemukan.')
        if (debt.status === 'settled') {
          throw new LedgerValidationError('Utang ini sudah lunas.')
        }
        const acc = await database.accounts.get(account_id)
        if (!acc) throw new LedgerValidationError('Akun pembayaran utang tidak ditemukan.')

        const remaining = debt.principal_amount - (debt.paid_principal || 0)
        if (principal > remaining) {
          throw new LedgerValidationError(`Pembayaran pokok melebihi sisa utang (${remaining}).`)
        }

        if (interest > 0) {
          const freshCategories = await database.categories.toArray()
          const activeExpenseCats = freshCategories.filter((c) => c.type === 'expense' && c.is_active)
          const financialCat =
            activeExpenseCats.find((c) => c.name === 'Biaya Keuangan') ||
            activeExpenseCats.find((c) => c.system_key === 'uncategorized') ||
            activeExpenseCats[0] ||
            freshCategories.find((c) => c.type === 'expense')
          if (!financialCat) {
            throw new LedgerValidationError('Kategori pengeluaran untuk bunga utang tidak ditemukan.')
          }

          expenseTxId = generateId()
          await database.transactions.add({
            id: expenseTxId,
            type: 'expense',
            title: `Bunga/Biaya Utang: ${debt.lender_name}`,
            transaction_date: now,
            total_amount: interest,
            account_id,
            from_account_id: null,
            to_account_id: null,
            merchant_id: null,
            source_type: 'debt',
            source_id: paymentId,
            note: note || null,
            deleted_at: null,
            created_at: now,
            updated_at: now
          })
          await database.transaction_items.add({
            id: generateId(),
            transaction_id: expenseTxId,
            description: `Bunga/admin cicilan ${debt.title}`,
            category_id: financialCat.id,
            amount: interest
          })
        }

        await database.debt_payments.add({
          id: paymentId,
          debt_id,
          account_id,
          principal_paid: principal,
          interest_paid: interest,
          expense_transaction_id: expenseTxId,
          paid_at: now,
          note: note || null
        })

        const nextPaid = (debt.paid_principal || 0) + principal
        const nextStatus =
          nextPaid >= debt.principal_amount ? 'settled' : nextPaid > 0 ? 'partial' : 'open'
        await database.debts.update(debt_id, {
          paid_principal: nextPaid,
          status: nextStatus
        })
      }
    )

    await reloadAll()
    notifyMutated()
    return { paymentId, expenseTxId }
  }

  const deleteDebt = async (id) => {
    const existing = await database.debts.get(id)
    if (!existing) throw new LedgerValidationError('Data utang tidak ditemukan.')

    const now = getJakartaNowISO()
    await database.transaction(
      'rw',
      [database.debts, database.debt_payments, database.transactions],
      async () => {
        const payments = await database.debt_payments.where('debt_id').equals(id).toArray()
        for (const pay of payments) {
          if (pay.expense_transaction_id) {
            await database.transactions.update(pay.expense_transaction_id, {
              deleted_at: now,
              updated_at: now
            })
          }
        }
        await database.debt_payments.where('debt_id').equals(id).delete()
        await database.debts.delete(id)
      }
    )

    await reloadAll()
    notifyMutated()
  }

  // --- Budgets ---
  const upsertBudget = async ({ category_id, month_key, limit_amount }) => {
    const cat = categoriesById.value.get(category_id)
    if (!cat || cat.type !== 'expense') {
      throw new LedgerValidationError('Budget hanya dapat dibuat untuk kategori pengeluaran.')
    }
    const limit = assertPositiveInteger(limit_amount, 'Batas anggaran')
    const monthKey = month_key || getMonthKey()

    const existing = await database.budgets
      .where('[category_id+month_key]')
      .equals([category_id, monthKey])
      .first()

    if (!existing && !cat.is_active) {
      throw new LedgerValidationError('Tidak dapat membuat budget baru untuk kategori yang diarsipkan.')
    }

    if (existing) {
      await database.budgets.update(existing.id, { limit_amount: limit })
    } else {
      await database.budgets.add({
        id: generateId(),
        category_id,
        month_key: monthKey,
        limit_amount: limit
      })
    }

    await reloadAll()
    notifyMutated()
  }

  const deleteBudget = async (id) => {
    const existing = await database.budgets.get(id)
    if (!existing) return false
    await database.budgets.delete(id)
    await reloadAll()
    notifyMutated()
    return true
  }

  // --- Recurring Transactions ---
  const validateRecurringPayload = (payload) => {
    if (!String(payload.title || '').trim()) {
      throw new LedgerValidationError('Judul transaksi berulang wajib diisi.')
    }
    const type = payload.type || 'expense'
    if (!['income', 'expense', 'transfer'].includes(type)) {
      throw new LedgerValidationError('Tipe transaksi berulang harus income, expense, atau transfer.')
    }
    if (!String(payload.next_due_date || '').trim()) {
      throw new LedgerValidationError('Tanggal jatuh tempo berikutnya wajib diisi.')
    }

    if (type === 'transfer') {
      if (!payload.from_account_id || !payload.to_account_id) {
        throw new LedgerValidationError('Akun asal dan akun tujuan transfer wajib dipilih.')
      }
      if (payload.from_account_id === payload.to_account_id) {
        throw new LedgerValidationError('Akun asal dan akun tujuan transfer tidak boleh sama.')
      }
      if (
        !accountsById.value.has(payload.from_account_id) ||
        !accountsById.value.has(payload.to_account_id)
      ) {
        throw new LedgerValidationError('Akun asal atau tujuan tidak ditemukan.')
      }
    } else {
      if (!payload.account_id || !accountsById.value.has(payload.account_id)) {
        throw new LedgerValidationError('Akun transaksi berulang tidak ditemukan.')
      }
      const cat = categoriesById.value.get(payload.category_id)
      if (!cat) {
        throw new LedgerValidationError('Kategori transaksi berulang tidak ditemukan.')
      }
      if (cat.type !== type) {
        throw new LedgerValidationError(
          `Kategori "${cat.name}" tidak sesuai untuk transaksi ${type}.`
        )
      }
    }

    const frequency = payload.frequency || 'monthly'
    if (!['daily', 'weekly', 'monthly', 'yearly'].includes(frequency)) {
      throw new LedgerValidationError(
        'Frekuensi transaksi berulang harus daily, weekly, monthly, atau yearly.'
      )
    }

    const amount = assertPositiveInteger(payload.amount, 'Nominal transaksi berulang')
    return {
      title: String(payload.title).trim(),
      type,
      amount,
      account_id: type === 'transfer' ? null : payload.account_id,
      from_account_id: type === 'transfer' ? payload.from_account_id : null,
      to_account_id: type === 'transfer' ? payload.to_account_id : null,
      category_id: type === 'transfer' ? null : payload.category_id,
      merchant_id: payload.merchant_id || null,
      frequency,
      next_due_date: String(payload.next_due_date).slice(0, 10)
    }
  }

  const parseIsoDateParts = (dateStr) => {
    const raw = String(dateStr || '').slice(0, 10)
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
    if (!match) {
      throw new LedgerValidationError(`Format tanggal tidak valid: ${raw || '(kosong)'}`)
    }
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const check = new Date(Date.UTC(year, month - 1, day))
    if (
      Number.isNaN(check.getTime()) ||
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      throw new LedgerValidationError(`Tanggal kalender tidak valid: ${raw}`)
    }
    return { year, month, day }
  }

  const formatUtcDateParts = (year, month, day) =>
    `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`

  const createRecurring = async (payload) => {
    const validated = validateRecurringPayload(payload)
    if (validated.type === 'transfer') {
      if (
        !accountsById.value.get(validated.from_account_id)?.is_active ||
        !accountsById.value.get(validated.to_account_id)?.is_active
      ) {
        throw new LedgerValidationError('Jadwal transfer baru tidak dapat memakai akun yang diarsipkan.')
      }
    } else if (
      !accountsById.value.get(validated.account_id)?.is_active ||
      !categoriesById.value.get(validated.category_id)?.is_active
    ) {
      throw new LedgerValidationError('Jadwal baru tidak dapat memakai akun atau kategori yang diarsipkan.')
    }
    const { day } = parseIsoDateParts(validated.next_due_date)
    const record = {
      id: generateId(),
      ...validated,
      anchor_day: day,
      is_active: true
    }
    await database.recurring_transactions.add(record)
    await reloadAll()
    notifyMutated()
    return record
  }

  const updateRecurring = async (id, payload) => {
    const existing = await database.recurring_transactions.get(id)
    if (!existing) throw new LedgerValidationError('Jadwal transaksi berulang tidak ditemukan.')
    const validated = validateRecurringPayload(payload)
    const { day } = parseIsoDateParts(validated.next_due_date)
    const anchorDay =
      validated.next_due_date !== existing.next_due_date || !Number.isInteger(existing.anchor_day)
        ? day
        : existing.anchor_day
    const updated = {
      ...existing,
      ...validated,
      anchor_day: anchorDay
    }
    await database.recurring_transactions.put(updated)
    await reloadAll()
    notifyMutated()
    return updated
  }

  const deleteRecurring = async (id) => {
    const existing = await database.recurring_transactions.get(id)
    if (!existing) return false
    await database.recurring_transactions.delete(id)
    await reloadAll()
    notifyMutated()
    return true
  }

  const advanceDueDate = (dateStr, frequency, anchorDay = null) => {
    const { year, month, day } = parseIsoDateParts(dateStr)
    const effectiveAnchor =
      Number.isInteger(anchorDay) && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : day

    if (frequency === 'daily') {
      const next = new Date(Date.UTC(year, month - 1, day + 1))
      return next.toISOString().slice(0, 10)
    }
    if (frequency === 'weekly') {
      const next = new Date(Date.UTC(year, month - 1, day + 7))
      return next.toISOString().slice(0, 10)
    }
    if (frequency === 'monthly') {
      const nextMonthIdx = month - 1 + 1
      const targetYear = year + Math.floor(nextMonthIdx / 12)
      const targetMonth = (nextMonthIdx % 12) + 1
      const daysInTarget = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate()
      return formatUtcDateParts(targetYear, targetMonth, Math.min(effectiveAnchor, daysInTarget))
    }
    if (frequency === 'yearly') {
      const targetYear = year + 1
      const daysInTarget = new Date(Date.UTC(targetYear, month, 0)).getUTCDate()
      return formatUtcDateParts(targetYear, month, Math.min(effectiveAnchor, daysInTarget))
    }
    throw new LedgerValidationError(`Frekuensi transaksi berulang tidak dikenal: ${frequency}`)
  }

  const confirmRecurringTransaction = async (
    recurringId,
    customAmount = null,
    { expectedDueDate = null } = {}
  ) => {
    const now = getJakartaNowISO()
    let createdTx = null
    let nextDueDate = null

    await database.transaction(
      'rw',
      [
        database.recurring_transactions,
        database.accounts,
        database.categories,
        database.transactions,
        database.transaction_items,
        database.receivables,
        database.receivable_payments,
        database.debts,
        database.debt_payments
      ],
      async () => {
        const rec = await database.recurring_transactions.get(recurringId)
        if (!rec) throw new LedgerValidationError('Jadwal transaksi berulang tidak ditemukan.')
        if (!rec.is_active) {
          throw new LedgerValidationError('Jadwal transaksi berulang sedang dijeda.')
        }
        if (expectedDueDate && rec.next_due_date !== expectedDueDate) {
          throw new LedgerValidationError('Jadwal transaksi berulang ini baru saja dicatat.')
        }

        const amount = assertPositiveInteger(customAmount ?? rec.amount, 'Nominal transaksi berulang')

        const [
          freshAccounts,
          freshCategories,
          freshTxs,
          freshReceivables,
          freshReceivablePayments,
          freshDebts,
          freshDebtPayments
        ] = await Promise.all([
          database.accounts.toArray(),
          database.categories.toArray(),
          database.transactions.toArray(),
          database.receivables.toArray(),
          database.receivable_payments.toArray(),
          database.debts.toArray(),
          database.debt_payments.toArray()
        ])

        const freshAccountsById = new Map(freshAccounts.map((a) => [a.id, a]))
        const freshCategoriesById = new Map(freshCategories.map((c) => [c.id, c]))

        if (rec.type === 'expense' || rec.type === 'transfer') {
          const sourceAccountId = rec.type === 'transfer' ? rec.from_account_id : rec.account_id
          const freshBalances = computeAccountBalances({
            accounts: freshAccounts,
            transactions: freshTxs,
            receivables: freshReceivables,
            receivablePayments: freshReceivablePayments,
            debts: freshDebts,
            debtPayments: freshDebtPayments
          })
          const sourceAccount = freshAccountsById.get(sourceAccountId)
          const currentBalance = freshBalances.get(sourceAccountId) ?? 0
          if (currentBalance < amount) {
            const accountName = sourceAccount?.name || 'akun sumber'
            throw new LedgerValidationError(
              `Saldo ${accountName} tidak cukup (sisa ${formatRupiah(currentBalance, { noCompact: true, showRp: true })}, butuh ${formatRupiah(amount, { noCompact: true, showRp: true })}).`
            )
          }
        }

        const payload =
          rec.type === 'transfer'
            ? {
                type: 'transfer',
                title: rec.title,
                transaction_date: now,
                from_account_id: rec.from_account_id,
                to_account_id: rec.to_account_id,
                total_amount: amount,
                source_type: 'recurring',
                source_id: rec.id
              }
            : {
                type: rec.type,
                title: rec.title,
                transaction_date: now,
                account_id: rec.account_id,
                merchant_id: rec.merchant_id || null,
                source_type: 'recurring',
                source_id: rec.id,
                items: [
                  {
                    description: rec.title,
                    category_id: rec.category_id,
                    amount
                  }
                ]
              }

        const validated = validateTransactionPayload(payload, {
          accountsById: freshAccountsById,
          categoriesById: freshCategoriesById
        })

        const txId = generateId()
        createdTx = {
          id: txId,
          type: validated.type,
          title: validated.title,
          transaction_date: validated.transaction_date,
          total_amount: validated.total_amount,
          account_id: validated.account_id || null,
          from_account_id: validated.from_account_id || null,
          to_account_id: validated.to_account_id || null,
          merchant_id: validated.merchant_id || null,
          source_type: validated.source_type || 'recurring',
          source_id: validated.source_id || rec.id,
          note: validated.note || null,
          deleted_at: null,
          created_at: now,
          updated_at: now
        }

        const itemRecords = (validated.items || []).map((item) => ({
          id: generateId(),
          transaction_id: txId,
          description: item.description,
          category_id: item.category_id,
          amount: item.amount
        }))

        const { day: currentDay } = parseIsoDateParts(rec.next_due_date)
        const anchorDay =
          Number.isInteger(rec.anchor_day) && rec.anchor_day >= 1 && rec.anchor_day <= 31
            ? rec.anchor_day
            : currentDay
        nextDueDate = advanceDueDate(rec.next_due_date, rec.frequency, anchorDay)

        await database.transactions.add(createdTx)
        if (itemRecords.length > 0) {
          await database.transaction_items.bulkAdd(itemRecords)
        }
        await database.recurring_transactions.update(rec.id, {
          next_due_date: nextDueDate,
          anchor_day: anchorDay
        })
      }
    )

    await reloadAll()
    notifyMutated()
    return { transaction: createdTx, next_due_date: nextDueDate }
  }

  const toggleRecurring = async (recurringId, isActive) => {
    const updated = await database.recurring_transactions.update(recurringId, {
      is_active: Boolean(isActive)
    })
    if (!updated) return false
    await reloadAll()
    notifyMutated()
    return true
  }

  const getBreakdown = (options) =>
    computeCategoryBreakdown({
      transactions: transactions.value,
      transactionItems: transactionItems.value,
      categories: categories.value,
      ...options
    })

  const suggestAutoFill = (titleQuery, limit = 5) =>
    getAutoFillSuggestions({
      titleQuery,
      transactions: transactions.value,
      transactionItems: transactionItems.value,
      limit
    })

  return {
    isReady,
    accounts,
    categories,
    merchants,
    transactions,
    transactionItems,
    reconciliations,
    receivables,
    receivablePayments,
    debts,
    debtPayments,
    budgets,
    recurringTransactions,
    accountsById,
    categoriesById,
    accountBalances,
    currentMonthSummary,
    todaySummary,
    init,
    reloadAll,
    createAccount,
    updateAccount,
    createCategory,
    updateCategory,
    deleteOrArchiveCategory,
    createMerchant,
    updateMerchant,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    reconcileAccountBalance,
    createReceivable,
    recordReceivablePayment,
    deleteReceivable,
    createDebt,
    recordDebtPayment,
    deleteDebt,
    upsertBudget,
    deleteBudget,
    createRecurring,
    updateRecurring,
    deleteRecurring,
    confirmRecurringTransaction,
    advanceDueDate,
    toggleRecurring,
    getBreakdown,
    suggestAutoFill
  }
}

let sharedStore = null
export function useCatatyDB(options = {}) {
  if (!sharedStore) {
    sharedStore = createCatatyStore(defaultDb, options)
  }
  return sharedStore
}
