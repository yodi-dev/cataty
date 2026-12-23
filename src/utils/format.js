import { ref } from 'vue'

const COMPACT_CURRENCY_STORAGE_KEY = 'cataty_compact_currency'
const HIDE_RP_STORAGE_KEY = 'cataty_hide_rp_symbol'

const readBoolPref = (key, fallback = false) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const saved = window.localStorage.getItem(key)
    return saved === null ? fallback : saved === 'true'
  } catch {
    return fallback
  }
}

const writeBoolPref = (key, val) => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, String(Boolean(val)))
    }
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
}

export const compactCurrency = ref(readBoolPref(COMPACT_CURRENCY_STORAGE_KEY, false))
export const hideRpSymbol = ref(readBoolPref(HIDE_RP_STORAGE_KEY, false))

export function setCompactCurrency(val) {
  compactCurrency.value = Boolean(val)
  writeBoolPref(COMPACT_CURRENCY_STORAGE_KEY, compactCurrency.value)
}

export function setHideRpSymbol(val) {
  hideRpSymbol.value = Boolean(val)
  writeBoolPref(HIDE_RP_STORAGE_KEY, hideRpSymbol.value)
}

const formatDecimalId = (val, maxDecimals) =>
  val.toFixed(maxDecimals).replace(/\.?0+$/, '').replace('.', ',')

const formatCompactAbs = (absNum) => {
  if (absNum < 1000) return String(absNum)
  if (absNum < 1_000_000) {
    const k = Math.round(absNum / 100) / 10
    if (k >= 1000) return '1jt'
    return `${formatDecimalId(k, 1)}k`
  }
  if (absNum < 1_000_000_000) {
    const jt = Math.round(absNum / 10_000) / 100
    if (jt >= 1000) return '1M'
    return `${formatDecimalId(jt, 2)}jt`
  }
  const m = Math.round(absNum / 10_000_000) / 100
  return `${formatDecimalId(m, 2)}M`
}

export function formatRupiah(
  amount,
  { withSign = false, noCompact = false, showRp = false } = {}
) {
  const num = Number.isFinite(Number(amount)) ? Math.trunc(Number(amount)) : 0
  const absNum = Math.abs(num)
  const useCompact = !noCompact && compactCurrency.value
  const useHideRp = !showRp && hideRpSymbol.value

  let formatted
  if (useCompact) {
    const compactText = formatCompactAbs(absNum)
    formatted = useHideRp ? compactText : `Rp\u00A0${compactText}`
  } else if (useHideRp) {
    formatted = new Intl.NumberFormat('id-ID', {
      maximumFractionDigits: 0
    }).format(absNum)
  } else {
    formatted = new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(absNum)
  }

  if (num < 0) return `-${formatted}`
  if (withSign && num > 0) return `+${formatted}`
  return formatted
}

export function getJakartaNowISO() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(now)

  const get = (type) => parts.find((p) => p.type === type)?.value || '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+07:00`
}

export function getJakartaDateInput(date = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).formatToParts(date)

  const get = (type) => parts.find((p) => p.type === type)?.value || '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

export function getMonthKey(dateStr) {
  if (!dateStr) return getJakartaDateInput().slice(0, 7)
  return String(dateStr).slice(0, 7)
}

export function getMonthEndDate(monthKey) {
  const safeKey = String(monthKey || getMonthKey()).slice(0, 7)
  const match = /^(\d{4})-(\d{2})$/.exec(safeKey)
  if (!match) return `${safeKey}-28`
  const y = Number(match[1])
  const m = Number(match[2])
  if (!y || m < 1 || m > 12) return `${safeKey}-28`
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return `${safeKey}-${String(lastDay).padStart(2, '0')}`
}

const BULAN_SINGKAT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des'
]

export function formatBulanSingkat(monthKey) {
  const parts = String(monthKey || '').split('-')
  const m = Number(parts[1])
  if (!m || m < 1 || m > 12) return String(monthKey || '')
  return BULAN_SINGKAT_ID[m - 1]
}

export function formatTanggalSingkat(dateStr) {
  if (!dateStr) return '-'
  const raw = String(dateStr).trim()
  let parseTarget = raw
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    parseTarget = `${raw}T00:00:00+07:00`
  } else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    parseTarget = `${raw}+07:00`
  }
  const date = new Date(parseTarget)
  if (Number.isNaN(date.getTime())) return raw
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date)
}

export function formatTanggalPendekHari(dateStr) {
  if (!dateStr) return '-'
  const raw = String(dateStr).trim().slice(0, 10)
  const date = new Date(`${raw}T00:00:00+07:00`)
  if (Number.isNaN(date.getTime())) return raw
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: '2-digit'
  }).formatToParts(date)
  const get = (t) => (parts.find((p) => p.type === t)?.value || '').replace(/\.$/, '')
  return `${get('weekday')}, ${get('day')} ${get('month')} ${get('year')}`
}

const BULAN_PANJANG_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
]

export function formatBulanTahun(monthKey) {
  const parts = String(monthKey || '').split('-')
  const y = parts[0]
  const m = Number(parts[1])
  if (!y || !m || m < 1 || m > 12) return String(monthKey || '')
  return `${BULAN_PANJANG_ID[m - 1]} ${y}`
}

export function shiftIsoDate(dateStr, deltaDays) {
  const raw = String(dateStr || '').slice(0, 10)
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (!match) return raw
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays))
  return d.toISOString().slice(0, 10)
}

export function shiftMonthKey(monthKey, deltaMonths) {
  const raw = String(monthKey || '').slice(0, 7)
  const match = /^(\d{4})-(\d{2})$/.exec(raw)
  if (!match) return raw
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1 + deltaMonths, 1))
  return d.toISOString().slice(0, 7)
}

export function normalizeTitle(title) {
  return String(title || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}
