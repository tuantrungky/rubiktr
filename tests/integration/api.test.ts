import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiHandler } from '../../server/routes.ts';
import { Store } from '../../server/db.ts';

let store: Store;
let server: Server;
let base = '';
let tempDir = '';

function postSolve(body: unknown): Promise<Response> {
  return fetch(`${base}/api/solves`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function patchSolve(id: number, body: unknown): Promise<Response> {
  return fetch(`${base}/api/solves/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function deleteSolve(id: number): Promise<Response> {
  return fetch(`${base}/api/solves/${id}`, { method: 'DELETE' });
}

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), 'rubik-api-'));
  store = new Store(join(tempDir, 'test.db'));
  const handler = createApiHandler(store);
  server = createServer((req, res) => {
    void handler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Không lấy được cổng test');
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  store.close();
  rmSync(tempDir, { recursive: true, force: true });
});

describe('POST /api/solves', () => {
  it('is idempotent when the same clientId is sent twice', async () => {
    const clientId = `dup-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const payload = {
      timeMs: 12345,
      status: 'ok',
      scramble: "R U R' U'",
      algorithm: null,
      clientId,
    };

    const firstResponse = await postSolve(payload);
    expect(firstResponse.status).toBe(200);
    const first = (await firstResponse.json()) as { id: number; clientId: string | null };
    expect(first.clientId).toBe(clientId);

    const secondResponse = await postSolve(payload);
    expect(secondResponse.status).toBe(200);
    const second = (await secondResponse.json()) as { id: number; clientId: string | null };
    expect(second.id).toBe(first.id);

    const listResponse = await fetch(`${base}/api/solves?limit=200`);
    const list = (await listResponse.json()) as {
      items: Array<{ id: number; clientId: string | null }>;
    };
    expect(list.items.filter((item) => item.clientId === clientId)).toHaveLength(1);
    expect(list.items.filter((item) => item.id === first.id)).toHaveLength(1);
  });

  it('rejects timeMs <= 0 with 400', async () => {
    for (const timeMs of [0, -5]) {
      const response = await postSolve({
        timeMs,
        status: 'ok',
        scramble: 'R U',
        clientId: `zero-${timeMs}-${Math.random().toString(16).slice(2)}`,
      });
      expect(response.status).toBe(400);
      const body = (await response.json()) as { code: string };
      expect(body.code).toBe('VALIDATION_ERROR');
    }
  });

  it('rejects an invalid scramble notation with 400', async () => {
    const response = await postSolve({
      timeMs: 5000,
      status: 'ok',
      scramble: 'không phải ký hiệu rubik',
      clientId: `bad-scramble-${Math.random().toString(16).slice(2)}`,
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH/DELETE /api/solves/:id', () => {
  it('PATCH updates status and effectiveMs', async () => {
    const created = await postSolve({
      timeMs: 12000,
      status: 'ok',
      scramble: "R U",
      clientId: `patch-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    });
    expect(created.status).toBe(200);
    const solve = (await created.json()) as { id: number };

    const response = await patchSolve(solve.id, { status: 'plus2' });
    expect(response.status).toBe(200);
    const updated = (await response.json()) as { status: string; timeMs: number; effectiveMs: number };
    expect(updated.status).toBe('plus2');
    expect(updated.effectiveMs).toBe(updated.timeMs + 2000);
  });

  it('DELETE removes the solve and 404s on repeat/missing id', async () => {
    const created = await postSolve({
      timeMs: 13000,
      status: 'ok',
      scramble: "R U R'",
      clientId: `delete-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    });
    expect(created.status).toBe(200);
    const solve = (await created.json()) as { id: number };

    const first = await deleteSolve(solve.id);
    expect(first.status).toBe(200);
    const list = (await (await fetch(`${base}/api/solves?limit=200`)).json()) as {
      items: Array<{ id: number }>;
    };
    expect(list.items.some((item) => item.id === solve.id)).toBe(false);

    expect((await deleteSolve(solve.id)).status).toBe(404);
    expect((await patchSolve(solve.id, { status: 'ok' })).status).toBe(404);
  });
});

describe('GET/PUT /api/state (theme, keymap, free_solve_view)', () => {
  it('lưu và đọc lại theme, keymap và free_solve_view', async () => {
    const putTheme = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'theme', value: 'neon' }),
    });
    expect(putTheme.status).toBe(200);

    const putView = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'free_solve_view', value: '2d' }),
    });
    expect(putView.status).toBe(200);

    const customKeymap = { U: 'q', "U'": 'q', D: 'e', "D'": 'e', L: 'a', "L'": 'a', R: 'd', "R'": 'd', F: 's', "F'": 's', B: 'f', "B'": 'f' };
    const putKeymap = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'keymap', value: customKeymap }),
    });
    expect(putKeymap.status).toBe(200);

    const res = await fetch(`${base}/api/state`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { values: Record<string, unknown> };
    expect(body.values.theme).toBe('neon');
    expect(body.values.free_solve_view).toBe('2d');
    expect(body.values.keymap).toEqual(customKeymap);
  });
});

describe('GET/PUT /api/state (learn_ui_prefs)', () => {
  it('trả về mặc định và lưu learn_ui_prefs hợp lệ', async () => {
    const initialRes = await fetch(`${base}/api/state`);
    expect(initialRes.status).toBe(200);
    const initialBody = (await initialRes.json()) as {
      values: { learn_ui_prefs: Record<string, unknown> };
    };
    expect(initialBody.values.learn_ui_prefs).toEqual({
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
      panelPlacement: 'outside',
      notationPlacement: 'outside',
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
    const putRes = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'learn_ui_prefs', value: nextPrefs }),
    });
    expect(putRes.status).toBe(200);

    const afterRes = await fetch(`${base}/api/state`);
    const afterBody = (await afterRes.json()) as {
      values: { learn_ui_prefs: Record<string, unknown> };
    };
    expect(afterBody.values.learn_ui_prefs).toEqual(nextPrefs);
  });

  it('chặn ẩn đồng thời cả nút Lùi và nút Tiến (anti-lockout) với 400', async () => {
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
    const res = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'learn_ui_prefs', value: badPrefs }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('VALIDATION_ERROR');
  });

  it('từ chối panelPlacement không hợp lệ với 400', async () => {
    const res = await fetch(`${base}/api/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: 'learn_ui_prefs',
        value: {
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
        },
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/solve/multiplan', () => {
  it('giải scramble hợp lệ và trả về đủ 4 phương án', async () => {
    const res = await fetch(`${base}/api/solve/multiplan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scramble: "R U R' U' F2 L D'" }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      state: string;
      plans: Array<{ kind: string; moves: string[]; length: number }>;
    };
    expect(body.state).toHaveLength(54);
    expect(body.plans.map((p) => p.kind)).toEqual(['lesson', 'easy', 'fast', 'impossible']);
    for (const plan of body.plans) {
      expect(plan.length).toBe(plan.moves.length);
      expect(plan.length).toBeGreaterThan(0);
    }
  });

  it('trả 400 với scramble rỗng/sai hoặc state bất hợp lệ', async () => {
    const badScramble = await fetch(`${base}/api/solve/multiplan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scramble: 'khong hop le' }),
    });
    expect(badScramble.status).toBe(400);

    const badState = await fetch(`${base}/api/solve/multiplan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: 'UUUU' }),
    });
    expect(badState.status).toBe(400);
  });
});
