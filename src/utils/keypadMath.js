export const MAX_KEYPAD_DIGITS = 15

const BINARY_OPS = new Set(['+', '-', '*', '/'])
const OP_DISPLAY_MAP = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷'
}

const MAX_SAFE_MAGNITUDE = 999999999999999

export function hasPendingOperator(expr = '') {
  const s = String(expr || '')
  for (let i = 1; i < s.length; i += 1) {
    if (BINARY_OPS.has(s[i])) return true
  }
  return false
}

function splitLeadingSign(expr) {
  const s = String(expr || '')
  if (s.startsWith('-')) {
    return { leadingSign: '-', rest: s.slice(1) }
  }
  return { leadingSign: '', rest: s }
}

function findLastBinaryOpIndex(expr) {
  const s = String(expr || '')
  for (let i = s.length - 1; i >= 1; i -= 1) {
    if (BINARY_OPS.has(s[i])) return i
  }
  return -1
}

export function formatKeypadExpression(expr = '') {
  const s = String(expr || '')
  if (!s) return ''
  if (s === '-') return '-'

  const { leadingSign, rest } = splitLeadingSign(s)
  const formatter = new Intl.NumberFormat('id-ID')
  let out = leadingSign
  let numBuf = ''

  const flushNum = () => {
    if (!numBuf) return
    const n = Number(numBuf)
    out += Number.isFinite(n) ? formatter.format(n) : numBuf
    numBuf = ''
  }

  for (let i = 0; i < rest.length; i += 1) {
    const ch = rest[i]
    if (BINARY_OPS.has(ch)) {
      flushNum()
      out += ` ${OP_DISPLAY_MAP[ch]} `
    } else if (ch >= '0' && ch <= '9') {
      numBuf += ch
    }
  }
  flushNum()
  return out.trimEnd()
}

export function evaluateKeypadExpression(expr = '', { allowNegative = false } = {}) {
  let s = String(expr || '').trim()
  if (!s || s === '-') {
    return { ok: true, value: 0 }
  }

  // Potong operator biner di ujung jika user belum mengetik operand kanan
  while (s.length > 1 && BINARY_OPS.has(s[s.length - 1])) {
    s = s.slice(0, -1)
  }
  if (!s || s === '-') {
    return { ok: true, value: 0 }
  }

  const tokens = []
  let i = 0
  if (s[0] === '-') {
    i = 1
  }
  let numStr = s[0] === '-' ? '-' : ''

  for (; i < s.length; i += 1) {
    const ch = s[i]
    if (BINARY_OPS.has(ch)) {
      if (!numStr || numStr === '-') {
        return { ok: false, error: 'Ekspresi tidak valid', value: null }
      }
      tokens.push(Number(numStr))
      tokens.push(ch)
      numStr = ''
    } else if (ch >= '0' && ch <= '9') {
      numStr += ch
    }
  }
  if (numStr && numStr !== '-') {
    tokens.push(Number(numStr))
  }

  if (tokens.length === 0) {
    return { ok: true, value: 0 }
  }

  // Pass 1: Perkalian & Pembagian
  const pass1 = [tokens[0]]
  for (let t = 1; t < tokens.length; t += 2) {
    const op = tokens[t]
    const rhs = tokens[t + 1]
    if (op === '*') {
      pass1[pass1.length - 1] = pass1[pass1.length - 1] * rhs
    } else if (op === '/') {
      if (rhs === 0) {
        return { ok: false, error: 'Tidak bisa dibagi 0', value: null }
      }
      pass1[pass1.length - 1] = pass1[pass1.length - 1] / rhs
    } else {
      pass1.push(op, rhs)
    }
  }

  // Pass 2: Penjumlahan & Pengurangan
  let result = pass1[0]
  for (let t = 1; t < pass1.length; t += 2) {
    const op = pass1[t]
    const rhs = pass1[t + 1]
    if (op === '+') result += rhs
    else if (op === '-') result -= rhs
  }

  result = Math.round(result)
  if (!Number.isFinite(result) || Math.abs(result) > MAX_SAFE_MAGNITUDE) {
    return { ok: false, error: 'Nominal terlalu besar', value: null }
  }

  if (!allowNegative && result < 0) {
    result = 0
  }

  return { ok: true, value: Object.is(result, -0) ? 0 : result }
}

export function applyKeypadKey(
  expr = '',
  key,
  { allowNegative = false, maxDigits = MAX_KEYPAD_DIGITS } = {}
) {
  const s = String(expr || '')

  if (key === 'C') return ''
  if (key === 'BACKSPACE') return s.slice(0, -1)

  if (BINARY_OPS.has(key)) {
    if (s === '') {
      return allowNegative && key === '-' ? '-' : ''
    }
    if (s === '-') {
      return key === '+' ? '' : '-'
    }
    const lastCh = s[s.length - 1]
    if (BINARY_OPS.has(lastCh)) {
      return `${s.slice(0, -1)}${key}`
    }
    return `${s}${key}`
  }

  if (/^(?:\d|00|000)$/.test(String(key))) {
    const lastOpIdx = findLastBinaryOpIndex(s)
    let prefix = ''
    let operand = ''

    if (lastOpIdx !== -1) {
      prefix = s.slice(0, lastOpIdx + 1)
      operand = s.slice(lastOpIdx + 1)
    } else if (s.startsWith('-')) {
      prefix = '-'
      operand = s.slice(1)
    } else {
      operand = s
    }

    if (operand === '' || operand === '0') {
      if (key === '0' || key === '00' || key === '000') {
        return `${prefix}0`
      }
      return `${prefix}${key}`
    }

    const remaining = maxDigits - operand.length
    if (remaining <= 0) return s
    const toAppend = String(key).slice(0, remaining)
    return `${prefix}${operand}${toAppend}`
  }

  return s
}
