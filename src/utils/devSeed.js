import { shiftIsoDate } from './format.js'

/**
 * Mengisi data contoh realistis untuk pratinjau lokal (hanya dipanggil di mode dev).
 * Menggunakan aksi store resmi sehingga integritas ledger & saldo akun tetap akurat.
 */
export async function seedDevSampleData(store, todayDate) {
  const existingTx = store.transactions.value.filter((t) => !t.deleted_at)
  if (existingTx.length > 0) {
    return { added: 0, skipped: true }
  }

  let accounts = store.accounts.value.filter((a) => a.is_active)
  const ensureAccount = async (name, type, opening_balance, include_in_available_balance = true) => {
    const found = accounts.find((a) => a.name.toLowerCase() === name.toLowerCase())
    if (found) return found
    const created = await store.createAccount({
      name,
      type,
      opening_balance,
      include_in_available_balance
    })
    accounts = [...accounts, created]
    return created
  }

  const bca = await ensureAccount('BCA Utama', 'bank', 4250000, true)
  const tunai = await ensureAccount('Dompet Tunai', 'cash', 350000, true)
  const gopay = await ensureAccount('GoPay', 'ewallet', 185000, true)
  await ensureAccount('Tabungan Emas', 'savings', 3500000, false)

  const cats = store.categories.value.filter((c) => c.is_active)
  const pickCat = (type, keywords) => {
    const pool = cats.filter((c) => c.type === type)
    for (const kw of keywords) {
      const hit = pool.find((c) => c.name.toLowerCase().includes(kw))
      if (hit) return hit
    }
    return pool[0]
  }

  const catMakan = pickCat('expense', ['makan', 'minum', 'konsumsi'])
  const catBelanja = pickCat('expense', ['belanja', 'kebutuhan', 'rumah'])
  const catTransport = pickCat('expense', ['transport', 'bensin', 'parkir'])
  const catGaji = pickCat('income', ['gaji', 'freelance', 'bonus', 'pemasukan'])

  const yesterday = shiftIsoDate(todayDate, -1)

  const samples = [
    {
      type: 'income',
      title: 'Bonus Proyek Desain',
      transaction_date: `${todayDate}T09:15`,
      account_id: bca.id,
      note: 'Pembayaran termin akhir dari klien',
      items: [{ description: 'Desain landing page', category_id: catGaji.id, amount: 750000 }]
    },
    {
      type: 'expense',
      title: 'Kopi Susu Pagi',
      transaction_date: `${todayDate}T08:30`,
      account_id: gopay.id,
      items: [{ description: 'Es kopi susu gula aren', category_id: catMakan.id, amount: 22000 }]
    },
    {
      type: 'expense',
      title: 'Belanja Harian Minimarket',
      transaction_date: `${todayDate}T12:40`,
      account_id: tunai.id,
      note: 'Stok mingguan',
      items: [
        { description: 'Beras 2kg & telur', category_id: catBelanja.id, amount: 68000 },
        { description: 'Air mineral & roti', category_id: catMakan.id, amount: 27000 }
      ]
    },
    {
      type: 'transfer',
      title: 'Top Up GoPay',
      transaction_date: `${todayDate}T14:10`,
      from_account_id: bca.id,
      to_account_id: gopay.id,
      total_amount: 100000,
      note: 'Buat makan & ojek minggu ini'
    },
    {
      type: 'expense',
      title: 'Parkir & Bensin Motor',
      transaction_date: `${todayDate}T17:20`,
      account_id: tunai.id,
      items: [{ description: 'Pertalite 2L', category_id: catTransport.id, amount: 25000 }]
    },
    {
      type: 'expense',
      title: 'Makan Malam Bersama',
      transaction_date: `${yesterday}T19:30`,
      account_id: bca.id,
      items: [{ description: 'Nasi goreng & teh hangat', category_id: catMakan.id, amount: 54000 }]
    }
  ]

  for (const tx of samples) {
    await store.createTransaction(tx)
  }

  return { added: samples.length, skipped: false }
}
