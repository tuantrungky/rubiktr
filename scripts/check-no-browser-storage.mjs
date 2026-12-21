#!/usr/bin/env node
/**
 * Kiểm tra kiến trúc browser storage:
 * - shared/ và index.html: không được chạm bất kỳ browser storage nào.
 * - src/: app client-side cố ý dùng localStorage, nhưng CHỈ trong src/api.ts,
 *   và mọi key phải có prefix `rubik-trainer-` (qua hằng PREFIX).
 * - sessionStorage / IndexedDB / document.cookie bị cấm ở mọi nơi.
 * Chỉ quét shared/, src/ và index.html; bỏ qua node_modules/dist/data/certs.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const ROOTS = ['shared', 'src'].filter((dir) => {
  try {
    return statSync(join(ROOT, dir)).isDirectory();
  } catch {
    return false;
  }
});
const SKIP_DIRS = new Set(['node_modules', 'dist', 'data', 'certs']);
const SKIP_FILES = new Set(['check-no-browser-storage.mjs']);
const STORAGE_PATTERNS = [
  ['localStorage', /\blocalStorage\b/],
  ['sessionStorage', /\bsessionStorage\b/],
  ['indexedDB', /\bindexedDB\b/],
  ['document.cookie', /\bdocument\s*\.\s*cookie\b/],
];
const ALLOWED_LOCALSTORAGE_FILE = 'src/api.ts';
const STORAGE_PREFIX = 'rubik-trainer-';

/** Bỏ comment nhưng giữ nguyên số dòng để báo lỗi chính xác. */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, '');
}

const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(ts|tsx|js|jsx|mjs|css)$/.test(entry.name) && !SKIP_FILES.has(entry.name)) {
      files.push(full);
    }
  }
}

for (const root of ROOTS) walk(join(ROOT, root));
// Quét cả index.html (script inline cũng không được chạm browser storage).
files.push(join(ROOT, 'index.html'));

const apiFile = join(ROOT, ALLOWED_LOCALSTORAGE_FILE);
const apiSource = (() => {
  try {
    return stripComments(readFileSync(apiFile, 'utf8'));
  } catch {
    return '';
  }
})();
const apiUsesPrefix = apiSource.includes(`const PREFIX = '${STORAGE_PREFIX}'`);
const prefixedConsts = new Set();
for (const match of apiSource.matchAll(/const\s+([A-Z][A-Z0-9_]*)\s*=\s*`\$\{PREFIX\}[^`]*`/g)) {
  prefixedConsts.add(match[1]);
}

const violations = [];
if (!apiUsesPrefix) {
  violations.push(`${ALLOWED_LOCALSTORAGE_FILE}: thiếu hằng PREFIX = '${STORAGE_PREFIX}'`);
}

// Các helper đọc/ghi storage chỉ được nhận key đã có prefix (hoặc key nội bộ helper).
for (const match of apiSource.matchAll(
  /\b(?:readRaw|writeRaw|readJson|writeJson)(?:<[^>]*>)?\(\s*([^,)\n]+)/g,
)) {
  const arg = match[1].trim();
  if (/^key\b/.test(arg)) continue;
  if (arg.includes('PREFIX') || prefixedConsts.has(arg)) continue;
  const line = apiSource.slice(0, match.index).split('\n').length;
  violations.push(
    `${ALLOWED_LOCALSTORAGE_FILE}:${line}: helper storage phải nhận key có PREFIX '${STORAGE_PREFIX}' (nhận ${arg})`,
  );
}

for (const file of files) {
  const rel = relative(ROOT, file).split('\\').join('/');
  const isSrc = rel.startsWith('src/');
  const isApi = rel === ALLOWED_LOCALSTORAGE_FILE;
  const source = stripComments(readFileSync(file, 'utf8'));
  const lines = source.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    for (const [name, pattern] of STORAGE_PATTERNS) {
      if (!pattern.test(lines[index])) continue;
      const location = `${rel}:${index + 1}`;
      if (name === 'localStorage' && isSrc) {
        if (!isApi) {
          violations.push(`${location}: localStorage chỉ được dùng trong ${ALLOWED_LOCALSTORAGE_FILE}`);
          continue;
        }
        // Trong src/api.ts: helper nội bộ dùng tham số `key`; các chỗ khác phải chỉ rõ PREFIX.
        if (/localStorage\.(getItem|setItem|removeItem)\(\s*key\b/.test(lines[index])) continue;
        if (/\bPREFIX\b/.test(lines[index])) continue;
        if ([...prefixedConsts].some((constant) => new RegExp(`\\b${constant}\\b`).test(lines[index]))) {
          continue;
        }
        violations.push(`${location}: localStorage phải dùng key có PREFIX '${STORAGE_PREFIX}'`);
        continue;
      }
      violations.push(`${location}: ${name}`);
    }
  }
}

if (violations.length > 0) {
  console.error('Vi phạm kiến trúc browser storage:');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}
console.log(
  `OK: shared/ + index.html không dùng storage; src/ chỉ dùng localStorage có prefix '${STORAGE_PREFIX}' trong ${ALLOWED_LOCALSTORAGE_FILE}; không có sessionStorage/IndexedDB/document.cookie.`,
);
