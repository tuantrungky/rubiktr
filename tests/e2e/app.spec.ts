import { expect, test, type Page } from '@playwright/test'

const MOBILE_SCREENSHOT = '/tmp/rubik-trainer-mobile-375.png'
const DESKTOP_SCREENSHOT = '/tmp/rubik-trainer-desktop-1280.png'

async function seedState(page: Page, values: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    ({ key, seed }) => {
      const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
      window.localStorage.setItem(key, JSON.stringify({ ...seed, ...current }))
    },
    { key: 'rubik-trainer-state', seed: values },
  )
}

async function openPractice(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await page.locator('.app-nav').getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
}

const FACE_NAMES: Record<string, string> = {
  U: 'Trên',
  D: 'Dưới',
  L: 'Trái',
  R: 'Phải',
  F: 'Trước',
  B: 'Sau',
}

function faceTile(page: Page, token: string) {
  const face = token.charAt(0)
  const direction = token.endsWith("'") ? 'ngược chiều kim đồng hồ' : 'theo chiều kim đồng hồ'
  return page.getByRole('button', {
    name: `Xoay mặt ${token} ${FACE_NAMES[face]} ${direction}`,
  })
}

async function getCubeState(page: Page): Promise<string | null> {
  return page.locator('[data-cube-state]').first().getAttribute('data-cube-state')
}

function isUniformSolved(state: string | null): boolean {
  if (!state || state.length !== 54) return false
  for (let face = 0; face < 6; face += 1) {
    const chunk = state.slice(face * 9, face * 9 + 9)
    if ([...chunk].some((char) => char !== chunk[0])) return false
  }
  return true
}

test('home loads and cube canvas renders with WebGL', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Bắt đầu học' })).toBeVisible()

  // Khối Rubik hiện ngay trên Trang chủ, không còn thanh gợi ý cube-hint thừa.
  const canvas = page.locator('.cube-viewport canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.cube-hint')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Ngẫu nhiên/ })).toBeVisible()

  const info = await canvas.evaluate((element) => {
    const canvasElement = element as HTMLCanvasElement
    return {
      width: canvasElement.width,
      height: canvasElement.height,
      webgl: Boolean(canvasElement.getContext('webgl2') || canvasElement.getContext('webgl')),
    }
  })
  expect(info.width).toBeGreaterThan(100)
  expect(info.height).toBeGreaterThan(100)
  expect(info.webgl).toBe(true)

  const screenshot = await canvas.screenshot()
  expect(screenshot.byteLength).toBeGreaterThan(1000)
  expect(errors).toEqual([])
})

test('scramble creates 20 tokens and changes the rendered cube', async ({ page }) => {
  await seedState(page, { animation_speed: 2 })

  await openPractice(page)
  await expect(page.getByRole('button', { name: '2×', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  const canvas = page.locator('.cube-viewport canvas')
  await page.waitForTimeout(400)
  const before = await canvas.screenshot()
  const stateBeforeRandom = await getCubeState(page)
  expect(stateBeforeRandom).toHaveLength(54)

  const scrambleButton = page.getByRole('button', { name: /Ngẫu nhiên/ })
  await scrambleButton.click()

  // Ngẫu nhiên tức thì (thay animation 7.6s cũ): bật lại trong 2s, 20 token,
  // trạng thái khối không còn uniform-solved.
  await expect(scrambleButton).toBeEnabled({ timeout: 2_000 })
  const scramble = page.locator('.scramble-row code')
  await expect(scramble).toBeVisible()
  const tokens = (await scramble.innerText()).trim().split(/\s+/)
  expect(tokens).toHaveLength(20)
  expect(tokens.every((token) => /^[UDLRFB](?:'|2)?$/.test(token))).toBe(true)

  await expect
    .poll(async () => isUniformSolved(await getCubeState(page)))
    .toBe(false)
  const stateAfterRandom = await getCubeState(page)
  expect(stateAfterRandom).toHaveLength(54)
  expect(stateAfterRandom).not.toBe(stateBeforeRandom)
  await page.waitForTimeout(300)

  const after = await canvas.screenshot()
  expect(Buffer.compare(before, after)).not.toBe(0)
})

test('hold-to-start timer saves a solve to localStorage and stats update', async ({ page }) => {
  await openPractice(page)
  const expectedTotal = await page.evaluate(() => {
    const raw = window.localStorage.getItem('rubik-trainer-solves')
    const stored = raw ? (JSON.parse(raw) as { total?: number; items?: unknown[] }) : null
    return (stored?.total ?? stored?.items?.length ?? 0) + 1
  })

  const timer = page.getByRole('button', { name: /Đồng hồ bấm giờ/ })
  await timer.scrollIntoViewIfNeeded()
  await timer.focus()

  await page.keyboard.down('Space')
  await page.waitForTimeout(450)
  await page.keyboard.up('Space')
  await expect(timer).toHaveClass(/timer-running/)

  await page.waitForTimeout(500)
  await page.keyboard.down('Space')
  await page.waitForTimeout(50)
  await page.keyboard.up('Space')

  const result = page.locator('.result-card')
  await expect(result).toBeVisible()
  await expect(result.locator('.result-time')).not.toHaveText('0.00')

  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByText('Đã lưu lượt giải.')).toBeVisible()

  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const raw = window.localStorage.getItem('rubik-trainer-solves')
        const body = raw
          ? (JSON.parse(raw) as {
              total?: number
              items?: Array<{ timeMs: number; status: string; effectiveMs?: number }>
            })
          : { total: 0, items: [] }
        const latest = body.items?.[0]
        return {
          total: body.total ?? body.items?.length ?? 0,
          status: latest?.status,
          timeMs: latest?.timeMs,
          effectiveMs: latest?.effectiveMs,
        }
      })
    })
    .toMatchObject({ total: expectedTotal, status: 'ok' })
  const savedSolve = await page.evaluate(() => {
    const raw = window.localStorage.getItem('rubik-trainer-solves')
    const body = raw ? (JSON.parse(raw) as { items?: Array<{ timeMs: number; effectiveMs?: number }> }) : {}
    return body.items?.[0]
  })
  expect(savedSolve?.effectiveMs).toBe(savedSolve?.timeMs)

  await expect(page.locator('.stat-row')).toContainText(`Số lần: ${expectedTotal}`)
})

test('sound and speed settings persist in localStorage across reload', async ({ page }) => {
  // Đặt mặc định sạch để chắc chắn thay đổi đến từ thao tác UI, không phải test trước.
  await seedState(page, { sound_enabled: false, animation_speed: 1 })

  await openPractice(page)

  const soundToggle = page.getByRole('button', { name: /Âm thanh/ })
  await expect(soundToggle).toHaveAttribute('aria-pressed', 'false')
  await soundToggle.click()
  await expect(soundToggle).toHaveAttribute('aria-pressed', 'true')

  const speed1 = page.getByRole('button', { name: '1×', exact: true })
  await expect(speed1).toHaveAttribute('aria-pressed', 'true')
  const speed2 = page.getByRole('button', { name: '2×', exact: true })
  await speed2.click()
  await expect(speed2).toHaveAttribute('aria-pressed', 'true')

  await expect
    .poll(async () => {
      return page.evaluate(() => {
        const raw = window.localStorage.getItem('rubik-trainer-state')
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
        return body
      })
    })
    .toMatchObject({ sound_enabled: true, animation_speed: 2 })

  await page.reload()
  await expect(page.getByRole('button', { name: /Âm thanh/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.locator('.app-nav').getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await expect(page.getByRole('button', { name: '2×', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('writes only expected namespaced keys to localStorage, no sensitive data', async ({ page }) => {
  await page.addInitScript(() => {
    const writes: string[] = []
    ;(window as unknown as { __storageWrites: string[] }).__storageWrites = writes

    const proto = Storage.prototype
    const originalSetItem = proto.setItem
    proto.setItem = function setItem(key: string, value: string) {
      writes.push(`${this === window.localStorage ? 'localStorage' : 'sessionStorage'}:${key}`)
      return originalSetItem.call(this, key, value)
    }
  })

  await openPractice(page)

  const soundToggle = page.getByRole('button', { name: /Âm thanh/ })
  await soundToggle.click()
  await soundToggle.click()
  await page.getByRole('button', { name: '1×', exact: true }).click()

  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Các lượt giải của bạn' })).toBeVisible()

  const result = await page.evaluate(() => {
    const entries: Record<string, string> = {}
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (key) entries[key] = window.localStorage.getItem(key) ?? ''
    }
    return {
      local: window.localStorage.length,
      session: window.sessionStorage.length,
      keys: Object.keys(entries),
      values: Object.values(entries),
      writes: (window as unknown as { __storageWrites?: string[] }).__storageWrites ?? [],
    }
  })

  // App cố ý lưu localStorage: chỉ key trong namespace rubik-trainer-, không sessionStorage.
  expect(result.session).toBe(0)
  expect(result.local).toBeGreaterThan(0)
  expect(result.keys.every((key) => key.startsWith('rubik-trainer-'))).toBe(true)
  expect(result.writes.length).toBeGreaterThan(0)
  expect(result.writes.every((write) => write.startsWith('localStorage:rubik-trainer-'))).toBe(true)
  expect(result.writes).toContain('localStorage:rubik-trainer-state')
  // Không ghi dữ liệu nhạy cảm (mật khẩu, token, email, ...).
  const sensitive = /password|passwd|secret|token|auth|cookie|email|credit/i
  expect(result.keys.some((key) => sensitive.test(key))).toBe(false)
  expect(result.values.some((value) => sensitive.test(value))).toBe(false)
})

test('lesson step progress persists via localStorage across page reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  // Chuyển sang Phần 2 (bấm tab phần thứ 2)
  await page.locator('.lesson-step-tab').nth(1).click()
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Phần 2')

  // Reload trang - localStorage effect sẽ khôi phục lessonStepIndex = 1
  await page.reload()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  // Verify: Phần 2 vẫn đang active sau reload
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Phần 2')
})

test('theme light/dark/neon via header toggle persists across reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()

  const light = page.getByRole('radio', { name: 'Sáng' })
  const dark = page.getByRole('radio', { name: 'Tối' })
  const neon = page.getByRole('radio', { name: 'Neon' })
  await expect(light).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await dark.click()
  await expect(dark).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await neon.click()
  await expect(neon).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')

  // Reload: inline script đặt data-theme trước React, state đọc lại từ storage
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
  await expect(page.getByRole('radio', { name: 'Neon' })).toHaveAttribute('aria-checked', 'true')

  // Phím mũi tên: từ Neon bấm phải -> Sáng (vòng tròn 3 theme)
  await neon.focus()
  await page.keyboard.press('ArrowRight')
  await expect(light).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  // Trả về mặc định để test khác không bị ảnh hưởng
  await light.click()
})

test('responsive at 375px and 1280px with screenshots', async ({ page }) => {
  const checkViewport = async (width: number, height: number, screenshotPath: string) => {
    await page.setViewportSize({ width, height })
    await openPractice(page)
    await page.waitForTimeout(600)

    const metrics = await page.evaluate(() => {
      const viewport = document.querySelector('.cube-viewport')
      const rect = viewport?.getBoundingClientRect()
      const shortButtons = [...document.querySelectorAll('button')]
        .filter((button) => {
          const box = button.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && box.height < 44
        })
        .map((button) => ({
          text: (button.textContent ?? '').trim().slice(0, 30),
          height: Math.round(button.getBoundingClientRect().height),
        }))

      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        viewportWidth: rect?.width ?? 0,
        viewportHeight: rect?.height ?? 0,
        shortButtons,
      }
    })

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth)
    expect(metrics.shortButtons).toEqual([])

    if (width <= 640) {
      expect(metrics.viewportWidth).toBeGreaterThanOrEqual(width * 0.8)
      expect(metrics.viewportHeight).toBeGreaterThanOrEqual(300)
    } else {
      expect(metrics.viewportWidth).toBeGreaterThan(500)
      expect(metrics.viewportHeight).toBeGreaterThanOrEqual(300)
    }

    await page.screenshot({ path: screenshotPath, fullPage: true })
  }

  await checkViewport(375, 812, MOBILE_SCREENSHOT)
  await checkViewport(1280, 800, DESKTOP_SCREENSHOT)
})

test('home face pad F tile changes cube state', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  const tileF = faceTile(page, 'F')
  await expect(tileF).toBeVisible()
  const before = await getCubeState(page)
  expect(before).toHaveLength(54)

  await tileF.click()
  await expect.poll(async () => (await getCubeState(page)) !== before).toBe(true)
  expect(isUniformSolved(await getCubeState(page))).toBe(false)
  await expect(tileF).toBeEnabled()
})

test('home keyboard f then Shift+F returns to uniform solved, Shift+F turns again', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await expect.poll(async () => isUniformSolved(await getCubeState(page))).toBe(true)

  // Phím mặc định WASD+FX: f = B (thuận), Shift+F = B' (ngược): cặp này triệt tiêu nhau.
  await page.keyboard.press('f')
  await expect.poll(async () => isUniformSolved(await getCubeState(page))).toBe(false)
  await expect(faceTile(page, 'B')).toBeEnabled()

  await page.keyboard.down('Shift')
  await page.keyboard.press('F')
  await page.keyboard.up('Shift')
  await expect.poll(async () => isUniformSolved(await getCubeState(page))).toBe(true)
  await expect(faceTile(page, 'B')).toBeEnabled()

  await page.keyboard.press('f')
  await expect.poll(async () => isUniformSolved(await getCubeState(page))).toBe(false)
})

test('home face pad 12 tiles each turn cube, waiting for animation lock between clicks', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await expect.poll(async () => isUniformSolved(await getCubeState(page))).toBe(true)

  const tokens = ['U', "U'", 'D', "D'", 'L', "L'", 'R', "R'", 'F', "F'", 'B', "B'"]
  for (const token of tokens) {
    const tile = faceTile(page, token)
    await expect(tile).toBeVisible()
    await expect(tile).toBeEnabled()
    const before = await getCubeState(page)
    await tile.click()
    await expect.poll(async () => (await getCubeState(page)) !== before).toBe(true)
    await expect(tile).toBeEnabled({ timeout: 5_000 })
  }
})

test('timer running: face pad F turns cube while Ngẫu nhiên and Đặt lại stay disabled', async ({
  page,
}) => {
  await openPractice(page)

  const timer = page.getByRole('button', { name: /Đồng hồ bấm giờ/ })
  const tileF = faceTile(page, 'F')
  await expect(tileF).toBeVisible()

  await timer.scrollIntoViewIfNeeded()
  await timer.focus()
  await page.keyboard.down('Space')
  await page.waitForTimeout(450)
  await page.keyboard.up('Space')
  await expect(timer).toHaveClass(/timer-running/)

  const before = await getCubeState(page)
  expect(before).toHaveLength(54)
  await expect(tileF).toBeEnabled()
  await tileF.click()
  await expect.poll(async () => (await getCubeState(page)) !== before).toBe(true)
  await expect(tileF).toBeEnabled({ timeout: 5_000 })

  await expect(timer).toHaveClass(/timer-running/)
  await expect(page.getByRole('button', { name: /Ngẫu nhiên/ })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Về Solved', exact: true })).toBeDisabled()

  await timer.focus()
  await page.keyboard.down('Space')
  await page.waitForTimeout(50)
  await page.keyboard.up('Space')
  await expect(page.locator('.result-card')).toBeVisible()
})

test('learn guided basic-1 step 2: expected R advances, wrong tile notice, Reset clears', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  // Tab bước chọn bằng class + vị trí để chắc chắn đúng tab.
  await page.locator('.lesson-step-tab').nth(1).click()
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Phần 2')

  const summary = page.locator('.step-summary span').last()
  await expect(summary).toHaveText('0 / 13 nước')

  const tileR = faceTile(page, 'R')
  await expect(tileR).toHaveClass(/expected/)
  await tileR.click()
  await expect(summary).toHaveText('1 / 13 nước')
  await expect(faceTile(page, 'F')).toBeEnabled()

  // Nước tiếp theo là R'; bấm F sai lệch bài học -> notice khối tự do.
  const tileF = faceTile(page, 'F')
  await tileF.click()
  await expect(page.getByText(/Khối đã khác bài học/)).toBeVisible()
  await expect(tileF).toBeEnabled()

  await page.getByRole('button', { name: 'Làm lại từ đầu', exact: true }).click()
  await expect(page.getByText(/Khối đã khác bài học/)).toBeHidden()
  await expect(summary).toHaveText('0 / 13 nước')
})

test('learn Random mid-Play shows free-cube notice and non-solved cube', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  // Tab phần chọn bằng class + vị trí để chắc chắn đúng tab.
  await page.locator('.lesson-step-tab').nth(1).click()
  const summary = page.locator('.step-summary span').last()
  await expect(summary).toHaveText('0 / 13 nước')

  await page.getByRole('button', { name: 'Phát', exact: true }).click()
  await expect(summary).not.toHaveText('0 / 13 nước')

  await page.getByRole('button', { name: /Ngẫu nhiên/ }).click()
  await expect(page.getByText(/Khối đã khác bài học/)).toBeVisible()
  await expect.poll(async () => isUniformSolved(await getCubeState(page))).toBe(false)
})

test('P0-1: active nav tab keeps distinct background and text color on desktop hover and mobile tap', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  const learnTab = page.locator('.nav-button', { hasText: 'Học' })
  await learnTab.click()
  await expect(learnTab).toHaveClass(/active/)
  await learnTab.hover()

  const desktopColors = await learnTab.evaluate((el) => {
    const style = window.getComputedStyle(el)
    return { bg: style.backgroundColor, color: style.color }
  })
  expect(desktopColors.bg).not.toBe(desktopColors.color)
  expect(desktopColors.bg).not.toBe('rgb(255, 255, 255)')

  await page.setViewportSize({ width: 375, height: 812 })
  const timerTab = page.locator('.nav-button', { hasText: 'Bấm giờ' })
  await timerTab.click()
  await expect(timerTab).toHaveClass(/active/)

  const mobileColors = await timerTab.evaluate((el) => {
    const style = window.getComputedStyle(el)
    return { bg: style.backgroundColor, color: style.color }
  })
  expect(mobileColors.bg).not.toBe(mobileColors.color)
  expect(mobileColors.bg).not.toBe('rgb(255, 255, 255)')
})

test('P0-2: mobile Timer shows clock and scramble immediately without scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.locator('.nav-button', { hasText: 'Bấm giờ' }).click()
  const timerBlock = page.locator('.timer-block')
  await expect(timerBlock).toBeVisible()
  const box = await timerBlock.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.y).toBeLessThan(650)
})

test('P0-3: mobile Free Solve solutions sheet starts collapsed and does not cover cube', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.locator('.nav-button', { hasText: 'Tự do' }).click()
  await page.getByRole('button', { name: /Ngẫu nhiên/ }).click()
  await page.getByRole('button', { name: /Giải khối/ }).click()

  const sheet = page.locator('.solutions-panel.collapsed')
  await expect(sheet).toBeVisible()
  const cubeBox = await page.locator('.cube-viewport').boundingBox()
  const sheetBox = await sheet.boundingBox()
  expect(cubeBox).not.toBeNull()
  expect(sheetBox).not.toBeNull()
  expect(sheetBox!.y).toBeGreaterThanOrEqual(cubeBox!.y + cubeBox!.height)
})
