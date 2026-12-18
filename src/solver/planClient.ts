/**
 * Wrapper phía UI cho solver Web Worker (hỗ trợ stream từng phương án + fallback đồng bộ khi test Node).
 */

import {
  DEFAULT_PLANS,
  solveMultiPlan,
  type MultiPlanProgress,
  type PlanKind,
  type SolvePlan,
} from './multiplan.ts'
import type { ColorScheme } from './solve.ts'
import type { WorkerRequestMessage, WorkerResponseMessage } from './worker/solver.worker.ts'

export interface SolveMultiPlanCallbacks {
  readonly onPlan?: (plan: SolvePlan) => void
  readonly onProgress?: (progress: MultiPlanProgress) => void
  readonly onDone?: (plans: SolvePlan[]) => void
  readonly onError?: (message: string) => void
}

export interface SolveMultiPlanRequest {
  readonly scramble?: string
  readonly state?: string
  readonly colorScheme?: ColorScheme | null
  readonly plans?: readonly PlanKind[]
  readonly timeBudgetMs?: number
  readonly maxImpossibleMoves?: number
}

export interface MultiPlanClient {
  warmup: () => void
  solve: (request: SolveMultiPlanRequest, callbacks: SolveMultiPlanCallbacks) => () => void
  dispose: () => void
}

export function createMultiPlanClient(): MultiPlanClient {
  let worker: Worker | null = null
  let nextJobId = 1
  let currentJobId = 0
  let currentCallbacks: SolveMultiPlanCallbacks | null = null

  const ensureWorker = (): Worker | null => {
    if (typeof Worker === 'undefined') return null
    if (worker) return worker
    const instance = new Worker(new URL('./worker/solver.worker.ts', import.meta.url), {
      type: 'module',
    })
    instance.addEventListener('message', (event: MessageEvent<WorkerResponseMessage>) => {
      const msg = event.data
      if (!msg || typeof msg !== 'object') return
      if (msg.type === 'ready') return
      if (msg.jobId !== currentJobId || !currentCallbacks) return

      switch (msg.type) {
        case 'progress':
          currentCallbacks.onProgress?.({
            plan: msg.plan,
            stage: msg.stage,
            depth1: msg.depth1,
            depth2: msg.depth2,
            elapsedMs: msg.elapsedMs,
          })
          break
        case 'plan':
          currentCallbacks.onPlan?.(msg.plan)
          break
        case 'done':
          currentCallbacks.onDone?.(msg.plans)
          break
        case 'error':
          currentCallbacks.onError?.(msg.message)
          break
      }
    })
    instance.addEventListener('error', (event) => {
      currentCallbacks?.onError?.(event.message || 'Lỗi Web Worker khi tính lời giải.')
    })
    worker = instance
    return worker
  }

  return {
    warmup() {
      const w = ensureWorker()
      w?.postMessage({ type: 'warmup' } satisfies WorkerRequestMessage)
    },

    solve(request, callbacks) {
      const jobId = nextJobId++
      currentJobId = jobId
      currentCallbacks = callbacks

      const w = ensureWorker()
      if (!w) {
        // Fallback cho môi trường không có Worker (unit test Node).
        try {
          const response = solveMultiPlan({
            ...request,
            plans: request.plans ?? DEFAULT_PLANS,
            shouldAbort: () => currentJobId !== jobId,
            onProgress: (p) => {
              if (currentJobId === jobId) callbacks.onProgress?.(p)
            },
            onPlan: (plan) => {
              if (currentJobId === jobId) callbacks.onPlan?.(plan)
            },
          })
          if (currentJobId === jobId) callbacks.onDone?.(response.plans)
        } catch (cause) {
          if (currentJobId === jobId) {
            callbacks.onError?.(
              cause instanceof Error ? cause.message : 'Không giải được trạng thái khối này.',
            )
          }
        }
        return () => {
          if (currentJobId === jobId) {
            currentJobId = 0
            currentCallbacks = null
          }
        }
      }

      w.postMessage({
        type: 'solve',
        jobId,
        scramble: request.scramble,
        state: request.state,
        colorScheme: request.colorScheme,
        plans: request.plans ?? DEFAULT_PLANS,
        timeBudgetMs: request.timeBudgetMs,
        maxImpossibleMoves: request.maxImpossibleMoves,
      } satisfies WorkerRequestMessage)

      return () => {
        if (currentJobId === jobId) {
          currentJobId = 0
          currentCallbacks = null
          w.postMessage({ type: 'cancel', jobId } satisfies WorkerRequestMessage)
        }
      }
    },

    dispose() {
      currentJobId = 0
      currentCallbacks = null
      worker?.terminate()
      worker = null
    },
  }
}
