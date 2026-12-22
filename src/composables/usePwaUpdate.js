import { ref } from 'vue'

const AUTO_CHECK_INTERVAL_MS = 5 * 60 * 1000

const needRefresh = ref(false)
const isCheckingUpdate = ref(false)
const isApplyingUpdate = ref(false)

let updateSWFn = null
let swRegistration = null
let initialized = false
let lastAutoCheckAt = 0

export function usePwaUpdate() {
  const initPwaUpdate = async () => {
    if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return
    }
    if (import.meta.env.MODE === 'test' || !import.meta.env.PROD) {
      return
    }
    initialized = true

    try {
      const { registerSW } = await import('virtual:pwa-register')
      updateSWFn = registerSW({
        immediate: true,
        onNeedRefresh() {
          needRefresh.value = true
        },
        onRegisteredSW(_swUrl, registration) {
          swRegistration = registration || null
          if (!registration) return

          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'visible') return
            if (!navigator.onLine) return
            if (Date.now() - lastAutoCheckAt < AUTO_CHECK_INTERVAL_MS) return
            lastAutoCheckAt = Date.now()
            registration.update().catch(() => {})
          })
        }
      })
    } catch {
      initialized = false
    }
  }

  const checkForUpdate = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return 'offline'
    }
    if (needRefresh.value) {
      return 'update-available'
    }
    if (!swRegistration || typeof swRegistration.update !== 'function') {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          swRegistration = (await navigator.serviceWorker.getRegistration()) || null
        } catch {
          return 'unsupported'
        }
      }
      if (!swRegistration) return 'unsupported'
    }

    isCheckingUpdate.value = true
    try {
      lastAutoCheckAt = Date.now()
      await swRegistration.update()
      // Beri waktu singkat bagi SW baru masuk status waiting/installing
      await new Promise((resolve) => setTimeout(resolve, 600))
      if (needRefresh.value || swRegistration.waiting) {
        needRefresh.value = true
        return 'update-available'
      }
      return 'up-to-date'
    } catch {
      return 'error'
    } finally {
      isCheckingUpdate.value = false
    }
  }

  const applyUpdate = async () => {
    if (isApplyingUpdate.value) return
    isApplyingUpdate.value = true
    try {
      if (typeof updateSWFn === 'function') {
        await updateSWFn(true)
      } else if (typeof window !== 'undefined') {
        window.location.reload()
      }
    } catch {
      isApplyingUpdate.value = false
    }
  }

  const dismissUpdate = () => {
    needRefresh.value = false
  }

  return {
    needRefresh,
    isCheckingUpdate,
    isApplyingUpdate,
    initPwaUpdate,
    checkForUpdate,
    applyUpdate,
    dismissUpdate
  }
}
