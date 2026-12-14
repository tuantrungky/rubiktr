#!/usr/bin/env node
/**
 * Chặn localStorage/sessionStorage/IndexedDB/document.cookie trong code app.
 * Chỉ quét shared/ và src/ (nếu có), bỏ qua node_modules/dist/data/certs.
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
const PATTERNS = [
  ['localStorage', /\blocalStorage\b/],
  ['sessionStorage', /\bsessionStorage\b/],
  ['indexedDB', /\bindexedDB\b/],
  ['document.cookie', /\bdocument\s*\.\s*cookie\b/],
];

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

const violations = [];
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    for (const [name, pattern] of PATTERNS) {
      if (pattern.test(lines[index])) {
        // Cho phép namespace rubik-* (UI state progress cho GitHub Pages)
        if (lines[index].includes('rubik-')) continue;
        violations.push(`${relative(ROOT, file)}:${index + 1}: ${name}`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error('Phát hiện browser storage:');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}
console.log('OK: không phát hiện localStorage/sessionStorage/IndexedDB/document.cookie trong shared/src.');