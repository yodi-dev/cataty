import { watch, onUnmounted } from 'vue'

let openModalCount = 0
const modalStack = []
let globalListenerAttached = false

const handleGlobalKeyDown = (event) => {
  if (modalStack.length === 0) return
  const topModal = modalStack[modalStack.length - 1]
  if (event.key === 'Escape') {
    event.preventDefault()
    topModal.onClose?.()
    return
  }
  if (event.key === 'Tab' && topModal.containerRef?.value) {
    const container = topModal.containerRef.value
    const focusables = [...container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter((el) => el.offsetParent !== null || el === document.activeElement)
    if (focusables.length === 0) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

const syncGlobalListener = () => {
  if (typeof window === 'undefined') return
  if (modalStack.length > 0 && !globalListenerAttached) {
    window.addEventListener('keydown', handleGlobalKeyDown)
    globalListenerAttached = true
  } else if (modalStack.length === 0 && globalListenerAttached) {
    window.removeEventListener('keydown', handleGlobalKeyDown)
    globalListenerAttached = false
  }
}

export function useModalBehavior(isOpenGetter, onClose, { containerRef = null, restoreFocus = true } = {}) {
  const entry = { onClose, containerRef }
  let isActive = false
  let previouslyFocused = null

  const deactivate = () => {
    if (!isActive) return
    isActive = false
    const idx = modalStack.lastIndexOf(entry)
    if (idx !== -1) modalStack.splice(idx, 1)
    syncGlobalListener()

    openModalCount = Math.max(0, openModalCount - 1)
    if (typeof document !== 'undefined' && openModalCount === 0) {
      document.body.style.overflow = ''
    }

    if (restoreFocus && previouslyFocused && typeof previouslyFocused.focus === 'function') {
      try {
        previouslyFocused.focus()
      } catch {
        // Elemen mungkin sudah dilepas dari DOM
      }
    }
    previouslyFocused = null
  }

  const activate = () => {
    if (isActive) return
    isActive = true
    if (typeof document !== 'undefined') {
      previouslyFocused = document.activeElement
      openModalCount += 1
      document.body.style.overflow = 'hidden'
    }
    modalStack.push(entry)
    syncGlobalListener()
  }

  watch(
    isOpenGetter,
    (isOpen) => {
      if (isOpen) activate()
      else deactivate()
    },
    { immediate: true }
  )

  onUnmounted(deactivate)
}
