import { ref, computed } from 'vue'
import { getJakartaDateInput } from '../utils/format.js'

const todayDate = ref(getJakartaDateInput().slice(0, 10))
const currentMonthKey = computed(() => todayDate.value.slice(0, 7))

let watchersAttached = false

export function refreshClock() {
  todayDate.value = getJakartaDateInput().slice(0, 10)
}

export function initClockWatchers() {
  refreshClock()
  if (watchersAttached || typeof window === 'undefined') return
  watchersAttached = true

  window.addEventListener('focus', refreshClock)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshClock()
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
