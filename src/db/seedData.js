export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Tempat Tinggal', color: '#0369A1', icon: 'Home' },
  { name: 'Makan & Minum', color: '#EA580C', icon: 'Utensils' },
  { name: 'Kebutuhan Rumah', color: '#0D9488', icon: 'ShoppingBasket' },
  { name: 'Transportasi', color: '#2563EB', icon: 'Car' },
  { name: 'Komunikasi & Internet', color: '#7C3AED', icon: 'Wifi' },
  { name: 'Kesehatan', color: '#DC2626', icon: 'HeartPulse' },
  { name: 'Perawatan Diri', color: '#DB2777', icon: 'Sparkles' },
  { name: 'Pribadi', color: '#4F46E5', icon: 'User' },
  { name: 'Pendidikan', color: '#0284C7', icon: 'BookOpen' },
  { name: 'Pekerjaan & Bisnis', color: '#0F766E', icon: 'Briefcase' },
  { name: 'Hiburan & Rekreasi', color: '#9333EA', icon: 'Gamepad2' },
  { name: 'Keluarga', color: '#D97706', icon: 'Users' },
  { name: 'Sosial & Berbagi', color: '#E11D48', icon: 'HandHeart' },
  { name: 'Pasangan', color: '#EC4899', icon: 'Heart' },
  { name: 'Hewan Peliharaan', color: '#65A30D', icon: 'PawPrint' },
  { name: 'Biaya Keuangan', color: '#475569', icon: 'Landmark' },
  { name: 'Belum Dikategorikan', color: '#64748B', icon: 'HelpCircle', systemKey: 'uncategorized' },
  { name: 'Lainnya', color: '#94A3B8', icon: 'Tag', systemKey: 'other' }
]

export const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Dukungan Keluarga', color: '#059669', icon: 'Users' },
  { name: 'Gaji', color: '#047857', icon: 'Wallet' },
  { name: 'Freelance', color: '#0284C7', icon: 'Laptop' },
  { name: 'Usaha & Bisnis', color: '#0D9488', icon: 'Store' },
  { name: 'Hadiah & THR', color: '#D97706', icon: 'Gift' },
  { name: 'Refund & Penggantian', color: '#2563EB', icon: 'RotateCcw' },
  { name: 'Hasil Investasi', color: '#7C3AED', icon: 'TrendingUp' },
  { name: 'Pemasukan Lainnya', color: '#64748B', icon: 'PlusCircle' },
  { name: 'Belum Dikategorikan', color: '#94A3B8', icon: 'HelpCircle', systemKey: 'uncategorized' }
]

export const DEFAULT_ACCOUNTS = [
  {
    name: 'Rekening Utama',
    type: 'bank',
    opening_balance: 0,
    include_in_available_balance: true,
    show_balance_on_dashboard: true
  },
  {
    name: 'Dompet Tunai',
    type: 'cash',
    opening_balance: 0,
    include_in_available_balance: true,
    show_balance_on_dashboard: true
  },
  {
    name: 'Dana Darurat',
    type: 'savings',
    opening_balance: 0,
    include_in_available_balance: false,
    show_balance_on_dashboard: false
  }
]

const createId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export async function seedInitialData(database) {
  const existingCategoryCount = await database.categories.count()
  const existingAccountCount = await database.accounts.count()
  const now = new Date().toISOString()

  if (existingCategoryCount === 0) {
    const categoriesToInsert = [
      ...DEFAULT_EXPENSE_CATEGORIES.map((cat) => ({
        id: createId(),
        name: cat.name,
        type: 'expense',
        parent_id: null,
        color: cat.color,
        icon: cat.icon,
        system_key: cat.systemKey || null,
        is_system: true,
        is_active: true,
        created_at: now
      })),
      ...DEFAULT_INCOME_CATEGORIES.map((cat) => ({
        id: createId(),
        name: cat.name,
        type: 'income',
        parent_id: null,
        color: cat.color,
        icon: cat.icon,
        system_key: cat.systemKey || null,
        is_system: true,
        is_active: true,
        created_at: now
      }))
    ]
    await database.categories.bulkAdd(categoriesToInsert)
  }

  if (existingAccountCount === 0) {
    const accountsToInsert = DEFAULT_ACCOUNTS.map((acc) => ({
      id: createId(),
      ...acc,
      is_active: true,
      created_at: now,
      updated_at: now
    }))
    await database.accounts.bulkAdd(accountsToInsert)
  }
}
