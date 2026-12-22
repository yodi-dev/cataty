/**
 * Mendeteksi gesture swipe horizontal antar tab utama dengan guard ketat
 * agar tidak bentrok dengan edge-swipe iOS, scroll vertikal miring, input, atau modal.
 */
export function useTabSwipe({
  tabOrder,
  getActiveTab,
  onSwitchTab,
  isDisabled = () => false,
  edgeMarginPx = 28,
  minDistancePx = 72,
  ratio = 1.8,
  maxDurationMs = 550
}) {
  let tracking = false
  let startX = 0
  let startY = 0
  let startTime = 0

  const hasScrollableXAncestor = (el) => {
    let cur = el
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.scrollWidth > cur.clientWidth + 4) {
        const style = typeof window.getComputedStyle === 'function'
          ? window.getComputedStyle(cur)
          : null
        const ox = style?.overflowX || ''
        if (ox === 'auto' || ox === 'scroll') return true
      }
      cur = cur.parentElement
    }
    return false
  }

  const isIgnoredTarget = (target) => {
    if (!target || typeof target.closest !== 'function') return false
    if (
      target.closest(
        'input, select, textarea, [contenteditable="true"], [role="dialog"], [data-no-swipe]'
      )
    ) {
      return true
    }
    return hasScrollableXAncestor(target)
  }

  const handleTouchStart = (e) => {
    tracking = false
    if (isDisabled()) return
    if (!e?.touches || e.touches.length !== 1) return

    const touch = e.touches[0]
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 375
    if (touch.clientX <= edgeMarginPx || touch.clientX >= viewportW - edgeMarginPx) return
    if (isIgnoredTarget(e.target)) return

    tracking = true
    startX = touch.clientX
    startY = touch.clientY
    startTime = Date.now()
  }

  const handleTouchEnd = (e) => {
    if (!tracking) return
    tracking = false
    if (isDisabled()) return
    if (!e?.changedTouches || e.changedTouches.length !== 1) return

    const elapsed = Date.now() - startTime
    if (elapsed > maxDurationMs) return

    const touch = e.changedTouches[0]
    const dx = touch.clientX - startX
    const dy = touch.clientY - startY

    if (Math.abs(dx) < minDistancePx) return
    if (Math.abs(dx) <= Math.abs(dy) * ratio) return

    const currentIdx = tabOrder.indexOf(getActiveTab())
    if (currentIdx === -1) return

    // Swipe kiri (dx < 0) -> tab berikutnya; swipe kanan (dx > 0) -> tab sebelumnya
    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1
    if (nextIdx < 0 || nextIdx >= tabOrder.length) return

    onSwitchTab(tabOrder[nextIdx], dx < 0 ? 'left' : 'right')
  }

  const handleTouchCancel = () => {
    tracking = false
  }

  const attach = (el) => {
    if (!el || typeof el.addEventListener !== 'function') return () => {}
    el.addEventListener('touchstart', handleTouchStart, { passive: true })
    el.addEventListener('touchend', handleTouchEnd, { passive: true })
    el.addEventListener('touchcancel', handleTouchCancel, { passive: true })
    return () => {
      el.removeEventListener('touchstart', handleTouchStart)
      el.removeEventListener('touchend', handleTouchEnd)
      el.removeEventListener('touchcancel', handleTouchCancel)
    }
  }

  return { attach, handleTouchStart, handleTouchEnd, handleTouchCancel }
}
