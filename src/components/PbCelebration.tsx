import { useEffect, useRef, useState } from 'react'
import { formatTimeMs } from '../../shared/stats'

export interface PbCelebrationProps {
  ms: number
  deltaMs: number
  reducedMotion: boolean
  onDismiss: () => void
}

const CONFETTI_COUNT = 40
const CONFETTI_DURATION_MS = 2200
const CONFETTI_COLORS = [
  '#FACC15',
  '#F8FAFC',
  '#16A34A',
  '#2563EB',
  '#DC2626',
  '#F97316',
] as const

interface ConfettiPiece {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rotation: number
  vRot: number
  color: string
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Thẻ chúc mừng phá kỷ lục cá nhân kèm confetti 2D tự hủy sau 2,2 giây. */
export default function PbCelebration({
  ms,
  deltaMs,
  reducedMotion,
  onDismiss,
}: PbCelebrationProps) {
  const shouldReduceMotion = reducedMotion || prefersReducedMotion()
  const [confettiActive, setConfettiActive] = useState(!shouldReduceMotion)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (shouldReduceMotion) {
      setConfettiActive(false)
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = window.innerWidth
    const height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.floor(width * dpr))
    canvas.height = Math.max(1, Math.floor(height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const pieces: ConfettiPiece[] = Array.from({ length: CONFETTI_COUNT }, (_, index) => ({
      x: Math.random() * width,
      y: -16 - Math.random() * (height * 0.25),
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.6 + Math.random() * 3.4,
      size: 6 + Math.random() * 5,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.22,
      color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    }))

    let frameId = 0
    const startedAt = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startedAt
      if (elapsed >= CONFETTI_DURATION_MS) {
        ctx.clearRect(0, 0, width, height)
        setConfettiActive(false)
        return
      }

      const progress = elapsed / CONFETTI_DURATION_MS
      const alpha = progress > 0.72 ? Math.max(0, (1 - progress) / 0.28) : 1

      ctx.clearRect(0, 0, width, height)
      ctx.save()
      ctx.globalAlpha = alpha

      for (const piece of pieces) {
        piece.x += piece.vx
        piece.y += piece.vy
        piece.vy += 0.045
        piece.rotation += piece.vRot

        ctx.save()
        ctx.translate(piece.x, piece.y)
        ctx.rotate(piece.rotation)
        ctx.fillStyle = piece.color
        ctx.fillRect(-piece.size * 0.5, -piece.size * 0.3, piece.size, piece.size * 0.6)
        ctx.restore()
      }

      ctx.restore()
      frameId = window.requestAnimationFrame(tick)
    }

    frameId = window.requestAnimationFrame(tick)

    return () => {
      if (frameId !== 0) window.cancelAnimationFrame(frameId)
      ctx.clearRect(0, 0, width, height)
    }
  }, [shouldReduceMotion])

  return (
    <>
      {confettiActive && !shouldReduceMotion && (
        <canvas ref={canvasRef} className="pb-confetti-canvas" aria-hidden="true" />
      )}
      <div className="pb-celebration" role="status" aria-live="polite" aria-atomic="true">
        <p className="pb-celebration-text">
          <span aria-hidden="true">🏆</span> Kỷ lục mới của bạn! {formatTimeMs(ms)} (nhanh hơn{' '}
          {formatTimeMs(deltaMs)})
        </p>
        <button
          type="button"
          className="pb-celebration-close"
          onClick={onDismiss}
          aria-label="Đóng thông báo kỷ lục mới"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </>
  )
}
