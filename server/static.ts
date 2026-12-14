/**
 * server/static.ts
 *
 * Phục vụ `dist/` an toàn (chống path traversal) + SPA fallback về index.html.
 */

import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const MIME_TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function mimeType(filePath: string): string {
  return MIME_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
}

function sendError(res: ServerResponse, status: number, message: string, extraHeaders: Record<string, string> = {}): void {
  const body = Buffer.from(message, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

export function createStaticHandler(distDir: string) {
  const root = resolve(distDir);
  const indexFile = resolve(root, 'index.html');

  return function serveStatic(req: IncomingMessage, res: ServerResponse): void {
    const method = (req.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      sendError(res, 405, 'Phương thức không được hỗ trợ.', { Allow: 'GET, HEAD' });
      return;
    }

    if (!existsSync(indexFile)) {
      sendError(
        res,
        500,
        'Chưa có thư mục dist/. Hãy chạy "npm run build" trước khi khởi động server.',
      );
      return;
    }

    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'https://localhost').pathname);
    } catch {
      sendError(res, 400, 'Đường dẫn không hợp lệ.');
      return;
    }

    if (pathname.includes('\0')) {
      sendError(res, 400, 'Đường dẫn không hợp lệ.');
      return;
    }

    // resolve(root, '.' + pathname) -> luôn nằm dưới root, sau đó kiểm tra lại.
    let filePath = resolve(root, `.${pathname}`);
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      sendError(res, 404, 'Không tìm thấy tài nguyên.');
      return;
    }

    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = resolve(filePath, 'index.html');
    }

    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      // SPA fallback: đường dẫn không có phần mở rộng -> trả index.html.
      if (extname(pathname) === '') {
        filePath = indexFile;
      } else {
        sendError(res, 404, 'Không tìm thấy tài nguyên.');
        return;
      }
    }

    const stat = statSync(filePath);
    const isAsset = pathname.startsWith('/assets/');
    const headers: Record<string, string | number> = {
      'Content-Type': mimeType(filePath),
      'Content-Length': stat.size,
      'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    };

    res.writeHead(200, headers);
    if (method === 'HEAD') {
      res.end();
      return;
    }

    const stream = createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) sendError(res, 500, 'Không đọc được tài nguyên.');
      else res.destroy();
    });
    stream.pipe(res);
  };
}
