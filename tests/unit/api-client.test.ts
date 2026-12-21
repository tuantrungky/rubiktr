import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteSolve,
  generateClientId,
  getProgress,
  getProgressList,
  getSolves,
  getStats,
  patchSolve,
  postSolve,
  putProgress,
} from '../../src/api';

interface MockStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
  key: (index: number) => string | null;
  readonly length: number;
}

function installStorage(): { data: Map<string, string>; storage: MockStorage } {
  const data = new Map<string, string>();
  const storage: MockStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    clear: () => data.clear(),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
  vi.stubGlobal('localStorage', storage);
  return { data, storage };
}

function seedSolves(items: readonly Record<string, unknown>[], lastId = items.length): void {
  localStorage.setItem(
    'rubik-trainer-solves',
    JSON.stringify({ items, total: items.length, lastId }),
  );
}

function rawSolve(
  id: number,
  timeMs: unknown,
  status: unknown,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    id,
    timeMs,
    status,
    scramble: 'R U',
    algorithm: null,
    clientId: `seed-${id}`,
    createdAt: '2026-01-01T00:00:00.000Z',
    effectiveMs: status === 'dnf' ? null : timeMs,
    ...extra,
  };
}

beforeEach(() => {
  installStorage();
  vi.stubGlobal('crypto', {
    randomUUID: () => `uuid-${Math.random().toString(16).slice(2)}`,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('putProgress merge (LG-P1-01)', () => {
  it('keeps max stepIndex and completed=true in both progress key and progressList', async () => {
    await putProgress({ lessonId: 'basic-1-notation', stepIndex: 5, completed: true });
    const merged = await putProgress({
      lessonId: 'basic-1-notation',
      stepIndex: 2,
      completed: false,
    });

    expect(merged).toEqual({
      lessonId: 'basic-1-notation',
      stepIndex: 5,
      completed: true,
    });
    expect(await getProgress('basic-1-notation')).toMatchObject({
      lessonId: 'basic-1-notation',
      stepIndex: 5,
      completed: true,
    });
    const list = await getProgressList();
    expect(list.total).toBe(1);
    expect(list.items[0]).toMatchObject({
      lessonId: 'basic-1-notation',
      stepIndex: 5,
      completed: true,
    });

    // Tiến lên bước mới vẫn giữ cờ completed đã đạt trước đó.
    const advanced = await putProgress({
      lessonId: 'basic-1-notation',
      stepIndex: 7,
      completed: false,
    });
    expect(advanced).toEqual({
      lessonId: 'basic-1-notation',
      stepIndex: 7,
      completed: true,
    });
    expect((await getProgressList()).items[0]).toMatchObject({
      stepIndex: 7,
      completed: true,
    });
  });

  it('merges against the list item too when progress key and list are out of sync', async () => {
    localStorage.setItem(
      'rubik-trainer-progress_basic-2-white-cross',
      JSON.stringify({
        profileId: 1,
        lessonId: 'basic-2-white-cross',
        stepIndex: 1,
        completed: false,
        updatedAt: null,
      }),
    );
    localStorage.setItem(
      'rubik-trainer-progressList',
      JSON.stringify({
        items: [
          {
            profileId: 1,
            lessonId: 'basic-2-white-cross',
            stepIndex: 4,
            completed: true,
            updatedAt: null,
          },
        ],
        total: 1,
      }),
    );

    const merged = await putProgress({
      lessonId: 'basic-2-white-cross',
      stepIndex: 0,
      completed: false,
    });
    expect(merged).toEqual({
      lessonId: 'basic-2-white-cross',
      stepIndex: 4,
      completed: true,
    });
    expect(await getProgress('basic-2-white-cross')).toMatchObject({
      stepIndex: 4,
      completed: true,
    });
    expect((await getProgressList()).items[0]).toMatchObject({
      stepIndex: 4,
      completed: true,
    });
  });
});

describe('postSolve validation & idempotency (LG-P1-03)', () => {
  it('rejects invalid timeMs/status as {ok:false} before writing anything', async () => {
    const invalidInputs = [
      { timeMs: 0, status: 'ok' as const, scramble: 'R' },
      { timeMs: -1, status: 'ok' as const, scramble: 'R' },
      { timeMs: Number.NaN, status: 'ok' as const, scramble: 'R' },
      { timeMs: Number.POSITIVE_INFINITY, status: 'ok' as const, scramble: 'R' },
      { timeMs: 10000, status: 'bogus' as never, scramble: 'R' },
      { timeMs: 10000, status: null as never, scramble: 'R' },
    ];

    for (const input of invalidInputs) {
      const result = await postSolve(input);
      expect(result).toEqual({ ok: false });
    }
    expect(localStorage.getItem('rubik-trainer-solves')).toBeNull();
    expect(localStorage.getItem('rubik-trainer-pb')).toBeNull();
  });

  it('returns the existing solve for a duplicate clientId without adding another record', async () => {
    const first = await postSolve({
      timeMs: 12340,
      status: 'ok',
      scramble: 'R U',
      clientId: 'same-client',
    });
    const second = await postSolve({
      timeMs: 5000,
      status: 'dnf',
      scramble: 'R U',
      clientId: 'same-client',
    });
    expect(first).toEqual({ ok: true, solveId: 1 });
    expect(second).toEqual({ ok: true, solveId: 1 });

    const page = await getSolves();
    expect(page.total).toBe(1);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({ timeMs: 12340, status: 'ok' });
  });
});

describe('getStats corrupt-record filtering (LG-P1-03)', () => {
  it('skips corrupt/invalid records instead of wiping all stats', async () => {
    seedSolves(
      [
        rawSolve(5, 12000, 'ok', { effectiveMs: 12000 }),
        rawSolve(4, 0, 'ok', { effectiveMs: 0 }),
        rawSolve(3, 8000, 'plus2', { effectiveMs: 10000 }),
        rawSolve(2, 9000, 'weird', { effectiveMs: 9000 }),
        rawSolve(1, null, 'ok', { effectiveMs: null }),
      ],
      5,
    );

    const stats = await getStats();
    expect(stats.totalSolves).toBe(2);
    expect(stats.validSolves).toBe(2);
    expect(stats.bestMs).toBe(10000);
    expect(stats.best).toBe(10000);
  });

  it('returns empty stats only when store structure itself is unusable', async () => {
    localStorage.setItem('rubik-trainer-solves', '{not-json');
    const stats = await getStats();
    expect(stats.totalSolves).toBe(0);
    expect(stats.bestMs).toBeNull();
  });
});

describe('solve retention & lifetime PB (LG-P1-05)', () => {
  it('keeps PB and lifetime total after 201 solves (no 200 cap loss)', async () => {
    await postSolve({ timeMs: 5000, status: 'ok', scramble: 'R', clientId: 'pb-solve' });
    for (let index = 0; index < 200; index += 1) {
      const result = await postSolve({
        timeMs: 20000,
        status: 'ok',
        scramble: 'R',
        clientId: `slow-${index}`,
      });
      expect(result.ok).toBe(true);
    }
    const stats = await getStats();
    expect(stats.totalSolves).toBe(201);
    expect(stats.validSolves).toBe(201);
    expect(stats.bestMs).toBe(5000);
    expect((await getSolves(10)).total).toBe(201);
  });

  it('preserves trimmed PB in rubik-trainer-pb and keeps totals consistent on patch/delete', async () => {
    const CAP = 2000;
    const items: Record<string, unknown>[] = [];
    for (let id = CAP; id >= 2; id -= 1) {
      items.push(rawSolve(id, 20000, 'ok', { effectiveMs: 20000 }));
    }
    // Lượt cũ nhất (id=1) là PB 4s; postSolve mới sẽ đẩy nó ra khỏi mảng lưu.
    items.push(rawSolve(1, 4000, 'ok', { effectiveMs: 4000 }));
    seedSolves(items, CAP);

    const posted = await postSolve({
      timeMs: 30000,
      status: 'ok',
      scramble: 'R',
      clientId: 'newest',
    });
    expect(posted).toEqual({ ok: true, solveId: CAP + 1 });

    const archived = localStorage.getItem('rubik-trainer-pb');
    expect(archived).not.toBeNull();
    expect(JSON.parse(archived!)).toMatchObject({
      totalSolves: 1,
      validSolves: 1,
      bestMs: 4000,
    });

    const statsAfterPost = await getStats();
    expect(statsAfterPost.totalSolves).toBe(CAP + 1);
    expect(statsAfterPost.validSolves).toBe(CAP + 1);
    expect(statsAfterPost.bestMs).toBe(4000);

    const pageAfterPost = await getSolves(10);
    expect(pageAfterPost.items).toHaveLength(10);
    expect(pageAfterPost.total).toBe(CAP + 1);

    // Patch lượt mới nhất thành DNF: valid giảm 1, total/PB lịch sử giữ nguyên.
    await patchSolve(CAP + 1, 'dnf');
    const statsAfterPatch = await getStats();
    expect(statsAfterPatch.totalSolves).toBe(CAP + 1);
    expect(statsAfterPatch.validSolves).toBe(CAP);
    expect(statsAfterPatch.bestMs).toBe(4000);

    // Xóa lượt mới nhất: total giảm 1, archive PB vẫn còn.
    await deleteSolve(CAP + 1);
    const statsAfterDelete = await getStats();
    expect(statsAfterDelete.totalSolves).toBe(CAP);
    expect(statsAfterDelete.validSolves).toBe(CAP);
    expect(statsAfterDelete.bestMs).toBe(4000);
    expect((await getSolves(5000)).total).toBe(CAP);
  });
});

describe('generateClientId fallback (LG-P1-04)', () => {
  it('prefers crypto.randomUUID when available', () => {
    const randomUUID = vi.fn(() => 'native-uuid-value');
    vi.stubGlobal('crypto', { randomUUID });
    expect(generateClientId()).toBe('native-uuid-value');
    expect(randomUUID).toHaveBeenCalledTimes(1);
  });

  it('builds an RFC4122 v4 UUID from crypto.getRandomValues when randomUUID is missing', () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      for (let index = 0; index < bytes.length; index += 1) bytes[index] = index;
      return bytes;
    });
    vi.stubGlobal('crypto', { getRandomValues });

    const id = generateClientId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(getRandomValues).toHaveBeenCalledTimes(1);
    expect(id[14]).toBe('4');
    expect(['8', '9', 'a', 'b']).toContain(id[19].toLowerCase());
  });

  it('still generates unique ids without any crypto API (LAN HTTP)', async () => {
    vi.stubGlobal('crypto', {});
    const first = generateClientId();
    const second = generateClientId();
    expect(first.length).toBeGreaterThan(8);
    expect(second).not.toBe(first);

    const result = await postSolve({
      timeMs: 12345,
      status: 'ok',
      scramble: 'R U',
    });
    expect(result).toEqual({ ok: true, solveId: 1 });
    const page = await getSolves();
    expect(page.items[0]?.clientId).toBeTruthy();
  });

  it('does not throw when globalThis.crypto is undefined', () => {
    vi.stubGlobal('crypto', undefined);
    expect(() => generateClientId()).not.toThrow();
    expect(generateClientId()).not.toBe(generateClientId());
  });
});
