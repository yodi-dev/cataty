export function formatRupiah(amount, { withSign = false } = {}) {
  const num = Number.isFinite(Number(amount)) ? Math.trunc(Number(amount)) : 0
  const absFormatted = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Math.abs(num))

  if (num < 0) return `-${absFormatted}`
  if (withSign && num > 0) return `+${absFormatted}`
  return absFormatted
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
