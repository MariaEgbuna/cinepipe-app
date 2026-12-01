import { useEffect } from 'react'

// While open, Escape or a tap outside the area closes a menu
export function useDismiss(open, area, close, trigger) {
  useEffect(() => {
    if (!open) return
    function onPointerDown(e) {
      if (!area.current.contains(e.target)) close()
    }
    function onKeyDown(e) {
      if (e.key !== 'Escape') return
      close()
      trigger.current.focus()
    }
    // also close when the keyboard moves on to something else
    function onFocusIn(e) {
      if (!area.current.contains(e.target)) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('focusin', onFocusIn)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('focusin', onFocusIn)
    }
  }, [open, area, close, trigger])
}
