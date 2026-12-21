/**
 * src/api.ts (client-side, localStorage)
 * Tất cả dữ liệu lưu vào localStorage dưới key `rubik-trainer-`
 * Không cần server, chạy hoàn toàn trên trình duyệt.
 */
import { computeStats } from '../shared/stats'
import type { Penalty } from '../shared/types'

export type SolveStatus = 'ok' | 'plus2' | 'dnf'
export type PenaltyName = 'NONE' | 'PLUS2' | 'DNF'

// The Solve type used in HistoryPage
export type Solve = {
  id: number
  timeMs: number
  status: SolveStatus
  scramble: string
  algorithm: string | null
  clientId: string
  createdAt: string
  /** timeMs + 2000 nếu +2; null nếu DNF. */
  effectiveMs: number | null
  updatedAt?: string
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

type ProgressList = {
  items: Progress[]
  total: number
}

type SolvesStore = {
  items: Solve[]
  total: number
  lastId: number
}

// Keys
const PREFIX = 'rubik-trainer-'
const STATE_KEY = `${PREFIX}state`
const SOLVES_KEY = `${PREFIX}solves`
const PROGRESS_LIST_KEY = `${PREFIX}progressList`

/** Mọi truy cập localStorage đi qua các helper này để key luôn có prefix. */
function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** Đọc JSON từ localStorage; dữ liệu hỏng/không có đều trả fallback. */
function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = readRaw(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): boolean {
  return writeRaw(key, JSON.stringify(value))
}

function penaltyFor(status: SolveStatus): Penalty {
  if (status === 'plus2') return 'PLUS2'
  if (status === 'dnf') return 'DNF'
  return 'NONE'
}

function effectiveMsFor(timeMs: number, status: SolveStatus): number | null {
  if (status === 'dnf') return null
  return status === 'plus2' ? timeMs + 2000 : timeMs
}

function readSolves(): SolvesStore {
  return readJson<SolvesStore>(SOLVES_KEY, { items: [], total: 0, lastId: 0 })
}

function emptyStats(): Stats {
  return {
    totalSolves: 0,
    validSolves: 0,
    bestMs: null,
    meanMs: null,
    currentAo5Ms: null,
    currentAo5IsDnf: false,
    currentAo12Ms: null,
    currentAo12IsDnf: false,
    bestAo5Ms: null,
    bestAo12Ms: null,
    best: null,
    mean: null,
    ao5: null,
    ao12: null,
    bestAo5: null,
    bestAo12: null,
    count: 0,
    validCount: 0,
  }
}

// --- Health (lite) ---
export const getHealth = async (): Promise<{ ok: boolean }> => {
  const db = readRaw(`${PREFIX}db`)
  return { ok: !!db }
}

// --- Profile ---
export const getProfile = async (): Promise<{ name: string; emoji: string }> => {
  try {
    const p = JSON.parse(readRaw(`${PREFIX}profile`) || '{}') as {
      name?: string
      emoji?: string
    }
    return { name: p.name || 'Người chơi', emoji: p.emoji || '🧩' }
  } catch {
    return { name: 'Người chơi', emoji: '🧩' }
  }
}

// --- Stats ---
/** Tính lại từ danh sách lượt giải để số liệu luôn khớp sau mọi POST/PATCH/DELETE. */
export const getStats = async (): Promise<Stats> => {
  try {
    const store = readSolves()
    // shared/stats.ts yêu cầu thứ tự cũ → mới; localStorage lưu mới → cũ.
    const records = [...store.items]
      .reverse()
      .map((solve) => ({ timeMs: solve.timeMs, penalty: penaltyFor(solve.status) }))
    const summary = computeStats(records)
    return {
      totalSolves: summary.totalSolves,
      validSolves: summary.validSolves,
      bestMs: summary.bestMs,
      meanMs: summary.meanMs,
      currentAo5Ms: summary.currentAo5Ms,
      currentAo5IsDnf: summary.currentAo5IsDnf ?? false,
      currentAo12Ms: summary.currentAo12Ms,
      currentAo12IsDnf: summary.currentAo12IsDnf ?? false,
      bestAo5Ms: summary.bestAo5Ms,
      bestAo12Ms: summary.bestAo12Ms,
      best: summary.bestMs,
      mean: summary.meanMs,
      ao5: summary.currentAo5Ms,
      ao12: summary.currentAo12Ms,
      bestAo5: summary.bestAo5Ms,
      bestAo12: summary.bestAo12Ms,
      count: summary.totalSolves,
      validCount: summary.validSolves,
    }
  } catch {
    return emptyStats()
  }
}

// --- Progress ---
export const getProgress = async (
  lessonId: string,
): Promise<{
  profileId: number
  lessonId: string
  stepIndex: number
  completed: boolean
  updatedAt: string | null
}> => {
  const fallback = {
    profileId: 1,
    lessonId,
    stepIndex: 0,
    completed: false,
    updatedAt: null,
  }
  try {
    const raw = readRaw(`${PREFIX}progress_${lessonId}`)
    if (raw) {
      return JSON.parse(raw) as Progress
    }
    return fallback
  } catch {
    return fallback
  }
}

export const getProgressList = async (): Promise<ProgressList> => {
  try {
    const raw = readRaw(PROGRESS_LIST_KEY)
    if (raw) {
      return JSON.parse(raw) as ProgressList
    }
    return { items: [], total: 0 }
  } catch {
    return { items: [], total: 0 }
  }
}

export const putProgress = async (input: {
  lessonId: string
  stepIndex: number
  completed: boolean
}): Promise<{ lessonId: string; stepIndex: number; completed: boolean }> => {
  try {
    const raw = readRaw(`${PREFIX}progress_${input.lessonId}`)
    const existing = raw
      ? (JSON.parse(raw) as Progress)
      : {
          profileId: 1,
          lessonId: input.lessonId,
          stepIndex: 0,
          completed: false,
          updatedAt: null,
        }
    const updated: Progress = {
      ...existing,
      stepIndex: input.stepIndex,
      completed: input.completed,
      updatedAt: new Date().toISOString(),
    }
    writeRaw(`${PREFIX}progress_${input.lessonId}`, JSON.stringify(updated))

    // Cập nhật list tổng
    const listRaw = readRaw(PROGRESS_LIST_KEY)
    const list = listRaw ? (JSON.parse(listRaw) as ProgressList) : { items: [], total: 0 }
    const existingItem = list.items.find((item) => item.lessonId === input.lessonId)
    if (existingItem) {
      existingItem.stepIndex = input.stepIndex
      existingItem.completed = input.completed
      existingItem.updatedAt = new Date().toISOString()
    } else {
      list.items.push({
        profileId: 1,
        lessonId: input.lessonId,
        stepIndex: input.stepIndex,
        completed: input.completed,
        updatedAt: new Date().toISOString(),
      })
    }
    list.total = list.items.length
    writeRaw(PROGRESS_LIST_KEY, JSON.stringify(list))

    return input
  } catch {
    return input
  }
}

// --- State ---
export const getState = async (): Promise<{ values: Record<string, unknown> }> => {
  try {
    const raw = readRaw(STATE_KEY)
    if (raw) {
      return { values: JSON.parse(raw) as Record<string, unknown> }
    }
    return { values: {} }
  } catch {
    return { values: {} }
  }
}

export const putState = async (
  key: string,
  value: unknown,
): Promise<{ key: string; value: unknown }> => {
  try {
    const raw = readRaw(STATE_KEY)
    const existing = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    const updated = { ...existing, [key]: value }
    writeRaw(STATE_KEY, JSON.stringify(updated))
    return { key, value }
  } catch {
    return { key, value }
  }
}

// --- Solves (local storage list) ---
export const getSolves = async (
  limit = 50,
  offset = 0,
): Promise<{ items: Solve[]; total: number }> => {
  const store = readSolves()
  return {
    items: store.items.slice(offset, offset + limit),
    total: store.items.length,
  }
}

export const postSolve = async (input: {
  timeMs: number
  status?: SolveStatus
  scramble: string
  algorithm?: string | null
  clientId?: string
}): Promise<{ ok: boolean; solveId?: number }> => {
  try {
    const store = readSolves()
    // Giữ idempotency như server cũ: cùng clientId không tạo bản ghi trùng.
    const clientId = input.clientId ?? crypto.randomUUID()
    const existing = store.items.find((solve) => solve.clientId === clientId)
    if (existing) return { ok: true, solveId: existing.id }

    const status = input.status ?? 'ok'
    const newSolve: Solve = {
      id: store.lastId + 1,
      timeMs: input.timeMs,
      status,
      scramble: input.scramble,
      algorithm: input.algorithm ?? null,
      clientId,
      createdAt: new Date().toISOString(),
      effectiveMs: effectiveMsFor(input.timeMs, status),
    }
    const updatedItems = [newSolve, ...store.items].slice(0, 200) // keep last 200
    const ok = writeJson(SOLVES_KEY, {
      items: updatedItems,
      total: updatedItems.length,
      lastId: newSolve.id,
    })
    return ok ? { ok: true, solveId: newSolve.id } : { ok: false }
  } catch {
    return { ok: false }
  }
}

export const patchSolve = async (id: number, status: SolveStatus): Promise<{ ok: boolean }> => {
  try {
    const store = readSolves()
    const solve = store.items.find((item) => item.id === id)
    if (solve) {
      solve.status = status
      solve.effectiveMs = effectiveMsFor(solve.timeMs, status)
      solve.updatedAt = new Date().toISOString()
      return { ok: writeJson(SOLVES_KEY, store) }
    }
    return { ok: true }
  } catch {
    return { ok: false }
  }
}

export const deleteSolve = async (id: number): Promise<{ ok: boolean }> => {
  try {
    const store = readSolves()
    store.items = store.items.filter((solve) => solve.id !== id)
    store.total = store.items.length
    return { ok: writeJson(SOLVES_KEY, store) }
  } catch {
    return { ok: false }
  }
}
