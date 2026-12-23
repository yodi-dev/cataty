import { describe, it, expect, beforeEach } from 'vitest'
import {
  formatRupiah,
  setCompactCurrency,
  setHideRpSymbol
} from '../utils/format.js'

describe('formatRupiah (mode ringkas k/jt/M & hide Rp)', () => {
  beforeEach(() => {
    setCompactCurrency(false)
    setHideRpSymbol(false)
  })

  it('mode penuh + tampil Rp (default)', () => {
    expect(formatRupiah(0)).toMatch(/Rp\s0/)
    expect(formatRupiah(12500)).toMatch(/Rp\s12\.500/)
    expect(formatRupiah(-12500)).toMatch(/-Rp\s12\.500/)
    expect(formatRupiah(25000, { withSign: true })).toMatch(/\+Rp\s25\.000/)
    expect(formatRupiah(1250000)).toMatch(/Rp\s1\.250\.000/)
  })

  it('mode penuh + sembunyikan Rp', () => {
    setHideRpSymbol(true)
    expect(formatRupiah(0)).toBe('0')
    expect(formatRupiah(12500)).toBe('12.500')
    expect(formatRupiah(-12500)).toBe('-12.500')
    expect(formatRupiah(1250000, { withSign: true })).toBe('+1.250.000')
  })

  it('mode ringkas k/jt/M + tampil Rp', () => {
    setCompactCurrency(true)
    expect(formatRupiah(0)).toBe('Rp\u00A00')
    expect(formatRupiah(500)).toBe('Rp\u00A0500')
    expect(formatRupiah(1000)).toBe('Rp\u00A01k')
    expect(formatRupiah(12500)).toBe('Rp\u00A012,5k')
    expect(formatRupiah(25000)).toBe('Rp\u00A025k')
    expect(formatRupiah(999950)).toBe('Rp\u00A01jt')
    expect(formatRupiah(1500000)).toBe('Rp\u00A01,5jt')
    expect(formatRupiah(1250000)).toBe('Rp\u00A01,25jt')
    expect(formatRupiah(999999000)).toBe('Rp\u00A01M')
    expect(formatRupiah(1250000000)).toBe('Rp\u00A01,25M')
  })

  it('mode ringkas k/jt/M + sembunyikan Rp', () => {
    setCompactCurrency(true)
    setHideRpSymbol(true)
    expect(formatRupiah(500)).toBe('500')
    expect(formatRupiah(12500)).toBe('12,5k')
    expect(formatRupiah(-25000)).toBe('-25k')
    expect(formatRupiah(1500000, { withSign: true })).toBe('+1,5jt')
    expect(formatRupiah(1250000)).toBe('1,25jt')
  })

  it('noCompact menjaga angka penuh tapi tetap mengikuti hideRp; showRp memaksa awalan Rp', () => {
    setCompactCurrency(true)
    setHideRpSymbol(true)
    expect(formatRupiah(1250000, { noCompact: true })).toBe('1.250.000')
    expect(formatRupiah(1250000, { noCompact: true, showRp: true })).toMatch(/Rp\s1\.250\.000/)
  })
})
