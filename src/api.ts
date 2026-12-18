/** 
 * src/api.ts (client-side, localStorage)
 * Tất cả dữ liệu lưu vào localStorage dưới key `rubik-trainer-`
 * Không cần server, chạy hoàn toàn trên trình duyệt.
 */
export type SolveStatus = 'ok' | 'plus2' | 'dnf'
export type Penalty = 'NONE' | 'PLUS2' | 'DNF'

// The Solve type used in HistoryPage
export type Solve = {
  id: number
  timeMs: number
  status: SolveStatus
  scramble: string
  algorithm: string | null
  clientId: string
  createdAt: string
  effectiveMs?: number
}

// The ApiError type used in HistoryPage
export type ApiError = {
  status: number
  message: string
}

// --- Types for consumers ---
export type Stats = {
  totalSolves: number
  validSolves: number
  bestMs: number | null
  meanMs: number | null
  currentAo5Ms: number | null
  currentAo5IsDnf: boolean
  currentAo12Ms: number | null
  currentAo12IsDnf: boolean
  bestAo5Ms: number | null
  bestAo12Ms: number | null
  best: number | null
  mean: number | null
  ao5: number | null
  ao12: number | null
  bestAo5: number | null
  bestAo12: number | null
  count: number
  validCount: number
}

export type Progress = {
  profileId: number
  lessonId: string
  stepIndex: number
  completed: boolean
  updatedAt: string | null
}

// Keys
const PREFIX = 'rubik-trainer-'

// --- Health (lite) ---
export const getHealth = async (): Promise<{ ok: boolean }> => {
  try {
    const db = localStorage.getItem(`${PREFIX}db`)
    return { ok: !!db }
  } catch {
    return { ok: false }
  }
}

// --- Profile ---
export const getProfile = async (): Promise<{ name: string; emoji: string }> => {
  try {
    const p = JSON.parse(localStorage.getItem(`${PREFIX}profile`) || '{}')
    return { name: p.name || 'Người chơi', emoji: p.emoji || '🧩' }
  } catch {
    return { name: 'Người chơi', emoji: '🧩' }
  }
}

// --- Stats ---
const statsCache: { totalSolves: number; validSolves: number; bestMs: number | null; meanMs: number | null; currentAo5Ms: number | null; currentAo5IsDnf: boolean; currentAo12Ms: number | null; currentAo12IsDnf: boolean; bestAo5Ms: number | null; bestAo12Ms: number | null; best: number | null; mean: number | null; ao5: number | null; ao12: number | null; bestAo5: number | null; bestAo12: number | null; count: number; validCount: number } | null = null

export const getStats = async (): Promise<{
  totalSolves: number; validSolves: number; bestMs: number | null; meanMs: number | null;
  currentAo5Ms: number | null; currentAo5IsDnf: boolean; currentAo12Ms: number | null; currentAo12IsDnf: boolean;
  bestAo5Ms: number | null; bestAo12Ms: number | null; best: number | null; mean: number | null;
  ao5: number | null; ao12: number | null; bestAo5: number | null; bestAo12: number | null; count: number; validCount: number
}> => {
  try {
    const raw = localStorage.getItem(`${PREFIX}stats`)
    if (raw) {
      const data = JSON.parse(raw)
      // Normalize missing fields
      return {
        totalSolves: data.totalSolves ?? 0,
        validSolves: data.validSolves ?? 0,
        bestMs: data.bestMs ?? null,
        meanMs: data.meanMs ?? null,
        currentAo5Ms: data.currentAo5Ms ?? null,
        currentAo5IsDnf: data.currentAo5IsDnf ?? false,
        currentAo12Ms: data.currentAo12Ms ?? null,
        currentAo12IsDnf: data.currentAo12IsDnf ?? false,
        bestAo5Ms: data.bestAo5Ms ?? null,
        bestAo12Ms: data.bestAo12Ms ?? null,
        best: data.best ?? null,
        mean: data.mean ?? null,
        ao5: data.ao5 ?? null,
        ao12: data.ao12 ?? null,
        bestAo5: data.bestAo5 ?? null,
        bestAo12: data.bestAo12 ?? null,
        count: data.count ?? 0,
        validCount: data.validCount ?? 0,
      }
    }
    return {
      totalSolves: 0, validSolves: 0, bestMs: null, meanMs: null,
      currentAo5Ms: null, currentAo5IsDnf: false,
      currentAo12Ms: null, currentAo12IsDnf: false,
      bestAo5Ms: null, bestAo12Ms: null, best: null, mean: null,
      ao5: null, ao12: null, bestAo5: null, bestAo12: null,
      count: 0, validCount: 0,
    }
  } catch {
    return {
      totalSolves: 0, validSolves: 0, bestMs: null, meanMs: null,
      currentAo5Ms: null, currentAo5IsDnf: false,
      currentAo12Ms: null, currentAo12IsDnf: false,
      bestAo5Ms: null, bestAo12Ms: null, best: null, mean: null,
      ao5: null, ao12: null, bestAo5: null, bestAo12: null,
      count: 0, validCount: 0,
    }
  }
}

// --- Progress ---
export const getProgress = async (lessonId: string): Promise<{ profileId: number; lessonId: string; stepIndex: number; completed: boolean; updatedAt: string | null }> => {
  try {
    const raw = localStorage.getItem(`${PREFIX}progress_${lessonId}`)
    if (raw) {
      return JSON.parse(raw)
    }
    return { profileId: 1, lessonId, stepIndex: 0, completed: false, updatedAt: null }
  } catch {
    return { profileId: 1, lessonId, stepIndex: 0, completed: false, updatedAt: null }
  }
}

export const getProgressList = async (): Promise<{ items: any[]; total: number }> => {
  try {
    const raw = localStorage.getItem(`${PREFIX}progressList`)
    if (raw) {
      return JSON.parse(raw)
    }
    return { items: [], total: 0 }
  } catch {
    return { items: [], total: 0 }
  }
}

export const putProgress = async (input: { lessonId: string; stepIndex: number; completed: boolean }): Promise<{ lessonId: string; stepIndex: number; completed: boolean }> => {
  try {
    const raw = localStorage.getItem(`${PREFIX}progress_${input.lessonId}`)
    const existing = raw ? JSON.parse(raw) : { profileId: 1, lessonId: input.lessonId, stepIndex: 0, completed: false, updatedAt: null }
    const updated = {
      ...existing,
      stepIndex: input.stepIndex,
      completed: input.completed,
      updatedAt: new Date().toISOString(),
    }
    localStorage.setItem(`${PREFIX}progress_${input.lessonId}`, JSON.stringify(updated))

    // Cập nhật list tổng
    const listRaw = localStorage.getItem(`${PREFIX}progressList`)
    const list = listRaw ? JSON.parse(listRaw) : { items: [], total: 0 }
    const existingItem = list.items.find((i: any) => i.lessonId === input.lessonId)
    if (existingItem) {
      existingItem.stepIndex = input.stepIndex
      existingItem.completed = input.completed
      existingItem.updatedAt = new Date().toISOString()
    } else {
      list.items.push({ lessonId: input.lessonId, stepIndex: input.stepIndex, completed: input.completed, updatedAt: new Date().toISOString() })
    }
    list.total = list.items.length
    localStorage.setItem(`${PREFIX}progressList`, JSON.stringify(list))

    return input
  } catch {
    return input
  }
}

// --- State ---
export const getState = async (): Promise<{ values: Record<string, unknown> }> => {
  try {
    const raw = localStorage.getItem(`${PREFIX}state`)
    if (raw) {
      return { values: JSON.parse(raw) }
    }
    return { values: {} }
  } catch {
    return { values: {} }
  }
}

export const putState = async (key: string, value: unknown): Promise<{ key: string; value: unknown }> => {
  try {
    const raw = localStorage.getItem(`${PREFIX}state`)
    const existing = raw ? JSON.parse(raw) : {}
    const updated = { ...existing, [key]: value }
    localStorage.setItem(`${PREFIX}state`, JSON.stringify(updated))
    return { key, value }
  } catch {
    return { key, value }
  }
}

// --- Solves (local storage list) ---
const solvesCacheKey = `${PREFIX}solves`

export const getSolves = async (limit = 50, offset = 0): Promise<{ items: any[]; total: number }> => {
  try {
    const raw = localStorage.getItem(solvesCacheKey)
    if (raw) {
      const data = JSON.parse(raw)
      const items = (data.items || []).slice(offset, offset + limit)
      return { items, total: data.total ?? 0 }
    }
    return { items: [], total: 0 }
  } catch {
    return { items: [], total: 0 }
  }
}

export const postSolve = async (input: { timeMs: number; status?: SolveStatus; scramble: string; algorithm?: string | null; clientId?: string }): Promise<{ ok: boolean; solveId?: number }> => {
  try {
    const raw = localStorage.getItem(solvesCacheKey)
    const data = raw ? JSON.parse(raw) : { items: [], total: 0, lastId: 0 }
    const newSolve = {
      id: data.lastId + 1,
      ...input,
      clientId: input.clientId ?? crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    }
    const updatedItems = [newSolve, ...(data.items || [])].slice(0, 200) // keep last 200
    localStorage.setItem(solvesCacheKey, JSON.stringify({ items: updatedItems, total: updatedItems.length, lastId: newSolve.id }))
    return { ok: true, solveId: newSolve.id }
  } catch {
    return { ok: false }
  }
}

export const patchSolve = async (id: number, status: SolveStatus): Promise<{ ok: boolean }> => {
  try {
    const raw = localStorage.getItem(solvesCacheKey)
    if (raw) {
      const data = JSON.parse(raw)
      const solve = data.items.find((s: any) => s.id === id)
      if (solve) {
        solve.status = status
        solve.updatedAt = new Date().toISOString()
        localStorage.setItem(solvesCacheKey, JSON.stringify(data))
      }
    }
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

export const deleteSolve = async (id: number): Promise<{ ok: boolean }> => {
  try {
    const raw = localStorage.getItem(solvesCacheKey)
    if (raw) {
      const data = JSON.parse(raw)
      data.items = data.items.filter((s: any) => s.id !== id)
      localStorage.setItem(solvesCacheKey, JSON.stringify(data))
    }
    return { ok: true }
  } catch {
    return { ok: false }
  }
}