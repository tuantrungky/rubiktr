import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { formatTimeMs } from '../../shared/stats'

export interface TimerDisplayProps {
  /** Thời gian giữ để chuyển sang trạng thái sẵn sàng (mặc định 300ms) */
  holdMs?: number
  onStart?: () => void
  onStop?: (elapsedMs: number) => void
  disabled?: boolean
}

export type TimerPhase = 'idle' | 'holding' | 'ready' | 'running'

export type TimerPhaseEvent = 'press' | 'holdElapsed' | 'release' | 'reset' | 'stop'

/**
 * Chuyển pha thuần (không DOM) để unit test được các nhánh nguy hiểm:
 * - Nút đang chạy thì luôn cho phép dừng dù `disabled` (busy) đang bật.
 * - Thả tay/giữ bị hủy khi đang `ready` thì không được bắt đầu nếu bị khóa.
 */
export function reduceTimerPhase(
  phase: TimerPhase,
  event: TimerPhaseEvent,
  disabled = false,
): TimerPhase {
  switch (event) {
    case 'press':
      if (phase === 'running') return 'running'
      if (disabled) return phase
      return phase === 'idle' ? 'holding' : phase
    case 'holdElapsed':
      return phase === 'holding' ? 'ready' : phase
    case 'release':
      if (phase === 'holding') return 'idle'
      if (phase === 'ready') return disabled ? 'idle' : 'running'
      return phase
    case 'reset':
    case 'stop':
      return 'idle'
    default:
      return phase
  }
}

/** Chỉ khóa nút khi Timer chưa chạy; Timer đang chạy luôn phải dừng được. */
export function isTimerButtonDisabled(phase: TimerPhase, disabled: boolean): boolean {
  return disabled && phase !== 'running'
}

const HINTS: Record<TimerPhase, string> = {
  idle: 'Giữ 0.3 giây để bắt đầu',
  holding: 'Giữ tiếp…',
  ready: 'Thả ra để bắt đầu',
  running: 'Chạm để dừng',
}

/** Đồng hồ bấm giờ độ chính xác 0.01s, hỗ trợ giữ để bắt đầu. */
export default function TimerDisplay({
  holdMs = 300,
  onStart,
  onStop,
  disabled = false,
}: TimerDisplayProps) {
  const [phase, setPhase] = useState<TimerPhase>('idle')
  const [elapsed, setElapsed] = useState(0)
  const phaseRef = useRef<TimerPhase>('idle')
  const startedAt = useRef(0)
  const holdTimer = useRef(0)
  const frame = useRef(0)
  const activePointer = useRef<number | null>(null)

  const applyPhase = useCallback((next: TimerPhase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])

  const clearHold = useCallback(() => {
    if (holdTimer.current !== 0) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = 0
    }
  }, [])

  const stop = useCallback(() => {
    if (phaseRef.current !== 'running') return
    clearHold()
    if (frame.current !== 0) {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
    const value = performance.now() - startedAt.current
    setElapsed(value)
    applyPhase('idle')
    onStop?.(value)
  }, [applyPhase, clearHold, onStop])

  const start = useCallback(() => {
    clearHold()
    startedAt.current = performance.now()
    setElapsed(0)
    applyPhase('running')
    onStart?.()

    const tick = () => {
      setElapsed(performance.now() - startedAt.current)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }, [applyPhase, clearHold, onStart])

  const beginHold = useCallback(() => {
    const current = phaseRef.current
    // Đang chạy: mọi thao tác nhấn đều là dừng, kể cả khi busy/disabled.
    if (current === 'running') {
      stop()
      return
    }
    if (disabled || current !== 'idle') return

    setElapsed(0)
    applyPhase(reduceTimerPhase(current, 'press'))
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = 0
      applyPhase(reduceTimerPhase(phaseRef.current, 'holdElapsed'))
    }, holdMs)
  }, [applyPhase, disabled, holdMs, stop])

  const releaseHold = useCallback(() => {
    const current = phaseRef.current
    if (current !== 'holding' && current !== 'ready') return
    clearHold()
    const next = reduceTimerPhase(current, 'release', disabled)
    if (next === 'running') start()
    else applyPhase(next)
  }, [applyPhase, clearHold, disabled, start])

  /** Hủy trạng thái giữ (không đụng tới lượt đang chạy). */
  const resetHold = useCallback(() => {
    clearHold()
    const current = phaseRef.current
    if (current === 'holding' || current === 'ready') applyPhase('idle')
  }, [applyPhase, clearHold])

  useEffect(
    () => () => {
      clearHold()
      if (frame.current !== 0) cancelAnimationFrame(frame.current)
    },
    [clearHold],
  )

  // Busy/disabled bật giữa lúc đang giữ: bỏ trạng thái giữ, không kẹt ready.
  useEffect(() => {
    if (disabled) resetHold()
  }, [disabled, resetHold])

  // Space/Enter hoạt động toàn cục; Escape và window blur luôn thoát trạng thái kẹt.
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false
      const tag = target.tagName
      return (
        tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || target.isContentEditable
      )
    }
    const isOtherButton = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false
      const button = target.closest('button')
      return button !== null && !button.classList.contains('timer-button')
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Escape') {
        if (isTypingTarget(event.target)) return
        // Dialog modal đang mở (vd hộp thoại rời trang) tự đóng qua sự kiện
        // cancel khi nhấn Escape; không chặn ở đây để dialog nhận được phím.
        if (document.querySelector('dialog[open]')) return
        event.preventDefault()
        resetHold()
        return
      }
      if (event.code !== 'Space' && event.code !== 'Enter') return
      if (event.repeat) return
      if (isTypingTarget(event.target) || isOtherButton(event.target)) return
      event.preventDefault()
      beginHold()
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space' && event.code !== 'Enter') return
      if (isTypingTarget(event.target) || isOtherButton(event.target)) return
      event.preventDefault()
      releaseHold()
    }

    const onBlur = () => resetHold()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [beginHold, releaseHold, resetHold])

  const releasePointerCapture = useCallback((event: ReactPointerEvent<HTMLButtonElement>) => {
    const pointerId = activePointer.current
    activePointer.current = null
    if (pointerId === null) return
    try {
      if (event.currentTarget.hasPointerCapture(pointerId)) {
        event.currentTarget.releasePointerCapture(pointerId)
      }
    } catch {
      /* pointer có thể đã bị browser thu hồi */
    }
  }, [])

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.preventDefault()
      activePointer.current = event.pointerId
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* một số trình duyệt cũ không hỗ trợ */
      }
      beginHold()
    },
    [beginHold],
  )

  const handlePointerUp = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      releasePointerCapture(event)
      releaseHold()
    },
    [releaseHold, releasePointerCapture],
  )

  const handlePointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLButtonElement>) => {
      releasePointerCapture(event)
      resetHold()
    },
    [releasePointerCapture, resetHold],
  )

  return (
    <div className="timer-display">
      <button
        type="button"
        className={`timer-button timer-${phase}`}
        disabled={isTimerButtonDisabled(phase, disabled)}
        aria-label={`Đồng hồ bấm giờ ${formatTimeMs(elapsed)} ${HINTS[phase]}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <span className="timer-value" aria-live="off">
          {formatTimeMs(elapsed)}
        </span>{' '}
        <span className="timer-hint">
          {HINTS[phase]}
        </span>
      </button>
    </div>
  )
}
