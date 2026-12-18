/**
 * server/db.ts
 *
 * Lớp truy cập SQLite dùng built-in `node:sqlite` (Node 26) — không native addon.
 * - WAL + foreign_keys + busy_timeout
 * - Tự tạo schema (PRAGMA user_version) + seed hồ sơ & cài đặt mặc định
 * - 100% truy vấn tham số hóa (?), không nối chuỗi SQL
 */

import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_LEARN_UI_PREFS } from '../shared/types.ts';

export const SCHEMA_VERSION = 2;
export const DEFAULT_PROFILE_ID = 1;
export const PLUS2_PENALTY_MS = 2000;

/** DB mặc định: server/data/app.db (có thể override bằng env DB_PATH). */
export const DEFAULT_DB_PATH = fileURLToPath(new URL('./data/app.db', import.meta.url));

/** Cài đặt UI mặc định — thay thế hoàn toàn localStorage. */
export const DEFAULT_KEYMAP: Readonly<Record<string, string>> = {
  U: 'w',
  "U'": 'w',
  D: 'x',
  "D'": 'x',
  L: 'a',
  "L'": 'a',
  R: 'd',
  "R'": 'd',
  F: 's',
  "F'": 's',
  B: 'f',
  "B'": 'f',
};

export const DEFAULT_STATE: Readonly<Record<string, unknown>> = {
  reduced_motion: false,
  animation_speed: 1,
  // null = mặc định tự động (hiện nhãn ở bài đầu); chỉ boolean là lựa chọn
  // thủ công của bé, nên reload không bật lại nhãn bé đã tắt.
  show_face_labels: null,
  timer_hold_mode: 'hold',
  sound_enabled: false,
  theme: 'light',
  keymap: DEFAULT_KEYMAP,
  free_solve_view: '3d',
  last_lesson_id: 'basic-1-notation',
  /** Thẻ hướng dẫn 3 bước ở màn hình đầu — ẩn sau khi bé bấm "Tôi hiểu rồi". */
  guide_dismissed: false,
  /** Màn Học: hiện/ẩn panel điều khiển dọc hai bên khối (tuỳ chỉnh của bé). */
  learn_panels_visible: true,
  /** Màn Học: vị trí thanh công thức bước — 'inside' trong khung khối, 'outside' ngoài khung. */
  step_notation_position: 'inside',
  /** Màn Học: tuỳ chỉnh vị trí & ẩn/hiện panel và các nút điều khiển. */
  learn_ui_prefs: DEFAULT_LEARN_UI_PREFS,
};

export type SolveStatus = 'ok' | 'plus2' | 'dnf';

export interface Profile {
  id: number;
  name: string;
  emoji: string;
  createdAt: string;
}

export interface Solve {
  id: number;
  profileId: number;
  timeMs: number;
  status: SolveStatus;
  /** time_ms + 2000 nếu plus2; null nếu dnf. */
  effectiveMs: number | null;
  scramble: string;
  algorithm: string | null;
  /** ID phía client dùng chống lưu trùng (NULL với bản ghi cũ). */
  clientId: string | null;
  /** Chuỗi ISO UTC, ví dụ 2026-12-13T15:00:00Z. */
  createdAt: string;
  createdAtMs: number;
}

export interface Progress {
  profileId: number;
  lessonId: string;
  stepIndex: number;
  completed: boolean;
  updatedAt: string;
}

export interface NewSolve {
  timeMs: number;
  status: SolveStatus;
  scramble: string;
  algorithm: string | null;
  /** Nếu trùng clientId, addSolve trả bản ghi đã có thay vì tạo bản mới. */
  clientId?: string | null;
}

export interface NewProgress {
  lessonId: string;
  stepIndex: number;
  completed: boolean;
}

export interface SolvePage {
  items: Solve[];
  total: number;
}

type Row = Record<string, unknown>;

const SOLVES_TABLE_DDL = `
CREATE TABLE IF NOT EXISTS solves (
  id INTEGER PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  time_ms INTEGER NOT NULL CHECK (time_ms > 0),
  status TEXT NOT NULL DEFAULT 'ok',  -- 'ok' | 'dnf' | 'plus2'
  scramble TEXT NOT NULL,
  algorithm TEXT,
  client_id TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
`;

const DDL = `
CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Bạn nhỏ',
  emoji TEXT DEFAULT '🧩',
  created_at TEXT DEFAULT (datetime('now'))
);

${SOLVES_TABLE_DDL}

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS progress (
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  lesson_id TEXT NOT NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (profile_id, lesson_id)
);
`;

const INDEX_DDL = `
CREATE INDEX IF NOT EXISTS idx_solves_profile_created
  ON solves(profile_id, created_at, id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_solves_client_id
  ON solves(client_id);
`;

const SOLVE_COLUMNS = `
  id, profile_id, time_ms, status, scramble, algorithm, client_id, created_at,
  CAST(strftime('%s', created_at) AS INTEGER) * 1000 AS created_at_ms
`;

function toIso(sqliteDate: string): string {
  return `${sqliteDate.replace(' ', 'T')}Z`;
}

function effectiveMs(timeMs: number, status: SolveStatus): number | null {
  if (status === 'dnf') return null;
  return status === 'plus2' ? timeMs + PLUS2_PENALTY_MS : timeMs;
}

function mapProfile(row: Row): Profile {
  const createdAt = row.created_at === null || row.created_at === undefined ? '' : String(row.created_at);
  return {
    id: Number(row.id),
    name: String(row.name),
    emoji: String(row.emoji ?? '🧩'),
    createdAt: createdAt === '' ? '' : toIso(createdAt),
  };
}

function mapSolve(row: Row): Solve {
  const timeMs = Number(row.time_ms);
  const status = String(row.status) as SolveStatus;
  return {
    id: Number(row.id),
    profileId: Number(row.profile_id),
    timeMs,
    status,
    effectiveMs: effectiveMs(timeMs, status),
    scramble: String(row.scramble),
    algorithm: row.algorithm === null || row.algorithm === undefined ? null : String(row.algorithm),
    clientId: row.client_id === null || row.client_id === undefined ? null : String(row.client_id),
    createdAt: toIso(String(row.created_at)),
    createdAtMs: Number(row.created_at_ms ?? 0),
  };
}

function mapProgress(row: Row): Progress {
  return {
    profileId: Number(row.profile_id),
    lessonId: String(row.lesson_id),
    stepIndex: Number(row.step_index),
    completed: Number(row.completed) === 1,
    updatedAt: String(row.updated_at ?? ''),
  };
}

export function resolveDbPath(): string {
  const fromEnv = process.env.DB_PATH;
  return fromEnv && fromEnv.trim() !== '' ? resolve(fromEnv) : DEFAULT_DB_PATH;
}

export class Store {
  readonly db: DatabaseSync;
  readonly path: string;

  constructor(dbPath: string = resolveDbPath()) {
    this.path = dbPath;
    mkdirSync(dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.migrate();
    this.seed();
  }

  private migrate(): void {
    // Migration chạy idempotent mỗi lần mở DB: CREATE IF NOT EXISTS + thêm cột
    // client_id nếu thiếu + thêm CHECK(time_ms > 0) nếu bảng cũ chưa có.
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.exec(DDL);
      this.ensureSolveClientId();
      this.ensureSolveTimeCheck();
      this.db.exec(INDEX_DDL);
      this.db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  private solveTableSql(): string {
    const row = this.db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'solves'")
      .get() as Row | undefined;
    return typeof row?.sql === 'string' ? row.sql : '';
  }

  /** DB version 1 chưa có cột client_id — thêm bằng ALTER, an toàn với dữ liệu cũ. */
  private ensureSolveClientId(): void {
    const columns = this.db.prepare('PRAGMA table_info(solves)').all() as Row[];
    const hasClientId = columns.some((column) => String(column.name) === 'client_id');
    if (!hasClientId) {
      this.db.exec('ALTER TABLE solves ADD COLUMN client_id TEXT');
    }
  }

  /** SQLite không ALTER được CHECK: nếu bảng cũ thiếu ràng buộc thì dựng lại bảng. */
  private ensureSolveTimeCheck(): void {
    if (/CHECK\s*\(\s*time_ms\s*>\s*0\s*\)/i.test(this.solveTableSql())) return;

    this.db.exec('ALTER TABLE solves RENAME TO solves_legacy');
    this.db.exec(SOLVES_TABLE_DDL);
    this.db.exec(`
      INSERT INTO solves (id, profile_id, time_ms, status, scramble, algorithm, client_id, created_at)
      SELECT
        id,
        profile_id,
        CASE WHEN time_ms > 0 THEN time_ms ELSE 1 END,
        status,
        scramble,
        algorithm,
        client_id,
        created_at
      FROM solves_legacy
    `);
    this.db.exec('DROP TABLE solves_legacy');
  }

  private seed(): void {
    this.db
      .prepare('INSERT OR IGNORE INTO profiles (id, name, emoji) VALUES (?, ?, ?)')
      .run(DEFAULT_PROFILE_ID, 'Bạn nhỏ', '🧊');

    const insertState = this.db.prepare('INSERT OR IGNORE INTO app_state (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(DEFAULT_STATE)) {
      insertState.run(key, JSON.stringify(value));
    }
  }

  schemaVersion(): number {
    const row = this.db.prepare('PRAGMA user_version').get() as Row | undefined;
    return Number(row?.user_version ?? 0);
  }

  getProfile(): Profile {
    const row = this.db
      .prepare('SELECT id, name, emoji, created_at FROM profiles WHERE id = ?')
      .get(DEFAULT_PROFILE_ID) as Row | undefined;
    if (row) return mapProfile(row);
    // Phòng trường hợp DB bị xoá tay: tạo lại hồ sơ mặc định.
    this.seed();
    const recreated = this.db
      .prepare('SELECT id, name, emoji, created_at FROM profiles WHERE id = ?')
      .get(DEFAULT_PROFILE_ID) as Row;
    return mapProfile(recreated);
  }

  updateProfile(patch: { name?: string; emoji?: string }): Profile {
    const current = this.getProfile();
    this.db
      .prepare('UPDATE profiles SET name = ?, emoji = ? WHERE id = ?')
      .run(patch.name ?? current.name, patch.emoji ?? current.emoji, DEFAULT_PROFILE_ID);
    return this.getProfile();
  }

  listSolves(limit: number, offset: number): SolvePage {
    const countRow = this.db
      .prepare('SELECT COUNT(*) AS total FROM solves WHERE profile_id = ?')
      .get(DEFAULT_PROFILE_ID) as Row;
    const rows = this.db
      .prepare(
        `SELECT ${SOLVE_COLUMNS} FROM solves
         WHERE profile_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
      )
      .all(DEFAULT_PROFILE_ID, limit, offset) as Row[];
    return { items: rows.map(mapSolve), total: Number(countRow.total) };
  }

  /** Toàn bộ lượt giải, cũ → mới (đúng thứ tự shared/stats.ts yêu cầu). */
  allSolvesAsc(): Solve[] {
    const rows = this.db
      .prepare(
        `SELECT ${SOLVE_COLUMNS} FROM solves
         WHERE profile_id = ?
         ORDER BY created_at ASC, id ASC`,
      )
      .all(DEFAULT_PROFILE_ID) as Row[];
    return rows.map(mapSolve);
  }

  private findSolveByClientId(clientId: string): Solve | null {
    const row = this.db
      .prepare(`SELECT ${SOLVE_COLUMNS} FROM solves WHERE client_id = ?`)
      .get(clientId) as Row | undefined;
    return row ? mapSolve(row) : null;
  }

  /**
   * Thêm lượt giải. Nếu clientId đã tồn tại (double-click / retry mạng),
   * trả lại bản ghi cũ thay vì tạo bản trùng (idempotent).
   */
  addSolve(input: NewSolve): Solve {
    const clientId =
      typeof input.clientId === 'string' && input.clientId.trim() !== ''
        ? input.clientId.trim()
        : null;

    if (clientId) {
      const existing = this.findSolveByClientId(clientId);
      if (existing) return existing;
    }

    try {
      const result = this.db
        .prepare(
          `INSERT INTO solves (profile_id, time_ms, status, scramble, algorithm, client_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          DEFAULT_PROFILE_ID,
          input.timeMs,
          input.status,
          input.scramble,
          input.algorithm,
          clientId,
        );
      const row = this.db
        .prepare(`SELECT ${SOLVE_COLUMNS} FROM solves WHERE id = ?`)
        .get(Number(result.lastInsertRowid)) as Row;
      return mapSolve(row);
    } catch (error) {
      // Hai request đồng thời cùng clientId: unique index chặn request sau,
      // khi đó trả về bản ghi vừa được request trước tạo.
      if (clientId) {
        const existing = this.findSolveByClientId(clientId);
        if (existing) return existing;
      }
      throw error;
    }
  }

  /** Chỉ đổi cờ hình phạt; không bao giờ sửa thời gian/scramble/clientId. */
  updateSolveStatus(id: number, status: SolveStatus): Solve | null {
    const result = this.db
      .prepare('UPDATE solves SET status = ? WHERE id = ? AND profile_id = ?')
      .run(status, id, DEFAULT_PROFILE_ID);
    if (Number(result.changes) === 0) return null;
    const row = this.db
      .prepare(`SELECT ${SOLVE_COLUMNS} FROM solves WHERE id = ? AND profile_id = ?`)
      .get(id, DEFAULT_PROFILE_ID) as Row;
    return mapSolve(row);
  }

  /** Xóa một lượt giải của hồ sơ hiện tại. Trả false khi không tìm thấy. */
  deleteSolve(id: number): boolean {
    const result = this.db
      .prepare('DELETE FROM solves WHERE id = ? AND profile_id = ?')
      .run(id, DEFAULT_PROFILE_ID);
    return Number(result.changes) > 0;
  }

  getProgress(lessonId: string): Progress | null {
    const row = this.db
      .prepare(
        `SELECT profile_id, lesson_id, step_index, completed, updated_at
         FROM progress WHERE profile_id = ? AND lesson_id = ?`,
      )
      .get(DEFAULT_PROFILE_ID, lessonId) as Row | undefined;
    return row ? mapProgress(row) : null;
  }

  listProgress(): Progress[] {
    const rows = this.db
      .prepare(
        `SELECT profile_id, lesson_id, step_index, completed, updated_at
         FROM progress WHERE profile_id = ?
         ORDER BY lesson_id ASC`,
      )
      .all(DEFAULT_PROFILE_ID) as Row[];
    return rows.map(mapProgress);
  }

  /** Upsert không tụt tiến độ: giữ MAX(step_index), MAX(completed). */
  upsertProgress(input: NewProgress): Progress {
    this.db
      .prepare(
        `INSERT INTO progress (profile_id, lesson_id, step_index, completed)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(profile_id, lesson_id) DO UPDATE SET
           step_index = MAX(progress.step_index, excluded.step_index),
           completed = MAX(progress.completed, excluded.completed),
           updated_at = datetime('now')`,
      )
      .run(DEFAULT_PROFILE_ID, input.lessonId, input.stepIndex, input.completed ? 1 : 0);
    return this.getProgress(input.lessonId) as Progress;
  }

  getStateValue(key: string): unknown {
    const row = this.db.prepare('SELECT value FROM app_state WHERE key = ?').get(key) as Row | undefined;
    if (!row) return undefined;
    try {
      return JSON.parse(String(row.value));
    } catch {
      return String(row.value);
    }
  }

  getAllState(): Record<string, unknown> {
    const rows = this.db.prepare('SELECT key, value FROM app_state ORDER BY key ASC').all() as Row[];
    const values: Record<string, unknown> = {};
    for (const row of rows) {
      const key = String(row.key);
      try {
        values[key] = JSON.parse(String(row.value));
      } catch {
        values[key] = String(row.value);
      }
    }
    return values;
  }

  setStateValue(key: string, value: unknown): void {
    this.db
      .prepare(
        `INSERT INTO app_state (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(key, JSON.stringify(value));
  }

  close(): void {
    this.db.close();
  }
}
