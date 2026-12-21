import { useCallback, useRef, useState } from 'react'

export const DEFAULT_PAINT_HISTORY_LIMIT = 30

export interface PaintHistoryState {
  past: string[]
  present: string
  future: string[]
  limit: number
}

export function createPaintHistory(
  initial: string,
  limit = DEFAULT_PAINT_HISTORY_LIMIT,
): PaintHistoryState {
  return {
    past: [],
    present: initial,
    future: [],
    limit: Math.max(1, limit),
  }
}

export function pushPaintSnapshot(
  history: PaintHistoryState,
  nextState: string,
): PaintHistoryState {
  if (nextState === history.present) return history
  const nextPast = [...history.past, history.present]
  const trimmedPast =
    nextPast.length > history.limit ? nextPast.slice(nextPast.length - history.limit) : nextPast
  return {
    past: trimmedPast,
    present: nextState,
    future: [],
    limit: history.limit,
  }
}

export function undoPaintSnapshot(history: PaintHistoryState): PaintHistoryState {
  if (history.past.length === 0) return history
  const previous = history.past[history.past.length - 1]
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, history.limit),
    limit: history.limit,
  }
}

export function redoPaintSnapshot(history: PaintHistoryState): PaintHistoryState {
  if (history.future.length === 0) return history
  const [next, ...rest] = history.future
  const nextPast = [...history.past, history.present]
  const trimmedPast =
    nextPast.length > history.limit ? nextPast.slice(nextPast.length - history.limit) : nextPast
  return {
    past: trimmedPast,
    present: next,
    future: rest,
    limit: history.limit,
  }
}

export interface UsePaintHistoryResult {
  present: string
  canUndo: boolean
  canRedo: boolean
  push: (nextState: string) => void
  undo: () => string | null
  redo: () => string | null
  reset: (nextState: string) => void
}

/**
 * Stack Hoàn tác / Làm lại giới hạn tối đa 30 bước cho tô màu 2D.
 */
export function usePaintHistory(
  initialState: string,
  limit = DEFAULT_PAINT_HISTORY_LIMIT,
): UsePaintHistoryResult {
  const [history, setHistory] = useState<PaintHistoryState>(() =>
    createPaintHistory(initialState, limit),
  )
  const historyRef = useRef(history)

  const commitHistory = useCallback((next: PaintHistoryState) => {
    historyRef.current = next
    setHistory(next)
  }, [])

  const push = useCallback(
    (nextState: string) => {
      const next = pushPaintSnapshot(historyRef.current, nextState)
      if (next !== historyRef.current) commitHistory(next)
    },
    [commitHistory],
  )

  const undo = useCallback((): string | null => {
    if (historyRef.current.past.length === 0) return null
    const next = undoPaintSnapshot(historyRef.current)
    commitHistory(next)
    return next.present
  }, [commitHistory])

  const redo = useCallback((): string | null => {
    if (historyRef.current.future.length === 0) return null
    const next = redoPaintSnapshot(historyRef.current)
    commitHistory(next)
    return next.present
  }, [commitHistory])

  const reset = useCallback(
    (nextState: string) => {
      commitHistory(createPaintHistory(nextState, limit))
    },
    [commitHistory, limit],
  )

  return {
    present: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    push,
    undo,
    redo,
    reset,
  }
}
