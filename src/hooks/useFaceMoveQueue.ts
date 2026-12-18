import { useCallback, useEffect, useRef } from 'react'

export interface UseFaceMoveQueueOptions {
  busy: boolean
  enabled: boolean
  onMove: (token: string) => void
  /** Khi giá trị này thay đổi (reset/scramble/đổi route/đổi phần), hàng đợi bị xóa. */
  resetKey: unknown
  maxSize?: number
}

/**
 * Hàng đợi tối đa `maxSize` (mặc định 2) nước xoay khi `busy` đang chạy,
 * giúp người dùng bấm nhanh 2 nước liên tiếp mà không bị rơi nút.
 */
export function useFaceMoveQueue({
  busy,
  enabled,
  onMove,
  resetKey,
  maxSize = 2,
}: UseFaceMoveQueueOptions) {
  const queueRef = useRef<string[]>([])
  const wasBusyRef = useRef(busy)

  // Xóa hàng đợi khi reset / scramble / đổi route / tắt queue.
  useEffect(() => {
    queueRef.current = []
  }, [resetKey, enabled])

  // Xả nước kế tiếp ngay khi animation vừa kết thúc (busy: true -> false).
  useEffect(() => {
    const wasBusy = wasBusyRef.current
    wasBusyRef.current = busy
    if (wasBusy && !busy && enabled && queueRef.current.length > 0) {
      const next = queueRef.current.shift()
      if (next) onMove(next)
    }
  }, [busy, enabled, onMove])

  return useCallback(
    (token: string) => {
      if (!busy) {
        onMove(token)
        return
      }
      if (!enabled) return
      if (queueRef.current.length >= maxSize) return
      queueRef.current.push(token)
    },
    [busy, enabled, maxSize, onMove],
  )
}
