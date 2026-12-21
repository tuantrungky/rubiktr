import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export interface UseCubeFullscreenResult {
  isFullscreen: boolean
  usesNativeFullscreen: boolean
  enterFullscreen: () => void
  exitFullscreen: () => void
  toggleFullscreen: () => void
}

/**
 * Fullscreen cho khung khối Rubik:
 * - Chế độ chính là CSS viewport-full (hoạt động ổn định trên iPhone Safari).
 * - Progressive enhancement bằng Element Fullscreen API khi trình duyệt hỗ trợ.
 */
export function useCubeFullscreen(
  containerRef: RefObject<HTMLElement | null>,
  restoreFocusRef?: RefObject<HTMLElement | null>,
): UseCubeFullscreenResult {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [usesNativeFullscreen, setUsesNativeFullscreen] = useState(false)
  const nativeActiveRef = useRef(false)
  const prevOverflowRef = useRef<string | null>(null)

  const restoreFocus = useCallback(() => {
    const target = restoreFocusRef?.current
    if (target && target.isConnected) {
      window.requestAnimationFrame(() => {
        target.focus()
      })
    }
  }, [restoreFocusRef])

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false)
    const activeEl = document.fullscreenElement
    if (activeEl && activeEl === containerRef.current && typeof document.exitFullscreen === 'function') {
      void document.exitFullscreen().catch(() => undefined)
    }
    nativeActiveRef.current = false
    setUsesNativeFullscreen(false)
    restoreFocus()
  }, [containerRef, restoreFocus])

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true)
    const el = containerRef.current
    if (
      el &&
      typeof document !== 'undefined' &&
      document.fullscreenEnabled &&
      typeof el.requestFullscreen === 'function'
    ) {
      void el
        .requestFullscreen()
        .then(() => {
          nativeActiveRef.current = true
          setUsesNativeFullscreen(true)
        })
        .catch(() => {
          nativeActiveRef.current = false
          setUsesNativeFullscreen(false)
        })
    }
  }, [containerRef])

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen()
    } else {
      enterFullscreen()
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen])

  useEffect(() => {
    if (!isFullscreen) {
      if (prevOverflowRef.current !== null) {
        document.body.style.overflow = prevOverflowRef.current
        prevOverflowRef.current = null
      }
      return
    }

    prevOverflowRef.current = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        exitFullscreen()
      }
    }

    const handleFullscreenChange = () => {
      if (nativeActiveRef.current && document.fullscreenElement !== containerRef.current) {
        nativeActiveRef.current = false
        setUsesNativeFullscreen(false)
        setIsFullscreen(false)
        restoreFocus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('fullscreenchange', handleFullscreenChange)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      if (prevOverflowRef.current !== null) {
        document.body.style.overflow = prevOverflowRef.current
        prevOverflowRef.current = null
      }
    }
  }, [containerRef, exitFullscreen, isFullscreen, restoreFocus])

  return {
    isFullscreen,
    usesNativeFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  }
}
