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
