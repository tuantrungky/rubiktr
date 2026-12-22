import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteSolve,
  getSolves,
  getState,
  getStats,
  patchSolve,
  postSolve,
  putState,
} from '../../src/api';
import { parseMoves } from '../../shared/notation';
import {
  DEFAULT_LEARN_UI_PREFS,
  normalizeLearnUiPrefs,
  validateLearnUiPrefs,
} from '../../shared/types';
import { solveMultiPlan, SolveError } from '../../src/solver/multiplan';

interface MemoryStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  key: (index: number) => string | null;
  readonly length: number;
}

function installPersistentStorage(backing: Map<string, string>): MemoryStorage {
  const storage: MemoryStorage = {
    getItem: (key) => backing.get(key) ?? null,
    setItem: (key, value) => {
      backing.set(key, String(value));
    },
    removeItem: (key) => {
      backing.delete(key);
    },
    clear: () => backing.clear(),
    key: (index) => [...backing.keys()][index] ?? null,
    get length() {
      return backing.size;
    },
  };
  vi.stubGlobal('localStorage', storage);
  return storage;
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

describe('localStorage solves (postSolve / patchSolve / deleteSolve)', () => {
  it('is idempotent when the same clientId is sent twice', async () => {
    const clientId = `dup-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const payload = {
      timeMs: 12345,
      status: 'ok' as const,
      scramble: "R U R' U'",
      algorithm: null,
      clientId,
    };

    const first = await postSolve(payload);
    expect(first).toEqual({ ok: true, solveId: 1 });

    const second = await postSolve(payload);
    expect(second).toEqual({ ok: true, solveId: first.solveId });

    // Giả lập reload trang với cùng backingStore.
    installPersistentStorage(backingStore);
    const list = await getSolves(200);
    expect(list.items.filter((item) => item.clientId === clientId)).toHaveLength(1);
    expect(list.items.filter((item) => item.id === first.solveId)).toHaveLength(1);
    expect((await getStats()).totalSolves).toBe(1);
  });

  it('rejects timeMs <= 0 without writing to localStorage', async () => {
    for (const timeMs of [0, -5]) {
      const result = await postSolve({
        timeMs,
        status: 'ok',
        scramble: 'R U',
        clientId: `zero-${timeMs}-${Math.random().toString(16).slice(2)}`,
      });
      expect(result).toEqual({ ok: false });
    }
    expect(backingStore.get('rubik-trainer-solves')).toBeUndefined();
    expect((await getSolves()).total).toBe(0);
  });

  it('rejects invalid status and invalid scramble notation', async () => {
    const badStatus = await postSolve({
      timeMs: 5000,
      status: 'invalid' as never,
      scramble: 'R U',
      clientId: `bad-status-${Math.random().toString(16).slice(2)}`,
    });
    expect(badStatus).toEqual({ ok: false });
    expect(backingStore.get('rubik-trainer-solves')).toBeUndefined();

    expect(() => parseMoves('không phải ký hiệu rubik')).toThrow();
  });

  it('patchSolve updates status, effectiveMs, and stats across reload', async () => {
    const created = await postSolve({
      timeMs: 12000,
      status: 'ok',
      scramble: 'R U',
      clientId: `patch-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    });
    expect(created.ok).toBe(true);
    const solveId = created.solveId!;

    const patched = await patchSolve(solveId, 'plus2');
    expect(patched).toEqual({ ok: true });

    installPersistentStorage(backingStore);
    const list = await getSolves(20);
    const updated = list.items.find((item) => item.id === solveId);
    expect(updated?.status).toBe('plus2');
    expect(updated?.effectiveMs).toBe(14000);
    expect((await getStats()).bestMs).toBe(14000);
  });

  it('deleteSolve removes the solve and returns { ok: false } on repeat/missing id', async () => {
    const created = await postSolve({
      timeMs: 13000,
      status: 'ok',
      scramble: "R U R'",
      clientId: `delete-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    });
    expect(created.ok).toBe(true);
    const solveId = created.solveId!;

    const first = await deleteSolve(solveId);
    expect(first).toEqual({ ok: true });

    installPersistentStorage(backingStore);
    const list = await getSolves(200);
    expect(list.items.some((item) => item.id === solveId)).toBe(false);

    expect(await deleteSolve(solveId)).toEqual({ ok: false });
    expect(await patchSolve(solveId, 'ok')).toEqual({ ok: false });
  });
});

describe('localStorage state persistence (theme, keymap, free_solve_view)', () => {
  it('lưu và đọc lại theme, keymap và free_solve_view qua reload', async () => {
    await putState('theme', 'neon');
    await putState('free_solve_view', '2d');

    const customKeymap = {
      U: 'q',
      "U'": 'q',
      D: 'e',
      "D'": 'e',
      L: 'a',
      "L'": 'a',
      R: 'd',
      "R'": 'd',
      F: 's',
      "F'": 's',
      B: 'f',
      "B'": 'f',
    };
    await putState('keymap', customKeymap);

    // Giả lập reload: giữ nguyên dữ liệu localStorage rồi đọc lại qua getState().
    installPersistentStorage(backingStore);
    expect(backingStore.has('rubik-trainer-state')).toBe(true);

    const res = await getState();
    expect(res.values.theme).toBe('neon');
    expect(res.values.free_solve_view).toBe('2d');
    expect(res.values.keymap).toEqual(customKeymap);
  });
});

describe('localStorage state & schema (learn_ui_prefs)', () => {
  it('trả về mặc định khi chưa có và lưu learn_ui_prefs hợp lệ qua reload', async () => {
    const initial = await getState();
    expect(normalizeLearnUiPrefs(initial.values.learn_ui_prefs)).toEqual({
      panelPlacement: 'inside',
      notationPlacement: 'inside',
      leftCollapsed: false,
      visibleButtons: {
        prev: true,
        next: true,
        play: true,
        reset: true,
        random: true,
        faceLabels: true,
        speed: true,
        glossary: true,
      },
    });

    const nextPrefs = {
      panelPlacement: 'outside' as const,
      notationPlacement: 'outside' as const,
      leftCollapsed: true,
      visibleButtons: {
        prev: false,
        next: true,
        play: true,
        reset: false,
        random: true,
        faceLabels: true,
        speed: false,
        glossary: true,
      },
    };
    expect(validateLearnUiPrefs(nextPrefs)).toBeNull();
    await putState('learn_ui_prefs', nextPrefs);

    installPersistentStorage(backingStore);
    const after = await getState();
    expect(normalizeLearnUiPrefs(after.values.learn_ui_prefs)).toEqual(nextPrefs);
  });

  it('chặn ẩn đồng thời cả nút Lùi và nút Tiến (anti-lockout)', async () => {
    const badPrefs = {
      panelPlacement: 'inside',
      notationPlacement: 'inside',
      leftCollapsed: false,
      visibleButtons: {
        prev: false,
        next: false,
        play: true,
        reset: true,
        random: true,
        faceLabels: true,
        speed: true,
        glossary: true,
      },
    };
    const error = validateLearnUiPrefs(badPrefs);
    expect(error).toContain('Không thể ẩn cùng lúc');
    expect(normalizeLearnUiPrefs(badPrefs).visibleButtons.next).toBe(true);
    expect(DEFAULT_LEARN_UI_PREFS.visibleButtons.prev).toBe(true);
  });

  it('từ chối panelPlacement không hợp lệ và fallback an toàn', async () => {
    const badPlacement = {
      panelPlacement: 'floating',
      notationPlacement: 'inside',
      leftCollapsed: false,
      visibleButtons: {
        prev: true,
        next: true,
        play: true,
        reset: true,
        random: true,
        faceLabels: true,
        speed: true,
        glossary: true,
      },
    };
    const error = validateLearnUiPrefs(badPlacement);
    expect(error).toContain('panelPlacement');
    expect(normalizeLearnUiPrefs(badPlacement).panelPlacement).toBe('inside');
  });
});

describe('solveMultiPlan client solver integration', () => {
  it('giải scramble hợp lệ và trả về đủ 4 phương án', () => {
    const body = solveMultiPlan({ scramble: "R U R' U' F2 L D'" });
    expect(body.state).toHaveLength(54);
    expect(body.plans.map((p) => p.kind)).toEqual(['lesson', 'easy', 'fast', 'impossible']);
    for (const plan of body.plans) {
      expect(plan.length).toBe(plan.moves.length);
      expect(plan.length).toBeGreaterThan(0);
    }
  });

  it('ném lỗi với scramble sai hoặc state bất hợp lệ', () => {
    expect(() => solveMultiPlan({ scramble: 'khong hop le' })).toThrow();
    expect(() => solveMultiPlan({ state: 'UUUU' })).toThrow(SolveError);
  });
});
