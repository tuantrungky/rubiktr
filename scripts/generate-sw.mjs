#!/usr/bin/env node
/**
 * Sinh dist/sw.js sau `vite build`:
 * - Quét dist/, gom precache (index.html, assets/*.js|css|webp, worker, manifest, icons).
 * - Loại trừ tuyệt đối *.mp4 (~90 MB), sw.js, *.map và file ẩn.
 * - Tính hash SHA-256 nội dung + base làm CACHE_VERSION.
 * - Dùng URL tương đối theo scope (`./...`) để chạy đúng ở cả `/` và `/rubiktr/`.
 */

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, posix, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const ALLOWED_PRECACHE_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.webp',
  '.png',
  '.svg',
  '.ico',
  '.webmanifest',
  '.woff',
  '.woff2',
  '.wasm',
])

const EXCLUDED_FILES = new Set(['sw.js'])

/** Chuẩn hoá VITE_BASE ('/', '/rubiktr', '/rubiktr/', './') về dạng thống nhất. */
export function normalizeBase(base = '/') {
  const trimmed = String(base ?? '').trim()
  if (!trimmed || trimmed === '.' || trimmed === './') return './'
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`
}

/** Chuẩn hoá đường dẫn tương đối kiểu POSIX trong dist/. */
function toPosixRelative(rootDir, filePath) {
  return relative(rootDir, filePath).split('\\').join('/')
}

/** Kiểm tra file trong dist/ có được đưa vào precache hay không. */
export function shouldPrecacheFile(relPosixPath) {
  const normalized = String(relPosixPath ?? '')
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')

  if (!normalized) return false
  const segments = normalized.split('/')
  if (segments.some((part) => !part || part.startsWith('.'))) return false

  const lower = normalized.toLowerCase()
  const baseName = posix.basename(lower)
  if (EXCLUDED_FILES.has(baseName)) return false
  if (lower.endsWith('.mp4') || lower.endsWith('.map')) return false

  const ext = posix.extname(lower)
  return ALLOWED_PRECACHE_EXTS.has(ext)
}

/**
 * Chuyển đường dẫn file trong dist/ sang URL precache tương đối theo scope (`./...`)
 * để Service Worker chạy được trên cả `/` lẫn `/rubiktr/`.
 */
export function toPrecacheUrl(relPosixPath, base = '/') {
  const normalizedBase = normalizeBase(base)
  let clean = String(relPosixPath ?? '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^\.\//, '')

  if (normalizedBase !== '/' && normalizedBase !== './') {
    const baseWithoutLeading = normalizedBase.slice(1)
    if (clean.startsWith(baseWithoutLeading)) {
      clean = clean.slice(baseWithoutLeading.length)
    }
  }

  return `./${clean}`
}

/** Chuyển URL tương đối `./...` sang đường dẫn đầy đủ theo base (phục vụ kiểm tra/báo cáo). */
export function resolveUrlForBase(scopeRelativeUrl, base = '/') {
  const normalizedBase = normalizeBase(base)
  const clean = String(scopeRelativeUrl ?? '').replace(/^\.\//, '')
  if (normalizedBase === './') return `./${clean}`
  return `${normalizedBase}${clean}`
}

/** Tính hash SHA-256 ổn định từ danh sách { path, content } và base. */
export function computePrecacheVersion(entries, base = '/') {
  const hash = createHash('sha256')
  hash.update(`base:${normalizeBase(base)}\n`)
  const sorted = [...entries].sort((a, b) => a.path.localeCompare(b.path, 'en'))
  for (const entry of sorted) {
    hash.update(`${entry.path}:${entry.content.byteLength}\n`)
    hash.update(entry.content)
    hash.update('\n')
  }
  return hash.digest('hex').slice(0, 16)
}

/** Đệ quy liệt kê tất cả file trong thư mục dist/. */
function walkFiles(dir) {
  const results = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = resolve(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath))
    } else if (entry.isFile()) {
      results.push(fullPath)
    }
  }
  return results
}

/** Thu thập precache manifest từ thư mục dist/. */
export function collectPrecacheManifest(distDir, options = {}) {
  const absDistDir = resolve(distDir)
  const base = normalizeBase(options.base ?? process.env.VITE_BASE ?? '/')

  const allFiles = walkFiles(absDistDir)
    .map((filePath) => ({
      absPath: filePath,
      path: toPosixRelative(absDistDir, filePath),
    }))
    .filter((entry) => shouldPrecacheFile(entry.path))
    .sort((a, b) => a.path.localeCompare(b.path, 'en'))

  const entries = allFiles.map((entry) => {
    const content = readFileSync(entry.absPath)
    return {
      path: entry.path,
      url: toPrecacheUrl(entry.path, base),
      bytes: content.byteLength,
      content,
    }
  })

  const version = computePrecacheVersion(entries, base)
  const urls = []
  if (entries.some((entry) => entry.path === 'index.html')) {
    urls.push('./')
  }
  for (const entry of entries) {
    urls.push(entry.url)
  }

  const totalBytes = entries.reduce((sum, entry) => sum + entry.bytes, 0)

  return {
    version,
    base,
    urls,
    files: entries.map(({ path, url, bytes }) => ({ path, url, bytes })),
    totalBytes,
  }
}

/** Chèn CACHE_VERSION và PRECACHE_URLS vào template public/sw.js. */
export function renderServiceWorker(templateSource, manifest) {
  const versionPattern = /const CACHE_VERSION = 'dev' \/\/ __SW_CACHE_VERSION__/
  const urlsPattern = /const PRECACHE_URLS = \[\] \/\/ __SW_PRECACHE_URLS__/

  if (!versionPattern.test(templateSource) || !urlsPattern.test(templateSource)) {
    throw new Error('Template public/sw.js thiếu placeholder __SW_CACHE_VERSION__ hoặc __SW_PRECACHE_URLS__.')
  }

  return templateSource
    .replace(versionPattern, `const CACHE_VERSION = ${JSON.stringify(manifest.version)}`)
    .replace(urlsPattern, `const PRECACHE_URLS = ${JSON.stringify(manifest.urls, null, 2)}`)
}

/** Đọc dist/ + public/sw.js và ghi dist/sw.js. */
export function generateServiceWorker(options = {}) {
  const distDir = resolve(options.distDir ?? resolve(PROJECT_ROOT, 'dist'))
  const templatePath = resolve(options.templatePath ?? resolve(PROJECT_ROOT, 'public/sw.js'))
  const outPath = resolve(options.outPath ?? resolve(distDir, 'sw.js'))
  const base = options.base ?? process.env.VITE_BASE ?? '/'

  const manifest = collectPrecacheManifest(distDir, { base })
  const templateSource = readFileSync(templatePath, 'utf8')
  const rendered = renderServiceWorker(templateSource, manifest)
  writeFileSync(outPath, rendered, 'utf8')
  return manifest
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const manifest = generateServiceWorker()
  const kb = (manifest.totalBytes / 1024).toFixed(1)
  console.log(
    `[sw] dist/sw.js: ${manifest.files.length} files (${manifest.urls.length} precache URLs, ${kb} KB), version=${manifest.version}, base=${manifest.base}`,
  )
}
