/**
 * Web Worker cho Multi-Plan Solver (chạy Kociemba Two-Phase không làm đơ UI/WebGL).
 */

import { getMoveTables } from '../kociemba/coords.ts'
import { getPruningTables } from '../kociemba/pruning.ts'
import {
  DEFAULT_PLANS,
  solveMultiPlan,
  type MultiPlanProgress,
  type PlanKind,
  type SolvePlan,
} from '../multiplan.ts'
import type { ColorScheme } from '../solve.ts'

export type WorkerRequestMessage =
  | { readonly type: 'warmup' }
  | {
      readonly type: 'solve'
      readonly jobId: number
      readonly scramble?: string
      readonly state?: string
      readonly colorScheme?: ColorScheme | null
      readonly plans?: readonly PlanKind[]
      readonly timeBudgetMs?: number
      readonly maxImpossibleMoves?: number
    }
  | { readonly type: 'cancel'; readonly jobId: number }

export type WorkerResponseMessage =
  | { readonly type: 'ready' }
  | ({ readonly type: 'progress'; readonly jobId: number } & MultiPlanProgress)
  | { readonly type: 'plan'; readonly jobId: number; readonly plan: SolvePlan }
  | { readonly type: 'done'; readonly jobId: number; readonly state: string; readonly plans: SolvePlan[] }
  | { readonly type: 'error'; readonly jobId: number; readonly message: string }

let activeJobId = 0

function post(message: WorkerResponseMessage): void {
  self.postMessage(message)
}

self.addEventListener('message', (event: MessageEvent<WorkerRequestMessage>) => {
  const msg = event.data
  if (!msg || typeof msg !== 'object') return

  if (msg.type === 'warmup') {
    try {
      getMoveTables()
      getPruningTables()
      post({ type: 'ready' })
    } catch (cause) {
      post({
        type: 'error',
        jobId: 0,
        message: cause instanceof Error ? cause.message : 'Không khởi tạo được bảng giải.',
      })
    }
    return
  }

  if (msg.type === 'cancel') {
    if (activeJobId === msg.jobId) activeJobId = 0
    return
  }

  if (msg.type === 'solve') {
    const { jobId } = msg
    activeJobId = jobId
    try {
      const response = solveMultiPlan({
        scramble: msg.scramble,
        state: msg.state,
        colorScheme: msg.colorScheme,
        plans: msg.plans ?? DEFAULT_PLANS,
        timeBudgetMs: msg.timeBudgetMs,
        maxImpossibleMoves: msg.maxImpossibleMoves,
        shouldAbort: () => activeJobId !== jobId,
        onProgress: (progress) => {
          if (activeJobId !== jobId) return
          post({ type: 'progress', jobId, ...progress })
        },
        onPlan: (plan) => {
          if (activeJobId !== jobId) return
          post({ type: 'plan', jobId, plan })
        },
      })
      if (activeJobId === jobId) {
        post({ type: 'done', jobId, state: response.state, plans: response.plans })
      }
    } catch (cause) {
      if (activeJobId === jobId) {
        post({
          type: 'error',
          jobId,
          message: cause instanceof Error ? cause.message : 'Không giải được trạng thái khối này.',
        })
      }
    }
  }
})
