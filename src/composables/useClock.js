import { ref, computed } from 'vue'
import { getJakartaDateInput } from '../utils/format.js'

const todayDate = ref(getJakartaDateInput().slice(0, 10))
const currentMonthKey = computed(() => todayDate.value.slice(0, 7))

let watchersAttached = false
let midnightTimer = null

const msUntilNextJakartaMidnight = () => {
  const now = new Date()
  const nowParts = getJakartaDateInput(now)
  const datePart = nowParts.slice(0, 10)
  const currentMidnightMs = new Date(`${datePart}T00:00:00+07:00`).getTime()
  const nextMidnightMs = currentMidnightMs + 24 * 60 * 60 * 1000
  return Math.max(1000, nextMidnightMs - now.getTime() + 5000)
}

const scheduleMidnightRefresh = () => {
  if (typeof window === 'undefined') return
  if (midnightTimer) clearTimeout(midnightTimer)
  midnightTimer = setTimeout(() => {
    refreshClock()
    scheduleMidnightRefresh()
  }, msUntilNextJakartaMidnight())
}

export function refreshClock() {
  todayDate.value = getJakartaDateInput().slice(0, 10)
}

export function initClockWatchers() {
  refreshClock()
  scheduleMidnightRefresh()
  if (watchersAttached || typeof window === 'undefined') return
  watchersAttached = true

  window.addEventListener('focus', () => {
    refreshClock()
    scheduleMidnightRefresh()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshClock()
      scheduleMidnightRefresh()
    }
  })
}

export function useClock() {
  return {
    todayDate,
    currentMonthKey,
    refreshClock,
    initClockWatchers
  }
}
