import { describe, it, expect, beforeEach } from 'vitest'
import {
  THEME_STORAGE_KEY,
  THEMES,
  THEME_COLOR_MAP,
  currentTheme,
  getSavedTheme,
  applyTheme,
  getThemeOption
} from '../utils/theme'

describe('theme utilities', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
    let meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'theme-color')
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', '#F2F7FB')
    applyTheme('samudra')
  })

  it('provides all 6 expected themes with matching theme-color map', () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      'samudra',
      'sakura',
      'rimba',
      'lavender',
      'grafit',
      'malam'
    ])
    for (const theme of THEMES) {
      expect(THEME_COLOR_MAP[theme.id]).toBe(theme.canvas)
    }
  })

  it('applies valid theme to html data-theme, localStorage, reactive ref, and meta theme-color', () => {
    const result = applyTheme('malam')
    expect(result).toBe('malam')
    expect(currentTheme.value).toBe('malam')
    expect(document.documentElement.getAttribute('data-theme')).toBe('malam')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('malam')
    expect(document.querySelector('meta[name="theme-color"]').getAttribute('content')).toBe('#0B1420')
  })

  it('falls back to samudra when applying an invalid theme', () => {
    applyTheme('sakura')
    const result = applyTheme('tidak-ada')
    expect(result).toBe('samudra')
    expect(currentTheme.value).toBe('samudra')
    expect(document.documentElement.getAttribute('data-theme')).toBe('samudra')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('samudra')
    expect(document.querySelector('meta[name="theme-color"]').getAttribute('content')).toBe('#F2F7FB')
  })

  it('reads saved theme from localStorage and falls back safely on invalid values', () => {
    expect(getSavedTheme()).toBe('samudra')

    window.localStorage.setItem(THEME_STORAGE_KEY, 'rimba')
    expect(getSavedTheme()).toBe('rimba')

    window.localStorage.setItem(THEME_STORAGE_KEY, 'ngawur')
    expect(getSavedTheme()).toBe('samudra')
  })

  it('returns matching theme metadata via getThemeOption', () => {
    applyTheme('lavender')
    expect(getThemeOption().label).toBe('Lavender')
    expect(getThemeOption('malam').isDark).toBe(true)
    expect(getThemeOption('unknown').id).toBe('samudra')
  })
})
