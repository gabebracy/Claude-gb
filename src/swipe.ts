import { useEffect } from 'react'

export interface Swipe { x0: number; y0: number; x1: number; y1: number }

/** Width of the left-edge zone that can start an "open" swipe: a fifth of the screen, 40–80px.
 *  Wide enough for a thumb, and clear of the ~20px strip iOS reserves for its own back gesture. */
export const edgeZone = (screenWidth: number) => Math.min(80, Math.max(40, screenWidth * 0.2))

const MIN_DISTANCE = 56   // px the finger must travel
const MAX_SLOPE = 0.6     // |dy| may be at most 60% of |dx|, so vertical scrolling never triggers it

/** Decide what a finished touch means for the drawer. Pure, so it can be tested. */
export function classifySwipe(s: Swipe, open: boolean, screenWidth: number): 'open' | 'close' | null {
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0
  if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dy) > Math.abs(dx) * MAX_SLOPE) return null
  if (!open && dx > 0 && s.x0 <= edgeZone(screenWidth)) return 'open'
  if (open && dx < 0) return 'close'
  return null
}

const MOBILE = '(max-width: 760px)'
const isTextField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('textarea, input, [contenteditable="true"]')

/** Swipe right from the left edge to open the drawer; swipe left to close it. Mobile layout only. */
export function useDrawerSwipe(open: boolean, setOpen: (v: boolean) => void) {
  useEffect(() => {
    let start: { x: number; y: number } | null = null
    const onStart = (e: TouchEvent) => {
      // Single finger only, and never while dragging to select text in a field.
      start = e.touches.length === 1 && matchMedia(MOBILE).matches && !isTextField(e.target)
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
    }
    const onEnd = (e: TouchEvent) => {
      if (!start) return
      const t = e.changedTouches[0]
      const r = classifySwipe({ x0: start.x, y0: start.y, x1: t.clientX, y1: t.clientY }, open, innerWidth)
      start = null
      if (r === 'open') setOpen(true)
      else if (r === 'close') setOpen(false)
    }
    const onCancel = () => { start = null }
    addEventListener('touchstart', onStart, { passive: true })
    addEventListener('touchend', onEnd, { passive: true })
    addEventListener('touchcancel', onCancel, { passive: true })
    return () => { removeEventListener('touchstart', onStart); removeEventListener('touchend', onEnd); removeEventListener('touchcancel', onCancel) }
  }, [open, setOpen])
}
