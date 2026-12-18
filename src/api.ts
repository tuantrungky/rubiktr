/**
 * src/api.ts
 *
 * Client REST tối giản cho server Phase 3 (`/api/*`).
 * - JSON vào/ra, lỗi ném `ApiError` với thông điệp tiếng Việt.
 * - Không lưu trữ phía trình duyệt; mọi dữ liệu đi qua API.
 */

import type { MultiPlanResponse, PlanKind } from './solver/multiplan'
import type { ColorScheme } from './solver/solve'

export type SolveStatus = 'ok' | 'plus2' | 'dnf'
export type Penalty = 'NONE' | 'PLUS2' | 'DNF'

export interface Health {
  ok: boolean
  db: string
  schemaVersion: number
  serverTime: number
}

export interface Profile {
  id: number
  name: string
  emoji: string
  displayName: string
  avatarEmoji: string
  createdAt: string
}

export interface Solve {
  id: number
  profileId: number
  timeMs: number
  status: SolveStatus
  /** timeMs + 2000 nếu plus2; null nếu dnf. */
  effectiveMs: number | null
  penalty: Penalty
  scramble: string
  algorithm: string | null
  /** ID phía client dùng chống lưu trùng (null với bản ghi cũ). */
  clientId: string | null
  /** Chuỗi ISO UTC. */
  createdAt: string
  createdAtMs: number
}

export interface SolvePage {
  items: Solve[]
  total: number
}

/** Kết quả GET /api/stats (server trả cả tên ngắn lẫn tên đầy đủ). */
export interface Stats {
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

export interface Progress {
  profileId: number
  lessonId: string
  stepIndex: number
  completed: boolean
  updatedAt: string | null
}

export interface StateResponse {
  values: Record<string, unknown>
}

export interface NewSolve {
  timeMs: number
  /** Mặc định 'ok'. */
  status?: SolveStatus
  scramble: string
  algorithm?: string | null
  /** Idempotency key do client sinh, ví dụ crypto.randomUUID(). */
  clientId?: string
}

export interface NewProgress {
  lessonId: string
  stepIndex: number
  completed: boolean
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, message: string, code: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const BASE = '/api'
/** Không để giao diện chờ mãi khi máy chủ mất kết nối hoặc phản hồi quá chậm. */
const REQUEST_TIMEOUT_MS = 8000

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    response = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal })
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(
        0,
        'Máy chủ phản hồi hơi lâu. Bé chờ một chút rồi thử lại nhé!',
        'TIMEOUT',
      )
    }
    throw new ApiError(
      0,
      'Không kết nối được máy chủ. Nhờ bố mẹ kiểm tra Wi-Fi rồi thử lại nhé!',
      'NETWORK_ERROR',
    )
  }
  let text: string
  try {
    // Timeout phải bao phủ cả việc đọc body: response.text() có thể treo khi
    // server gửi headers rồi ngừng giữa chừng, nên clearTimeout để sau đó.
    text = await response.text()
  } catch {
    clearTimeout(timer)
    if (controller.signal.aborted) {
      throw new ApiError(
        0,
        'Máy chủ phản hồi hơi lâu. Bé chờ một chút rồi thử lại nhé!',
        'TIMEOUT',
      )
    }
    throw new ApiError(
      0,
      'Kết nối bị ngắt giữa chừng. Bé thử lại sau khi Wi-Fi ổn định nhé!',
      'NETWORK_ERROR',
    )
  }
  clearTimeout(timer)
  let data: unknown = null

  if (text.trim() !== '') {
    try {
      data = JSON.parse(text)
    } catch {
      if (response.ok) {
        throw new ApiError(
          response.status,
          'Máy chủ trả dữ liệu chưa đúng. Bé thử lại nhé!',
          'INVALID_JSON',
        )
      }
    }
  }

  if (!response.ok) {
    const body = (data ?? {}) as { error?: unknown; code?: unknown }
    const message =
      typeof body.error === 'string'
        ? body.error
        : `Máy chủ trả lỗi ${response.status}. Bé thử lại nhé!`
    const code = typeof body.code === 'string' ? body.code : 'HTTP_ERROR'
    throw new ApiError(response.status, message, code)
  }

  return data as T
}

function jsonRequest(method: 'POST' | 'PUT' | 'PATCH', body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export function getHealth(): Promise<Health> {
  return request<Health>('/health')
}

export function getProfile(): Promise<Profile> {
  return request<Profile>('/profile')
}

export function putProfile(patch: { name?: string; emoji?: string }): Promise<Profile> {
  return request<Profile>('/profile', jsonRequest('PUT', patch))
}

export function getSolves(limit = 100, offset = 0): Promise<SolvePage> {
  return request<SolvePage>(`/solves?limit=${limit}&offset=${offset}`)
}

export function postSolve(input: NewSolve): Promise<Solve> {
  return request<Solve>(
    '/solves',
    jsonRequest('POST', {
      timeMs: input.timeMs,
      status: input.status ?? 'ok',
      scramble: input.scramble,
      algorithm: input.algorithm ?? null,
      clientId: input.clientId ?? null,
    }),
  )
}

export function patchSolve(id: number, status: SolveStatus): Promise<Solve> {
  return request<Solve>(`/solves/${id}`, jsonRequest('PATCH', { status }))
}

export function deleteSolve(id: number): Promise<{ deleted: boolean; id: number }> {
  return request<{ deleted: boolean; id: number }>(`/solves/${id}`, { method: 'DELETE' })
}

export function getStats(): Promise<Stats> {
  return request<Stats>('/stats')
}

export function getProgress(lessonId: string): Promise<Progress> {
  return request<Progress>(`/progress?lessonId=${encodeURIComponent(lessonId)}`)
}

/** Tiến độ của tất cả bài học (dùng cho danh sách 16 bài). */
export function getProgressList(): Promise<{ items: Progress[]; total: number }> {
  return request<{ items: Progress[]; total: number }>('/progress')
}

export function putProgress(input: NewProgress): Promise<Progress> {
  return request<Progress>('/progress', jsonRequest('PUT', input))
}

export function getState(): Promise<StateResponse> {
  return request<StateResponse>('/state')
}

export function putState(key: string, value: unknown): Promise<{ key: string; value: unknown }> {
  return request<{ key: string; value: unknown }>(
    '/state',
    jsonRequest('PUT', { key, value }),
  )
}

export function postMultiplanSolve(input: {
  scramble?: string
  state?: string
  colorScheme?: ColorScheme | null
  plans?: readonly PlanKind[]
  timeBudgetMs?: number
}): Promise<MultiPlanResponse> {
  return request<MultiPlanResponse>('/solve/multiplan', jsonRequest('POST', input))
}
