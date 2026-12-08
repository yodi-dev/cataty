import Dexie from 'dexie'

export const db = new Dexie('CatatyDB')

db.version(1).stores({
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

export default db
