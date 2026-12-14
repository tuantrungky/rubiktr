/**
 * shared/stats.ts
 *
 * Thống kê thời gian giải theo chuẩn WCA (rút gọn cho MVP):
 *  - Best: thời gian hiệu lực nhỏ nhất trong các lượt không DNF.
 *  - Mean (WCA): trung bình cộng toàn bộ lượt; nếu có bất kỳ DNF thì Mean = null (DNF).
 *    Riêng `computeStats` dùng `computeMeanOfValid` để dashboard trẻ em vẫn có Mean
 *    hữu ích khi lịch sử có một vài lượt DNF.
 *  - Ao5 / Ao12:
 *      + Cần đủ N lượt gần nhất, nếu thiếu -> null.
 *      + 0 DNF: bỏ lượt nhanh nhất và chậm nhất, lấy trung bình N-2 lượt còn lại.
 *      + 1 DNF: DNF lấy vị trí chậm nhất nên bỏ chậm nhất thực tế, lấy trung bình N-2 lượt hợp lệ còn lại.
 *      + >= 2 DNF: average = DNF (null).
 *  - +2: cộng 2000ms vào thời gian hiệu lực.
 *  - Làm tròn kết quả về mili-giây.
 *
 * Quy ước thứ tự: mảng đầu vào xếp từ CŨ đến MỚI (phần tử cuối là lượt gần nhất),
 * đúng thứ tự tự nhiên khi đọc từ SQLite `ORDER BY created_at ASC, id ASC`.
 */

import type {
  NormalizedSolve,
  Penalty,
  SolveRecord,
  StatsSummary,
} from './types.js';

const PENALTIES: readonly Penalty[] = ['NONE', 'PLUS2', 'DNF'];
export const PLUS2_PENALTY_MS = 2000;

function assertPositiveTime(timeMs: number): void {
  if (typeof timeMs !== 'number' || !Number.isFinite(timeMs) || timeMs <= 0) {
    throw new RangeError(`Thời gian giải phải là số dương hữu hạn (nhận ${String(timeMs)})`);
  }
}

/** Tính thời gian hiệu lực: null nếu DNF, timeMs + 2000 nếu +2. */
export function effectiveTimeMs(timeMs: number, penalty: Penalty = 'NONE'): number | null {
  assertPositiveTime(timeMs);
  if (!PENALTIES.includes(penalty)) {
    throw new RangeError(`Penalty không hợp lệ: ${String(penalty)}`);
  }
  if (penalty === 'DNF') return null;
  return penalty === 'PLUS2' ? timeMs + PLUS2_PENALTY_MS : timeMs;
}

/** Chuẩn hoá một lượt giải. */
export function normalizeSolve(solve: SolveRecord): NormalizedSolve {
  const penalty = solve.penalty ?? 'NONE';
  const effectiveMs = effectiveTimeMs(solve.timeMs, penalty);
  return {
    timeMs: solve.timeMs,
    penalty,
    effectiveMs,
    isDnf: effectiveMs === null,
  };
}

/** Chuẩn hoá cả danh sách. */
export function normalizeSolves(solves: readonly SolveRecord[]): NormalizedSolve[] {
  return solves.map(normalizeSolve);
}

/** Best: thời gian hiệu lực nhỏ nhất, bỏ qua DNF. Null nếu không có lượt hợp lệ. */
export function computeBest(solves: readonly SolveRecord[]): number | null {
  let best: number | null = null;
  for (const solve of solves) {
    const normalized = normalizeSolve(solve);
    if (normalized.effectiveMs === null) continue;
    if (best === null || normalized.effectiveMs < best) best = normalized.effectiveMs;
  }
  return best;
}

/**
 * Mean chuẩn WCA: trung bình cộng tất cả lượt, làm tròn ms.
 * Có bất kỳ DNF nào -> null (mean bị DNF). Danh sách rỗng -> null.
 */
export function computeMean(solves: readonly SolveRecord[]): number | null {
  if (solves.length === 0) return null;
  let total = 0;
  for (const solve of solves) {
    const normalized = normalizeSolve(solve);
    if (normalized.effectiveMs === null) return null;
    total += normalized.effectiveMs;
  }
  return Math.round(total / solves.length);
}

/** Mean chỉ trên các lượt hợp lệ (bỏ DNF) — tiện cho dashboard thân thiện trẻ em. */
export function computeMeanOfValid(solves: readonly SolveRecord[]): number | null {
  let total = 0;
  let count = 0;
  for (const solve of solves) {
    const normalized = normalizeSolve(solve);
    if (normalized.effectiveMs === null) continue;
    total += normalized.effectiveMs;
    count += 1;
  }
  return count === 0 ? null : Math.round(total / count);
}

interface AverageDetail {
  /** null khi chưa đủ lượt hoặc average bị DNF. */
  readonly ms: number | null;
  /** true khi cửa sổ có >= 2 DNF (khác với "chưa đủ lượt"). */
  readonly isDnf: boolean;
}

/**
 * Chi tiết Average of N theo WCA trên N lượt CUỐI CÙNG của mảng.
 * Tách `isDnf` để UI hiển thị "DNF" thay vì "—" khi có >= 2 DNF.
 */
function averageOfNDetail(solves: readonly SolveRecord[], n: number): AverageDetail {
  if (!Number.isInteger(n) || n < 3) {
    throw new RangeError(`N của average phải là số nguyên >= 3 (nhận ${String(n)})`);
  }
  if (solves.length < n) return { ms: null, isDnf: false };

  const window = solves.slice(solves.length - n).map(normalizeSolve);
  const dnfCount = window.filter((solve) => solve.isDnf).length;
  if (dnfCount >= 2) return { ms: null, isDnf: true };

  const validTimes = window
    .filter((solve): solve is NormalizedSolve & { effectiveMs: number } => solve.effectiveMs !== null)
    .map((solve) => solve.effectiveMs)
    .sort((a, b) => a - b);

  // 0 DNF: bỏ nhanh nhất + chậm nhất. 1 DNF: DNF chính là "chậm nhất" nên chỉ bỏ nhanh nhất.
  const trimmed = dnfCount === 0 ? validTimes.slice(1, -1) : validTimes.slice(1);
  if (trimmed.length === 0) return { ms: null, isDnf: dnfCount >= 2 };

  const total = trimmed.reduce((sum, value) => sum + value, 0);
  return { ms: Math.round(total / trimmed.length), isDnf: false };
}

/**
 * Average of N theo WCA trên N lượt CUỐI CÙNG của mảng.
 * Trả null nếu chưa đủ N lượt hoặc có >= 2 DNF.
 */
export function computeAverageOfN(solves: readonly SolveRecord[], n: number): number | null {
  return averageOfNDetail(solves, n).ms;
}

/** Ao5 của 5 lượt gần nhất. */
export function computeAo5(solves: readonly SolveRecord[]): number | null {
  return computeAverageOfN(solves, 5);
}

/** Ao12 của 12 lượt gần nhất. */
export function computeAo12(solves: readonly SolveRecord[]): number | null {
  return computeAverageOfN(solves, 12);
}

/** Average of N nhỏ nhất trên mọi cửa sổ N lượt liên tiếp trong lịch sử. */
export function computeBestAverageOfN(solves: readonly SolveRecord[], n: number): number | null {
  if (!Number.isInteger(n) || n < 3) {
    throw new RangeError(`N của average phải là số nguyên >= 3 (nhận ${String(n)})`);
  }
  if (solves.length < n) return null;

  let best: number | null = null;
  for (let end = n; end <= solves.length; end += 1) {
    const average = computeAverageOfN(solves.slice(0, end), n);
    if (average !== null && (best === null || average < best)) best = average;
  }
  return best;
}

/** Tổng hợp Best / Mean / current + best Ao5 / Ao12. */
export function computeStats(solves: readonly SolveRecord[]): StatsSummary {
  const ao5 = averageOfNDetail(solves, 5);
  const ao12 = averageOfNDetail(solves, 12);
  return {
    totalSolves: solves.length,
    validSolves: normalizeSolves(solves).filter((solve) => !solve.isDnf).length,
    bestMs: computeBest(solves),
    // Dashboard thân thiện trẻ em: Mean bỏ qua DNF (hết lượt hợp lệ -> null -> "—").
    meanMs: computeMeanOfValid(solves),
    currentAo5Ms: ao5.ms,
    currentAo5IsDnf: ao5.isDnf,
    bestAo5Ms: computeBestAverageOfN(solves, 5),
    currentAo12Ms: ao12.ms,
    currentAo12IsDnf: ao12.isDnf,
    bestAo12Ms: computeBestAverageOfN(solves, 12),
  };
}

/** Đổi penalty của một lượt (dùng cho PATCH /api/attempts/:id). */
export function withPenalty(solve: SolveRecord, penalty: Penalty): NormalizedSolve {
  return normalizeSolve({ ...solve, penalty });
}

/**
 * Chuyển số ms sang chuỗi giây kiểu timer, ví dụ 34250 -> "34.25".
 * - null (DNF) -> "DNF"
 * - NaN/Infinity -> "—" (không bao giờ render "NaN")
 * - Làm tròn về centisecond TRƯỚC khi chia phút để không ra "60.00"/"1:60.00".
 */
export function formatTimeMs(ms: number | null): string {
  if (ms === null) return 'DNF';
  if (!Number.isFinite(ms)) return '—';

  const totalCentiseconds = Math.max(0, Math.round(ms / 10));
  const safeMs = totalCentiseconds * 10;
  const minutes = Math.floor(safeMs / 60000);
  const seconds = (safeMs % 60000) / 1000;
  if (minutes > 0) {
    return `${minutes}:${seconds.toFixed(2).padStart(5, '0')}`;
  }
  return seconds.toFixed(2);
}
