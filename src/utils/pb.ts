import type { SolveStatus } from '../api'

export interface PbCelebrationState {
  id: string
  ms: number
  deltaMs: number
}

const PLUS2_MS = 2000

/** Tính thời gian hiệu lực (ms) cho một lượt lưu; DNF trả về null. */
export function effectiveSolveMs(timeMs: number, status: SolveStatus): number | null {
  if (status === 'dnf') return null
  if (typeof timeMs !== 'number' || !Number.isFinite(timeMs) || timeMs <= 0) return null
  return status === 'plus2' ? timeMs + PLUS2_MS : timeMs
}

/**
 * Kiểm tra lượt vừa lưu có phá kỷ lục cá nhân (PB) trước đó hay không.
 * Không kích hoạt ở lượt hợp lệ đầu tiên (`prevBestMs === null`).
 */
export function detectNewPb(
  prevBestMs: number | null,
  timeMs: number,
  status: SolveStatus,
): boolean {
  if (prevBestMs === null || !Number.isFinite(prevBestMs) || prevBestMs <= 0) return false
  const effectiveMs = effectiveSolveMs(timeMs, status)
  if (effectiveMs === null) return false
  return effectiveMs < prevBestMs
}
