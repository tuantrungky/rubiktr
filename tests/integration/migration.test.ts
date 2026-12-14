import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_VERSION, Store } from '../../server/db.ts';

const LEGACY_V1_DDL = `
CREATE TABLE profiles (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Bạn nhỏ',
  emoji TEXT DEFAULT '🧩',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE solves (
  id INTEGER PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  time_ms INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok',
  scramble TEXT NOT NULL,
  algorithm TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE progress (
  profile_id INTEGER NOT NULL REFERENCES profiles(id),
  lesson_id TEXT NOT NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (profile_id, lesson_id)
);
PRAGMA user_version = 1;
`;

let tempDir = '';
let store: Store | null = null;

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'rubik-migrate-'));
});

afterEach(() => {
  store?.close();
  store = null;
  rmSync(tempDir, { recursive: true, force: true });
});

describe('SQLite migration v1 -> v2', () => {
  it('adds client_id, keeps old rows, and enforces CHECK(time_ms > 0)', () => {
    const dbPath = join(tempDir, 'legacy.db');
    const legacy = new DatabaseSync(dbPath);
    legacy.exec(LEGACY_V1_DDL);
    legacy
      .prepare("INSERT INTO profiles (id, name) VALUES (1, 'Bé')")
      .run();
    legacy
      .prepare(
        "INSERT INTO solves (profile_id, time_ms, status, scramble) VALUES (1, 4321, 'ok', 'R U')",
      )
      .run();
    legacy.close();

    store = new Store(dbPath);

    expect(store.schemaVersion()).toBe(SCHEMA_VERSION);
    const solves = store.allSolvesAsc();
    expect(solves).toHaveLength(1);
    expect(solves[0].timeMs).toBe(4321);
    expect(solves[0].clientId).toBeNull();

    const columns = store.db.prepare('PRAGMA table_info(solves)').all() as Array<{
      name: string;
    }>;
    expect(columns.map((column) => column.name)).toContain('client_id');

    expect(() =>
      store?.db
        .prepare(
          "INSERT INTO solves (profile_id, time_ms, status, scramble) VALUES (1, 0, 'ok', 'R')",
        )
        .run(),
    ).toThrow();
  });

  it('is idempotent when the database is opened again', () => {
    const dbPath = join(tempDir, 'reopen.db');
    store = new Store(dbPath);
    store.close();

    store = new Store(dbPath);
    expect(store.schemaVersion()).toBe(SCHEMA_VERSION);
    expect(store.allSolvesAsc()).toEqual([]);
  });
});
