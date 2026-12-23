import { ref } from 'vue'

const AUTO_CHECK_INTERVAL_MS = 5 * 60 * 1000

const needRefresh = ref(false)
const isCheckingUpdate = ref(false)
const isApplyingUpdate = ref(false)

let swRegistration = null
let initialized = false
let lastAutoCheckAt = 0

const forceFreshNavigate = () => {
  if (typeof window === 'undefined') return
  const nextUrl = `${window.location.pathname}?_r=${Date.now()}`
  window.location.replace(nextUrl)
}

export function usePwaUpdate() {
  const initPwaUpdate = async () => {
    if (typeof window !== 'undefined' && window.location.search.includes('_r=')) {
      try {
        const params = new URLSearchParams(window.location.search)
        params.delete('_r')
        const cleanSearch = params.toString()
        const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`
        window.history.replaceState(null, '', cleanUrl)
      } catch {
        // Abaikan jika replaceState tidak tersedia
      }
    }

    if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return
    }
    if (import.meta.env.MODE === 'test' || !import.meta.env.PROD) {
      return
    }
    initialized = true

    try {
      const { registerSW } = await import('virtual:pwa-register')
      registerSW({
        immediate: true,
        onNeedRefresh() {
          needRefresh.value = true
        },
        onRegisteredSW(_swUrl, registration) {
          swRegistration = registration || null
          if (!registration) return

          if (registration.waiting) {
            needRefresh.value = true
          }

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
    if (isApplyingUpdate.value || typeof window === 'undefined') return
    isApplyingUpdate.value = true
    try {
      if (!('serviceWorker' in navigator)) {
        forceFreshNavigate()
        return
      }

      const reg = swRegistration || (await navigator.serviceWorker.getRegistration())
      const waiting = reg?.waiting
      if (!waiting) {
        forceFreshNavigate()
        return
      }

      // Gunakan cache-busting navigate hanya setelah SW baru benar-benar aktif
      // agar iOS Safari PWA tidak memuat index.html lama sebelum aktivasi selesai.
      let navigated = false
      const doNavigate = () => {
        if (navigated) return
        navigated = true
        forceFreshNavigate()
      }

      navigator.serviceWorker.addEventListener('controllerchange', doNavigate, { once: true })
      waiting.addEventListener('statechange', () => {
        if (waiting.state === 'activated') {
          doNavigate()
        }
      })
      waiting.postMessage({ type: 'SKIP_WAITING' })

      // Fallback pengaman lebih longgar untuk iOS WebKit saat aktivasi SW lambat
      setTimeout(doNavigate, 4000)
    } catch {
      isApplyingUpdate.value = false
      forceFreshNavigate()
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
