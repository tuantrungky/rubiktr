import { X509Certificate, createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'

function getDevCertSpkiFlag(): string[] {
  const certPath = resolve(process.cwd(), 'server/certs/dev.crt')
  if (!existsSync(certPath)) return []
  const cert = new X509Certificate(readFileSync(certPath))
  const spki = cert.publicKey.export({ type: 'spki', format: 'der' })
  const hash = createHash('sha256').update(spki).digest('base64')
  return [`--ignore-certificate-errors-spki-list=${hash}`]
}

test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
    args: [
      '--no-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      ...getDevCertSpkiFlag(),
    ],
  },
})

test('PWA offline: precaches app shell + solver worker without mp4 and works offline across all 5 tabs', async ({
  context,
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()

  // Do main.tsx có guard !navigator.webdriver, test chủ động đăng ký SW như trình duyệt thật.
  const registrationInfo = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) {
      throw new Error('Service Worker không được hỗ trợ trong trình duyệt này.')
    }
    const reg = await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
    return {
      scope: reg.scope,
      activeScript: reg.active?.scriptURL ?? null,
    }
  })

  expect(registrationInfo.activeScript).toContain('/sw.js')

  // Đợi controller claim trang hiện tại trước khi ngắt mạng.
  await expect
    .poll(async () => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true)

  // Kiểm tra Cache Storage ban đầu: có cache precache và tuyệt đối không có .mp4.
  const initialCacheReport = await page.evaluate(async () => {
    const cacheNames = await caches.keys()
    const cachedUrls: string[] = []
    for (const name of cacheNames) {
      const cache = await caches.open(name)
      const requests = await cache.keys()
      for (const req of requests) cachedUrls.push(req.url)
    }
    return { cacheNames, cachedUrls }
  })

  expect(initialCacheReport.cacheNames.some((n) => n.startsWith('rubik-trainer-precache-'))).toBe(
    true,
  )
  expect(initialCacheReport.cachedUrls.some((u) => u.endsWith('/index.html'))).toBe(true)
  expect(initialCacheReport.cachedUrls.some((u) => u.includes('solver.worker'))).toBe(true)
  expect(initialCacheReport.cachedUrls.some((u) => u.toLowerCase().endsWith('.mp4'))).toBe(false)

  // Ngắt mạng hoàn toàn và reload lại ứng dụng.
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  // Kiểm tra đủ 5 tab hoạt động khi offline.
  const nav = page.locator('.app-nav')

  // Tab 1: Trang chủ (đã kiểm tra sau reload)
  await nav.getByRole('button', { name: 'Trang chủ', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Bắt đầu học' })).toBeVisible()

  // Tab 2: Học — mở bước có video ('Đọc ký hiệu xoay') để kiểm tra poster + lời nhắc offline.
  await nav.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await page.getByRole('button', { name: /Đọc ký hiệu xoay/ }).click()
  await expect(page.locator('.algo-media-fallback-poster')).toBeVisible()
  await expect(
    page.getByText('Cần mạng để xem video minh hoạ — bạn vẫn có thể xem khối 3D từng bước!'),
  ).toBeVisible()

  // Tab 3: Tự do — bấm Ngẫu nhiên và Giải khối qua solver worker khi đang offline.
  await nav.getByRole('button', { name: 'Tự do', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await page.getByRole('button', { name: /Ngẫu nhiên/ }).click()
  await page.getByRole('button', { name: /Giải khối/ }).click()
  await expect(page.locator('.solutions-panel')).toBeVisible()
  await expect(page.getByRole('tab', { name: /Nhanh/ })).toContainText(/\d+ nước/, {
    timeout: 15_000,
  })

  // Tab 4: Bấm giờ
  await nav.getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await expect(page.locator('.scramble-row code')).toBeVisible()
  await expect(page.getByRole('button', { name: /Đồng hồ bấm giờ/ })).toBeVisible()

  // Tab 5: Lịch sử
  await nav.getByRole('button', { name: 'Lịch sử', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Các lượt giải của bạn' })).toBeVisible()

  // Xác nhận sau khi đi qua cả 5 tab khi offline, vẫn không có .mp4 nào trong Cache Storage.
  const finalCacheReport = await page.evaluate(async () => {
    const cacheNames = await caches.keys()
    const mp4Urls: string[] = []
    for (const name of cacheNames) {
      const cache = await caches.open(name)
      const requests = await cache.keys()
      for (const req of requests) {
        if (req.url.toLowerCase().endsWith('.mp4')) mp4Urls.push(req.url)
      }
    }
    return { cacheNames, mp4Urls }
  })

  expect(finalCacheReport.cacheNames.length).toBeGreaterThan(0)
  expect(finalCacheReport.mp4Urls).toEqual([])
  expect(errors).toEqual([])
})
