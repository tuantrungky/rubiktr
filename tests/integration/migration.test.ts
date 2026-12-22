import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getProgress,
  getProgressList,
  getSolves,
  getState,
  getStats,
  postSolve,
  putProgress,
  putState,
} from '../../src/api';
import { normalizeLearnUiPrefs } from '../../shared/types';

function installPersistentStorage(backing: Map<string, string>) {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => {
      backing.set(key, String(value));
    },
    removeItem: (key: string) => {
      backing.delete(key);
    },
    clear: () => backing.clear(),
    key: (index: number) => [...backing.keys()][index] ?? null,
    get length() {
      return backing.size;
    },
  });
}

let backingStore: Map<string, string>;

beforeEach(() => {
  backingStore = new Map<string, string>();
  installPersistentStorage(backingStore);
  vi.stubGlobal('crypto', {
    randomUUID: () => `uuid-${Math.random().toString(16).slice(2)}`,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('localStorage legacy schema & reload persistence', () => {
  it('keeps legacy rows without clientId/effectiveMs, filters invalid timeMs <= 0, and upgrades partial learn_ui_prefs', async () => {
    // Dữ liệu legacy thiếu clientId/effectiveMs và có 1 bản ghi hỏng timeMs=0.
    backingStore.set(
      'rubik-trainer-solves',
      JSON.stringify({
        items: [
          {
            id: 1,
            timeMs: 4321,
            status: 'ok',
            scramble: 'R U',
            algorithm: null,
            createdAt: '2026-12-14T00:00:00.000Z',
          },
          {
            id: 2,
            timeMs: 0,
            status: 'ok',
            scramble: 'R',
            algorithm: null,
            createdAt: '2026-12-14T00:01:00.000Z',
          },
        ],
        total: 2,
        lastId: 2,
      }),
    );

    // Schema cũ của learn_ui_prefs thiếu các key nút mới thêm.
    backingStore.set(
      'rubik-trainer-state',
      JSON.stringify({
        learn_ui_prefs: {
          panelPlacement: 'outside',
          leftCollapsed: true,
          visibleButtons: { prev: false, next: true },
        },
      }),
    );

    const stats = await getStats();
    expect(stats.totalSolves).toBe(1);
    expect(stats.validSolves).toBe(1);
    expect(stats.bestMs).toBe(4321);

    // Ghi thêm lượt hợp lệ tiếp theo không đè id cũ, từ chối timeMs <= 0.
    expect(await postSolve({ timeMs: 0, status: 'ok', scramble: 'R' })).toEqual({ ok: false });
    const next = await postSolve({
      timeMs: 3500,
      status: 'ok',
      scramble: "R U R'",
      clientId: 'new-after-legacy',
    });
    expect(next).toEqual({ ok: true, solveId: 3 });

    const solves = await getSolves(10);
    expect(solves.items.some((s) => s.id === 1 && s.timeMs === 4321)).toBe(true);
    expect(solves.items.some((s) => s.id === 3 && s.clientId === 'new-after-legacy')).toBe(true);

    const state = await getState();
    const normalized = normalizeLearnUiPrefs(state.values.learn_ui_prefs);
    expect(normalized.panelPlacement).toBe('outside');
    expect(normalized.leftCollapsed).toBe(true);
    expect(normalized.visibleButtons.prev).toBe(false);
    expect(normalized.visibleButtons.next).toBe(true);
    expect(normalized.visibleButtons.faceLabels).toBe(true);
    expect(normalized.visibleButtons.glossary).toBe(true);
  });

  it('is idempotent across repeated reloads on existing localStorage data', async () => {
    await putState('theme', 'dark');
    await putProgress({ lessonId: 'basic-1-notation', stepIndex: 2, completed: false });

    // Mở lại nhiều lần không nhân đôi bản ghi hay mất dữ liệu.
    installPersistentStorage(backingStore);
    const firstState = await getState();
    const firstProgress = await getProgress('basic-1-notation');
    const firstList = await getProgressList();

    installPersistentStorage(backingStore);
    const secondState = await getState();
    const secondProgress = await getProgress('basic-1-notation');
    const secondList = await getProgressList();

    expect(secondState).toEqual(firstState);
    expect(secondProgress).toEqual(firstProgress);
    expect(secondList).toEqual(firstList);
    expect(secondList.items).toHaveLength(1);
    expect(await getSolves()).toEqual({ items: [], total: 0 });
  });
});
