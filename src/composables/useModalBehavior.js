import { watch, onUnmounted } from 'vue'

export function useModalBehavior(isOpenGetter, onClose) {
  let listenerAttached = false

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      onClose?.()
    }
  }

  const cleanup = () => {
    if (listenerAttached && typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleKeyDown)
      listenerAttached = false
    }
    if (typeof document !== 'undefined') {
      document.body.style.overflow = ''
    }
  }

  watch(
    isOpenGetter,
    (isOpen) => {
      if (isOpen) {
        if (!listenerAttached && typeof window !== 'undefined') {
          window.addEventListener('keydown', handleKeyDown)
          listenerAttached = true
        }
        if (typeof document !== 'undefined') {
          document.body.style.overflow = 'hidden'
        }
      } else {
        cleanup()
      }
    },
    { immediate: true }
  )

  onUnmounted(cleanup)
}
