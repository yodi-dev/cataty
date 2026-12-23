import { ref } from 'vue'

export const THEME_STORAGE_KEY = 'cataty_theme'

export const THEMES = [
  { id: 'samudra', label: 'Samudra', description: 'Biru tenang', primary: '#0A4D7A', canvas: '#F2F7FB' },
  { id: 'sakura', label: 'Sakura', description: 'Pink lembut', primary: '#A6265C', canvas: '#FDF3F7' },
  { id: 'rimba', label: 'Rimba', description: 'Hijau adem', primary: '#115E52', canvas: '#F1F8F6' },
  { id: 'lavender', label: 'Lavender', description: 'Ungu modern', primary: '#543B94', canvas: '#F5F3FC' },
  { id: 'grafit', label: 'Grafit', description: 'Monokrom rapi', primary: '#1F2937', canvas: '#F4F5F7' },
  { id: 'malam', label: 'Malam', description: 'Mode gelap', primary: '#1A5685', canvas: '#0B1420', isDark: true }
]

export const THEME_COLOR_MAP = {
  samudra: '#F2F7FB',
  sakura: '#FDF3F7',
  rimba: '#F1F8F6',
  lavender: '#F5F3FC',
  grafit: '#F4F5F7',
  malam: '#0B1420'
}

export function getSavedTheme() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'samudra'
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved && saved in THEME_COLOR_MAP ? saved : 'samudra'
  } catch {
    return 'samudra'
  }
}

export const currentTheme = ref(getSavedTheme())

export function applyTheme(themeId) {
  const validId = themeId && themeId in THEME_COLOR_MAP ? themeId : 'samudra'
  currentTheme.value = validId

  try {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', validId)
      const metaTheme = document.querySelector('meta[name="theme-color"]')
      if (metaTheme) {
        metaTheme.setAttribute('content', THEME_COLOR_MAP[validId])
      }
    }
  } catch {
    // Abaikan jika DOM tidak tersedia
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, validId)
    }
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }

  return validId
}

export function getThemeOption(themeId = currentTheme.value) {
  return THEMES.find((t) => t.id === themeId) || THEMES[0]
}
