/**
 * server/routes.ts
 *
 * REST API /api/* — JSON thuần, không framework.
 * Mọi lỗi trả { error, code } với thông điệp tiếng Việt thân thiện.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';
import { isValidNotation } from '../shared/notation.ts';
import { computeStats } from '../shared/stats.ts';
import { validateLearnUiPrefs } from '../shared/types.ts';
import {
  DEFAULT_PLANS,
  solveMultiPlan,
  SolveError,
  type ColorScheme,
  type PlanKind,
} from '../src/solver/multiplan.ts';
import { DEFAULT_STATE, type Solve, type SolveStatus, type Store } from './db.ts';

const MAX_BODY_BYTES = 1_000_000;
const MAX_SOLVE_TIME_MS = 24 * 60 * 60 * 1000;
/** Chỉ các cài đặt UI đã biết mới được ghi qua PUT /api/state. */
const STATE_KEY_WHITELIST = new Set(Object.keys(DEFAULT_STATE));

type Penalty = 'NONE' | 'PLUS2' | 'DNF';
type JsonObject = Record<string, unknown>;

interface RouteResult {
  status: number;
  body: unknown;
}

class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, message: string, code = 'VALIDATION_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function fail(message: string): never {
  throw new ApiError(400, message, 'VALIDATION_ERROR');
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(payload);
}

async function readJson(req: IncomingMessage): Promise<JsonObject> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw new ApiError(413, 'Dữ liệu gửi lên quá lớn.', 'PAYLOAD_TOO_LARGE');
    }
    chunks.push(buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (text === '') fail('Nội dung JSON không được để trống.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    fail('Nội dung JSON không hợp lệ.');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    fail('Nội dung phải là một object JSON.');
  }
  return parsed as JsonObject;
}

/* ----------------------------- Validation ------------------------------ */

function parseNumber(value: unknown, message: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(message);
  return value;
}

function parsePositiveInt(value: unknown, message: string, max: number): number {
  const num = Math.round(parseNumber(value, message));
  if (num <= 0 || num > max) fail(message);
  return num;
}

function parseNonNegativeInt(value: unknown, message: string): number {
  const num = Math.round(parseNumber(value, message));
  if (num < 0) fail(message);
  return num;
}

function parseOptionalText(value: unknown, message: string, maxLength: number): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') fail(message);
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.length > maxLength) fail(message);
  return trimmed;
}

/** clientId tuỳ chọn (UUID hoặc chuỗi an toàn) dùng chống ghi trùng. */
function parseClientId(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') fail('clientId phải là chuỗi.');
  const trimmed = value.trim();
  if (trimmed === '') return null;
  if (trimmed.length > 64 || !/^[a-zA-Z0-9._:-]+$/.test(trimmed)) {
    fail('clientId không hợp lệ (tối đa 64 ký tự chữ, số, dấu chấm, gạch, hai chấm).');
  }
  return trimmed;
}

function parseStatus(body: JsonObject, required = false): SolveStatus {
  const raw = body.status ?? body.penalty;
  if (raw === undefined || raw === null) {
    if (required) fail('Thiếu trạng thái. Gửi "status": "ok", "plus2" hoặc "dnf".');
    return 'ok';
  }
  if (typeof raw !== 'string') fail('status phải là "ok", "plus2" hoặc "dnf".');
  switch (raw.trim().toLowerCase()) {
    case 'ok':
    case 'none':
      return 'ok';
    case 'plus2':
    case '+2':
      return 'plus2';
    case 'dnf':
      return 'dnf';
    default:
      fail('status phải là "ok", "plus2" hoặc "dnf".');
  }
}

function parseStateKey(value: unknown): string {
  if (typeof value !== 'string') fail('Thiếu khóa cài đặt (key).');
  const key = value.trim();
  if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(key)) {
    fail('Khóa cài đặt chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang (tối đa 64 ký tự).');
  }
  return key;
}

/**
 * Schema từng khóa có cấu trúc riêng (còn lại giữ hành vi cũ: nhận giá trị bất kỳ).
 * Chặn giá trị hỏng trước khi ghi SQLite — client có fallback mặc định khi đọc lại.
 */
function validateStateValue(key: string, value: unknown): void {
  switch (key) {
    case 'learn_panels_visible':
      if (typeof value !== 'boolean') fail('learn_panels_visible phải là true/false.');
      break;
    case 'step_notation_position':
      if (value !== 'inside' && value !== 'outside') {
        fail('step_notation_position phải là "inside" hoặc "outside".');
      }
      break;
    case 'learn_ui_prefs': {
      const error = validateLearnUiPrefs(value);
      if (error) fail(error);
      break;
    }
    default:
      break;
  }
}

function parseLimit(url: URL): number {
  const raw = url.searchParams.get('limit');
  if (raw === null || raw === '') return 100;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 200) {
    fail('limit phải là số nguyên từ 1 đến 200.');
  }
  return value;
}

function parseOffset(url: URL): number {
  const raw = url.searchParams.get('offset');
  if (raw === null || raw === '') return 0;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) fail('offset phải là số nguyên không âm.');
  return value;
}

/* ------------------------------- Mapping ------------------------------- */

function statusToPenalty(status: SolveStatus): Penalty {
  if (status === 'dnf') return 'DNF';
  if (status === 'plus2') return 'PLUS2';
  return 'NONE';
}

function solveBody(solve: Solve) {
  return {
    id: solve.id,
    profileId: solve.profileId,
    timeMs: solve.timeMs,
    status: solve.status,
    effectiveMs: solve.effectiveMs,
    penalty: statusToPenalty(solve.status),
    scramble: solve.scramble,
    algorithm: solve.algorithm,
    clientId: solve.clientId,
    createdAt: solve.createdAt,
    createdAtMs: solve.createdAtMs,
  };
}

/* ------------------------------- Router -------------------------------- */

async function dispatch(req: IncomingMessage, url: URL, store: Store): Promise<RouteResult> {
  const method = (req.method ?? 'GET').toUpperCase();
  const path = url.pathname.replace(/\/+$/, '') || '/';

  const solveMatch = /^\/api\/solves\/(\d+)$/.exec(path);
  if (solveMatch && (method === 'PATCH' || method === 'DELETE')) {
    const id = Number(solveMatch[1]);
    if (!Number.isInteger(id) || id <= 0) {
      fail('id lượt giải phải là số nguyên dương.');
    }
    if (method === 'DELETE') {
      if (!store.deleteSolve(id)) {
        throw new ApiError(404, 'Không tìm thấy lượt giải này.', 'NOT_FOUND');
      }
      return { status: 200, body: { deleted: true, id } };
    }

    const body = await readJson(req);
    const status = parseStatus(body, true);
    const updated = store.updateSolveStatus(id, status);
    if (!updated) {
      throw new ApiError(404, 'Không tìm thấy lượt giải này.', 'NOT_FOUND');
    }
    return { status: 200, body: solveBody(updated) };
  }

  switch (`${method} ${path}`) {
    case 'GET /api/health':
      return {
        status: 200,
        body: {
          ok: true,
          db: 'connected',
          schemaVersion: store.schemaVersion(),
          serverTime: Date.now(),
        },
      };

    case 'GET /api/profile': {
      const profile = store.getProfile();
      return {
        status: 200,
        body: {
          ...profile,
          displayName: profile.name,
          avatarEmoji: profile.emoji,
        },
      };
    }

    case 'PUT /api/profile': {
      const body = await readJson(req);
      const rawName = body.name ?? body.displayName;
      const rawEmoji = body.emoji ?? body.avatarEmoji;
      if (rawName === undefined && rawEmoji === undefined) {
        fail('Cần gửi ít nhất tên (name) hoặc emoji.');
      }

      const patch: { name?: string; emoji?: string } = {};
      if (rawName !== undefined) {
        if (typeof rawName !== 'string') fail('Tên hồ sơ phải là chuỗi.');
        const name = rawName.trim();
        if (name === '' || name.length > 30) {
          fail('Tên hồ sơ phải có từ 1 đến 30 ký tự.');
        }
        patch.name = name;
      }
      if (rawEmoji !== undefined) {
        if (typeof rawEmoji !== 'string') fail('Emoji hồ sơ phải là chuỗi.');
        const emoji = rawEmoji.trim();
        if (emoji === '' || emoji.length > 32 || [...emoji].length > 8) {
          fail('Emoji hồ sơ không hợp lệ.');
        }
        patch.emoji = emoji;
      }

      const profile = store.updateProfile(patch);
      return {
        status: 200,
        body: {
          ...profile,
          displayName: profile.name,
          avatarEmoji: profile.emoji,
        },
      };
    }

    case 'GET /api/solves': {
      const page = store.listSolves(parseLimit(url), parseOffset(url));
      return {
        status: 200,
        body: { items: page.items.map(solveBody), total: page.total },
      };
    }

    case 'POST /api/solves': {
      const body = await readJson(req);
      const timeMs = parsePositiveInt(body.timeMs, 'timeMs phải là số nguyên dương (mili-giây).', MAX_SOLVE_TIME_MS);
      const status = parseStatus(body);

      if (typeof body.scramble !== 'string' || body.scramble.trim() === '') {
        fail('Thiếu chuỗi scramble.');
      }
      const scramble = body.scramble.trim();
      if (scramble.length > 500) fail('Scramble quá dài (tối đa 500 ký tự).');
      if (!isValidNotation(scramble)) {
        fail("Scramble không hợp lệ. Dùng ký hiệu như R, U2, F' (cách nhau bằng dấu cách).");
      }

      const algorithm = parseOptionalText(body.algorithm, 'algorithm phải là chuỗi (tối đa 500 ký tự).', 500);
      const clientId = parseClientId(body.clientId);

      const solve = store.addSolve({ timeMs, status, scramble, algorithm, clientId });
      return { status: 200, body: solveBody(solve) };
    }

    case 'GET /api/stats': {
      const solves = store.allSolvesAsc().map((solve) => ({
        timeMs: solve.timeMs,
        penalty: statusToPenalty(solve.status),
      }));
      const summary = computeStats(solves);
      return {
        status: 200,
        body: {
          ...summary,
          best: summary.bestMs,
          mean: summary.meanMs,
          ao5: summary.currentAo5Ms,
          ao12: summary.currentAo12Ms,
          bestAo5: summary.bestAo5Ms,
          bestAo12: summary.bestAo12Ms,
          count: summary.totalSolves,
          validCount: summary.validSolves,
        },
      };
    }

    case 'GET /api/progress': {
      const lessonId = url.searchParams.get('lessonId');
      if (lessonId !== null && lessonId !== '') {
        if (lessonId.length > 100) fail('lessonId quá dài.');
        const progress = store.getProgress(lessonId);
        return {
          status: 200,
          body: progress ?? {
            profileId: 1,
            lessonId,
            stepIndex: 0,
            completed: false,
            updatedAt: null,
          },
        };
      }
      const items = store.listProgress();
      return { status: 200, body: { items, total: items.length } };
    }

    case 'PUT /api/progress': {
      const body = await readJson(req);
      if (typeof body.lessonId !== 'string' || body.lessonId.trim() === '') {
        fail('Thiếu lessonId.');
      }
      const lessonId = body.lessonId.trim();
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(lessonId)) {
        fail('lessonId không hợp lệ.');
      }

      const stepIndex =
        body.stepIndex === undefined
          ? 0
          : parseNonNegativeInt(body.stepIndex, 'stepIndex phải là số nguyên không âm.');

      let completed = false;
      if (body.completed !== undefined) {
        if (typeof body.completed === 'boolean') completed = body.completed;
        else if (body.completed === 0 || body.completed === 1) completed = body.completed === 1;
        else fail('completed phải là true/false (hoặc 1/0).');
      }

      return {
        status: 200,
        body: store.upsertProgress({ lessonId, stepIndex, completed }),
      };
    }

    case 'GET /api/state': {
      const key = url.searchParams.get('key');
      if (key !== null && key !== '') {
        const validKey = parseStateKey(key);
        const value = store.getStateValue(validKey);
        return { status: 200, body: { key: validKey, value: value === undefined ? null : value } };
      }
      return { status: 200, body: { values: store.getAllState() } };
    }

    case 'PUT /api/state': {
      const body = await readJson(req);
      const key = parseStateKey(body.key ?? url.searchParams.get('key') ?? undefined);
      if (!STATE_KEY_WHITELIST.has(key)) {
        fail('Khóa cài đặt này không được hỗ trợ.');
      }
      if (!Object.prototype.hasOwnProperty.call(body, 'value')) {
        fail('Thiếu trường value.');
      }
      validateStateValue(key, body.value);
      store.setStateValue(key, body.value);
      return { status: 200, body: { key, value: body.value } };
    }

    case 'POST /api/solve/multiplan': {
      const body = await readJson(req);
      const scramble = typeof body.scramble === 'string' ? body.scramble.trim() : undefined;
      const state = typeof body.state === 'string' ? body.state.trim() : undefined;
      if (!scramble && !state) {
        fail('Cần gửi scramble hoặc state (54 ký tự màu) để tìm lời giải.');
      }
      if (scramble && !isValidNotation(scramble)) {
        fail('Scramble không hợp lệ.');
      }

      let plans: PlanKind[] | undefined;
      if (body.plans !== undefined) {
        if (!Array.isArray(body.plans)) fail('plans phải là mảng.');
        const allowed = new Set<PlanKind>(DEFAULT_PLANS);
        plans = body.plans.map((item) => {
          if (typeof item !== 'string' || !allowed.has(item as PlanKind)) {
            fail('Tên phương án giải không hợp lệ.');
          }
          return item as PlanKind;
        });
      }

      let timeBudgetMs: number | undefined;
      if (body.timeBudgetMs !== undefined) {
        const raw = parsePositiveInt(body.timeBudgetMs, 'timeBudgetMs không hợp lệ.', 10_000);
        timeBudgetMs = Math.max(100, raw);
      }

      const colorScheme = (body.colorScheme ?? null) as ColorScheme | null;
      try {
        const result = solveMultiPlan({ scramble, state, colorScheme, plans, timeBudgetMs });
        return { status: 200, body: result };
      } catch (error) {
        if (error instanceof SolveError) {
          throw new ApiError(400, error.message, 'INVALID_CUBE_STATE');
        }
        throw error;
      }
    }

    default:
      throw new ApiError(404, 'Không tìm thấy API này.', 'NOT_FOUND');
  }
}

/** Trả về handler API. Luôn ghi response (kể cả lỗi), không ném ra ngoài. */
export function createApiHandler(store: Store) {
  return async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const url = new URL(req.url ?? '/', 'https://localhost');
      const result = await dispatch(req, url, store);
      sendJson(res, result.status, result.body);
    } catch (error) {
      if (error instanceof ApiError) {
        sendJson(res, error.status, { error: error.message, code: error.code });
        return;
      }
      console.error('[api] Lỗi không mong đợi:', error);
      sendJson(res, 500, {
        error: 'Máy chủ gặp lỗi khi xử lý yêu cầu. Bé thử lại nhé!',
        code: 'INTERNAL_ERROR',
      });
    }
  };
}
