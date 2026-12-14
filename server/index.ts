/**
 * server/index.ts
 *
 * Entrypoint Phase 3: HTTPS nội bộ + static `dist/` + REST API `/api/*` + SQLite.
 * Chạy: npm start  (hoặc node server/index.ts)
 * Mặc định: https://127.0.0.1:8443 — KHÔNG mở public ra Internet.
 */

import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Store } from './db.ts';
import { createApiHandler } from './routes.ts';
import { createStaticHandler } from './static.ts';

const PROJECT_ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST_DIR = join(PROJECT_ROOT, 'dist');
const CERT_DIR = fileURLToPath(new URL('./certs/', import.meta.url));

const PORT = Number(process.env.PORT ?? 8443);
const HOST = (process.env.HOST ?? '').trim() || '127.0.0.1';
const KEY_PATH = (process.env.KEY_PATH ?? '').trim() || join(CERT_DIR, 'dev.key');
const CERT_PATH = (process.env.CERT_PATH ?? '').trim() || join(CERT_DIR, 'dev.crt');

function exitWithError(message: string): never {
  console.error(`\n[server] ${message}\n`);
  process.exit(1);
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  exitWithError(`PORT không hợp lệ: ${String(process.env.PORT)}`);
}

if (!existsSync(KEY_PATH) || !existsSync(CERT_PATH)) {
  exitWithError(
    [
      'Chưa tìm thấy chứng chỉ HTTPS nội bộ.',
      `  key : ${KEY_PATH}`,
      `  cert: ${CERT_PATH}`,
      '',
      'Hãy chạy lệnh sau để tạo chứng chỉ self-signed (SAN: localhost, 127.0.0.1, ::1):',
      '  bash scripts/gen-cert.sh',
      '',
      'Mở thêm cho iPad/điện thoại cùng Wi-Fi:',
      '  LAN_IP=192.168.1.50 bash scripts/gen-cert.sh',
    ].join('\n'),
  );
}

let tlsKey: Buffer;
let tlsCert: Buffer;
try {
  tlsKey = readFileSync(KEY_PATH);
  tlsCert = readFileSync(CERT_PATH);
} catch (error) {
  exitWithError(`Không đọc được chứng chỉ HTTPS: ${(error as Error).message}`);
}

const store = (() => {
  try {
    return new Store();
  } catch (error) {
    exitWithError(`Không mở được SQLite (${(error as Error).message}).`);
  }
})();
console.log(`[db] SQLite: ${store.path}`);

const apiHandler = createApiHandler(store);
const serveStatic = createStaticHandler(DIST_DIR);

const server = (() => {
  try {
    return createServer({ key: tlsKey, cert: tlsCert, minVersion: 'TLSv1.2' }, (req, res) => {
      let pathname: string;
      try {
        pathname = new URL(req.url ?? '/', 'https://localhost').pathname;
      } catch {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Yêu cầu không hợp lệ.');
        return;
      }

      // API luôn được ưu tiên trước static.
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        void apiHandler(req, res);
        return;
      }
      serveStatic(req, res);
    });
  } catch (error) {
    exitWithError(`Không tạo được HTTPS server (${(error as Error).message}).`);
  }
})();

function lanAddresses(): string[] {
  const addresses: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) addresses.push(entry.address);
    }
  }
  return [...new Set(addresses)];
}

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[server] Cổng ${PORT} đang được dùng. Hãy dừng tiến trình cũ hoặc đặt PORT khác.`);
  } else {
    console.error('[server] Lỗi HTTPS server:', error);
  }
  try {
    store.close();
  } catch {
    /* ignore */
  }
  process.exitCode = 1;
});

server.listen(PORT, HOST, () => {
  const lines = [
    '',
    '🧊 Rubik Trainer server đã sẵn sàng (HTTPS nội bộ):',
    `  → https://${HOST === '0.0.0.0' || HOST === '::' ? '127.0.0.1' : HOST}:${PORT}`,
  ];
  if (HOST === '0.0.0.0' || HOST === '::') {
    for (const ip of lanAddresses()) lines.push(`  → https://${ip}:${PORT}  (cùng Wi-Fi nội bộ)`);
    lines.push('  ⚠️  Chỉ dùng trong LAN, không mở cổng này ra Internet.');
  }
  lines.push(`  Static: ${DIST_DIR}`, `  DB:     ${store.path}`, '');
  console.log(lines.join('\n'));
});

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] Nhận ${signal}, đang dừng an toàn...`);

  const force = setTimeout(() => {
    server.closeAllConnections();
    try {
      store.close();
    } catch {
      /* ignore */
    }
    process.exit(1);
  }, 5000);
  force.unref();

  server.close(() => {
    clearTimeout(force);
    try {
      store.close();
    } catch {
      /* ignore */
    }
    console.log('[server] Đã dừng.');
    process.exit(0);
  });
  server.closeIdleConnections();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
