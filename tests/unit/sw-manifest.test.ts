import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  collectPrecacheManifest,
  computePrecacheVersion,
  normalizeBase,
  renderServiceWorker,
  resolveUrlForBase,
  shouldPrecacheFile,
  toPrecacheUrl,
} from '../../scripts/generate-sw.mjs'

const tempDirs: string[] = []

function makeTempDist(): string {
  const dir = mkdtempSync(join(tmpdir(), 'rubik-sw-test-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('generate-sw precache filtering & hashing', () => {
  it('excludes *.mp4, sw.js, sourcemaps, and dotfiles while keeping app assets', () => {
    expect(shouldPrecacheFile('index.html')).toBe(true)
    expect(shouldPrecacheFile('manifest.webmanifest')).toBe(true)
    expect(shouldPrecacheFile('icon-192.png')).toBe(true)
    expect(shouldPrecacheFile('icon.svg')).toBe(true)
    expect(shouldPrecacheFile('assets/index.DotRp55Z.js')).toBe(true)
    expect(shouldPrecacheFile('assets/index.css')).toBe(true)
    expect(shouldPrecacheFile('assets/solver.worker-Kcbmp2C-.js')).toBe(true)
    expect(shouldPrecacheFile('assets/algo-sune.webp')).toBe(true)

    expect(shouldPrecacheFile('assets/algo-sune.mp4')).toBe(false)
    expect(shouldPrecacheFile('assets/ALGO-TEST.MP4')).toBe(false)
    expect(shouldPrecacheFile('sw.js')).toBe(false)
    expect(shouldPrecacheFile('assets/index.js.map')).toBe(false)
    expect(shouldPrecacheFile('.DS_Store')).toBe(false)
    expect(shouldPrecacheFile('assets/.hidden.js')).toBe(false)
  })

  it('collects precache manifest without mp4 and computes deterministic SHA-256 version', () => {
    const distDir = makeTempDist()
    mkdirSync(join(distDir, 'assets'), { recursive: true })

    writeFileSync(join(distDir, 'index.html'), '<!doctype html><html></html>')
    writeFileSync(join(distDir, 'manifest.webmanifest'), '{"name":"Rubik"}')
    writeFileSync(join(distDir, 'icon-192.png'), Buffer.from([1, 2, 3, 4]))
    writeFileSync(join(distDir, 'sw.js'), '// old stub')
    writeFileSync(join(distDir, 'assets', 'index.abc123.js'), 'console.log("app")')
    writeFileSync(join(distDir, 'assets', 'index.css'), 'body{margin:0}')
    writeFileSync(join(distDir, 'assets', 'solver.worker-xyz.js'), 'self.onmessage=()=>{}')
    writeFileSync(join(distDir, 'assets', 'algo-sune.webp'), Buffer.from([82, 73, 70, 70]))
    writeFileSync(join(distDir, 'assets', 'algo-sune.mp4'), Buffer.alloc(1024, 9))
    writeFileSync(join(distDir, 'assets', 'index.abc123.js.map'), '{}')

    const m1 = collectPrecacheManifest(distDir, { base: '/' })
    const m2 = collectPrecacheManifest(distDir, { base: '/' })

    expect(m1.version).toMatch(/^[0-9a-f]{16}$/)
    expect(m1.version).toBe(m2.version)
    expect(m1.urls).toContain('./')
    expect(m1.urls).toContain('./index.html')
    expect(m1.urls).toContain('./manifest.webmanifest')
    expect(m1.urls).toContain('./icon-192.png')
    expect(m1.urls).toContain('./assets/index.abc123.js')
    expect(m1.urls).toContain('./assets/index.css')
    expect(m1.urls).toContain('./assets/solver.worker-xyz.js')
    expect(m1.urls).toContain('./assets/algo-sune.webp')

    expect(m1.urls.some((u) => u.endsWith('.mp4'))).toBe(false)
    expect(m1.urls.some((u) => u.endsWith('sw.js'))).toBe(false)
    expect(m1.urls.some((u) => u.endsWith('.map'))).toBe(false)

    // Đổi nội dung 1 file -> version hash phải đổi.
    writeFileSync(join(distDir, 'assets', 'index.abc123.js'), 'console.log("app-v2")')
    const m3 = collectPrecacheManifest(distDir, { base: '/' })
    expect(m3.version).not.toBe(m1.version)
  })

  it('handles VITE_BASE=/rubiktr/ with scope-relative precache URLs and base-aware hashing', () => {
    expect(normalizeBase('/')).toBe('/')
    expect(normalizeBase('/rubiktr')).toBe('/rubiktr/')
    expect(normalizeBase('/rubiktr/')).toBe('/rubiktr/')
    expect(normalizeBase('./')).toBe('./')

    expect(toPrecacheUrl('assets/index.js', '/rubiktr/')).toBe('./assets/index.js')
    expect(toPrecacheUrl('/rubiktr/assets/index.js', '/rubiktr/')).toBe('./assets/index.js')
    expect(resolveUrlForBase('./assets/index.js', '/rubiktr/')).toBe('/rubiktr/assets/index.js')
    expect(resolveUrlForBase('./assets/index.js', '/')).toBe('/assets/index.js')

    const entries = [
      { path: 'index.html', content: Buffer.from('<html></html>') },
      { path: 'assets/app.js', content: Buffer.from('console.log(1)') },
    ]
    const vRoot = computePrecacheVersion(entries, '/')
    const vPages = computePrecacheVersion(entries, '/rubiktr/')
    expect(vPages).not.toBe(vRoot)

    const distDir = makeTempDist()
    mkdirSync(join(distDir, 'assets'), { recursive: true })
    writeFileSync(join(distDir, 'index.html'), '<script src="/rubiktr/assets/app.js"></script>')
    writeFileSync(join(distDir, 'assets', 'app.js'), 'console.log(1)')
    writeFileSync(join(distDir, 'assets', 'demo.mp4'), 'video')

    const pagesManifest = collectPrecacheManifest(distDir, { base: '/rubiktr/' })
    expect(pagesManifest.base).toBe('/rubiktr/')
    expect(pagesManifest.urls).toEqual(['./', './assets/app.js', './index.html'])
  })

  it('renders public/sw.js template cleanly with manifest and without mp4', () => {
    const templatePath = resolve(process.cwd(), 'public/sw.js')
    const template = readFileSync(templatePath, 'utf8')
    const rendered = renderServiceWorker(template, {
      version: '0123456789abcdef',
      base: '/rubiktr/',
      urls: ['./', './index.html', './assets/app.js'],
      files: [],
      totalBytes: 123,
    })

    expect(rendered).toContain("const CACHE_VERSION = \"0123456789abcdef\"")
    expect(rendered).toContain('"./assets/app.js"')
    expect(rendered).not.toContain('__SW_CACHE_VERSION__')
    expect(rendered).not.toContain('__SW_PRECACHE_URLS__')
  })
})
