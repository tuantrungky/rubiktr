import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

test.use({ hasTouch: true })

const SAFARI_VIEWPORTS = [
  { name: '375x640', width: 375, height: 640 },
  { name: '390x664', width: 390, height: 664 },
  { name: '430x710', width: 430, height: 710 },
] as const

const ROUTES = ['Trang chủ', 'Học', 'Bấm giờ', 'Tự do'] as const

async function gotoRoute(page: Page, label: (typeof ROUTES)[number]) {
  await page.locator('.app-nav').getByRole('button', { name: label, exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await expect(page.locator('.face-strip-tile')).toHaveCount(12)
}

async function seedState(page: Page, values: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    ({ key, seed }) => {
      const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
      window.localStorage.setItem(key, JSON.stringify({ ...seed, ...current }))
    },
    { key: 'rubik-trainer-state', seed: values },
  )
}

async function readStripMetrics(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('.cube-viewport canvas')
    const strip = document.querySelector('.face-strip')
    const tiles = [...document.querySelectorAll('.face-strip-tile')]
    const nav = document.querySelector('.app-nav')
    const learnBar = document.querySelector('.learn-mobile-bar')

    const cRect = canvas?.getBoundingClientRect()
    const sRect = strip?.getBoundingClientRect()
    const tileRects = tiles.map((el) => {
      const r = el.getBoundingClientRect()
      return {
        label: el.getAttribute('aria-label') ?? '',
        x: r.left,
        y: Math.round(r.top),
        w: r.width,
        h: r.height,
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
      }
    })
    const distinctRows = [...new Set(tileRects.map((t) => t.y))].sort((a, b) => a - b)
    const navRect = nav?.getBoundingClientRect()
    const learnBarRect = learnBar?.getBoundingClientRect()
    const learnBarHeight = learnBarRect && learnBarRect.height > 0 ? learnBarRect.height : 0
    const navHeight = navRect && navRect.height > 0 ? navRect.height : 0

    return {
      scrollY: window.scrollY,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      canvasBottom: cRect?.bottom ?? 0,
      canvasTop: cRect?.top ?? 0,
      stripTop: sRect?.top ?? 0,
      stripBottom: sRect?.bottom ?? 0,
      stripLeft: sRect?.left ?? 0,
      stripRight: sRect?.right ?? 0,
      distinctRows,
      tileRects,
      navHeight,
      learnBarHeight,
    }
  })
}

test('Mobile 2x6 strip geometry, no-scroll tap, >=44px, consistency, 0 horizontal overflow across 4 tabs', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await seedState(page, { guide_dismissed: true, free_solve_view: '3d' })

  for (const vp of SAFARI_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/')
    await expect(page.locator('.cube-viewport canvas')).toBeVisible()

    const relativeOffsets: number[] = []
    const tileWidths: number[] = []

    for (const route of ROUTES) {
      await gotoRoute(page, route)
      const m = await readStripMetrics(page)

      // 1) Strip ngay dưới canvas + 2 hàng × 6 ở mobile
      expect(m.stripTop, `${vp.name} ${route} stripTop >= canvasBottom`).toBeGreaterThanOrEqual(
        m.canvasBottom - 1,
      )
      expect(m.stripTop - m.canvasBottom, `${vp.name} ${route} gap <= 16`).toBeLessThanOrEqual(16)
      expect(m.stripLeft, `${vp.name} ${route} stripLeft`).toBeGreaterThanOrEqual(0)
      expect(m.stripRight, `${vp.name} ${route} stripRight`).toBeLessThanOrEqual(m.innerWidth)
      expect(m.distinctRows, `${vp.name} ${route} 2 rows`).toHaveLength(2)

      // 2) Không cuộn để bấm (scrollY = 0, nằm trên nav/learn-mobile-bar)
      // (Bấm giờ đặt .timer-panel ở trên cùng theo P0-2 nên khối nằm dưới đồng hồ)
      expect(m.scrollY, `${vp.name} ${route} scrollY=0`).toBe(0)
      if (route !== 'Bấm giờ') {
        const safeLimit = m.innerHeight - m.navHeight - (route === 'Học' ? m.learnBarHeight : 0)
        expect(m.stripBottom, `${vp.name} ${route} stripBottom <= safeLimit`).toBeLessThanOrEqual(
          safeLimit + 1,
        )
      }

      // 3) Mọi nút >= 44x44
      const small = m.tileRects.filter((t) => t.w < 44 || t.h < 44)
      expect(small, `${vp.name} ${route} small tiles`).toEqual([])

      // 6) Không cuộn ngang
      expect(m.scrollWidth, `${vp.name} ${route} no horizontal overflow`).toBeLessThanOrEqual(
        m.innerWidth,
      )

      relativeOffsets.push(Math.round(m.stripTop - m.canvasBottom))
      tileWidths.push(Math.round(m.tileRects[0].w))
    }

    // 5) Nhất quán giữa 4 tab: khoảng cách tương đối & kích thước ô |Δ| <= 1px
    const minOffset = Math.min(...relativeOffsets)
    const maxOffset = Math.max(...relativeOffsets)
    expect(maxOffset - minOffset, `${vp.name} consistent strip offset`).toBeLessThanOrEqual(1)

    const minW = Math.min(...tileWidths)
    const maxW = Math.max(...tileWidths)
    expect(maxW - minW, `${vp.name} consistent tile width`).toBeLessThanOrEqual(1)
  }

  // Landscape 844x390: không vỡ, không tràn ngang, đủ 12 nút >= 44px
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  for (const route of ROUTES) {
    await gotoRoute(page, route)
    const m = await readStripMetrics(page)
    expect(m.scrollWidth, `landscape ${route}`).toBeLessThanOrEqual(m.innerWidth)
    const small = m.tileRects.filter((t) => t.w < 44 || t.h < 44)
    expect(small, `landscape ${route} small tiles`).toEqual([])
  }

  // >=641px (768x900): 1 hàng 12 nút
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto('/')
  await gotoRoute(page, 'Trang chủ')
  const desktopStrip = await readStripMetrics(page)
  expect(desktopStrip.distinctRows).toHaveLength(1)

  expect(errors).toEqual([])
})

test('Tap vs drag: tap strip turns cube, drag canvas turns layer, drag from strip does not', async ({
  page,
}) => {
  await seedState(page, { guide_dismissed: true })
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/')
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  const initialState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  expect(initialState).toBeTruthy()

  // (i) Tap R bằng tọa độ (không scrollIntoView) -> đổi state
  const rBox = await page
    .getByRole('button', { name: 'Xoay mặt R Phải theo chiều kim đồng hồ' })
    .boundingBox()
  expect(rBox).not.toBeNull()
  await page.touchscreen.tap(rBox!.x + rBox!.width / 2, rBox!.y + rBox!.height / 2)
  await expect(page.locator('.cube-viewport')).not.toHaveAttribute('data-cube-state', initialState!)
  const afterTapState = await page.locator('.cube-viewport').getAttribute('data-cube-state')

  // (ii) Kéo trên canvas -> xoay lớp (P1f mặc định A)
  const cBox = await page.locator('.cube-viewport canvas').boundingBox()
  expect(cBox).not.toBeNull()
  await page.mouse.move(cBox!.x + cBox!.width / 2, cBox!.y + cBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(cBox!.x + cBox!.width / 2 + 60, cBox!.y + cBox!.height / 2 - 20, {
    steps: 6,
  })
  await page.mouse.up()
  await expect(page.locator('.cube-viewport')).not.toHaveAttribute('data-cube-state', afterTapState!, {
    timeout: 2000,
  })
  const afterDragState = await page.locator('.cube-viewport').getAttribute('data-cube-state')

  // (iii) Kéo 40px bắt đầu từ nút R -> không xoay
  await page.mouse.move(rBox!.x + rBox!.width / 2, rBox!.y + rBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(rBox!.x + rBox!.width / 2 + 40, rBox!.y + rBox!.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(200)
  await expect(page.locator('.cube-viewport')).toHaveAttribute('data-cube-state', afterDragState!)

  // (iv) Kéo từ strip lên canvas -> không xoay
  await page.mouse.move(rBox!.x + rBox!.width / 2, rBox!.y + rBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(cBox!.x + cBox!.width / 2, cBox!.y + cBox!.height / 2, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(200)
  await expect(page.locator('.cube-viewport')).toHaveAttribute('data-cube-state', afterDragState!)
})

test('HUD drag toggle: default on; off stops canvas drag; on restores', async ({ page }) => {
  await seedState(page, { guide_dismissed: true })
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/')
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  const viewport = page.locator('.cube-viewport')
  const hud = page.locator('.cube-stage-hud-drag-toggle')
  const headerToggle = page.locator('.drag-turn-toggle')
  await expect(hud).toBeVisible()
  await expect(hud).toHaveAttribute('aria-pressed', 'true')
  await expect(headerToggle).toHaveAttribute('aria-pressed', 'true')

  const dragCanvas = async (dx: number, dy: number) => {
    const cBox = await page.locator('.cube-viewport canvas').boundingBox()
    expect(cBox).not.toBeNull()
    await page.mouse.move(cBox!.x + cBox!.width / 2, cBox!.y + cBox!.height / 2)
    await page.mouse.down()
    await page.mouse.move(cBox!.x + cBox!.width / 2 + dx, cBox!.y + cBox!.height / 2 + dy, {
      steps: 6,
    })
    await page.mouse.up()
  }
  const state = () => viewport.getAttribute('data-cube-state')

  // Mặc định bật: kéo trên canvas xoay lớp.
  const initial = await state()
  expect(initial).toBeTruthy()
  await dragCanvas(60, -20)
  await expect(viewport).not.toHaveAttribute('data-cube-state', initial!, { timeout: 2000 })

  // Tắt bằng HUD: header & HUD cùng false, kéo trên canvas chỉ xoay góc nhìn (không đổi state).
  await hud.tap()
  await expect(hud).toHaveAttribute('aria-pressed', 'false')
  await expect(headerToggle).toHaveAttribute('aria-pressed', 'false')
  const afterOff = await state()
  await dragCanvas(30, 0)
  await page.waitForTimeout(200)
  await expect(viewport).toHaveAttribute('data-cube-state', afterOff!)

  // Bật lại bằng HUD: ngay lập tức khôi phục kéo xoay lớp (không cần reset góc nhìn).
  await hud.tap()
  await expect(hud).toHaveAttribute('aria-pressed', 'true')
  await expect(headerToggle).toHaveAttribute('aria-pressed', 'true')
  await dragCanvas(60, -20)
  await expect(viewport).not.toHaveAttribute('data-cube-state', afterOff!, { timeout: 2000 })
})

test('Learn, Timer, FreeSolve behaviors + sticky elementFromPoint + safe-area + axe', async ({
  page,
}) => {
  await seedState(page, { guide_dismissed: true, free_solve_view: '3d' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  // 7) Learn: tap expected -> advance; tap khác -> banner "Khối đã khác bài học"
  await gotoRoute(page, 'Học')
  await page.locator('#lesson-step-select').selectOption('1') // Phần 2: R R' U U' ...
  await expect(page.locator('.learn-mobile-bar')).toContainText('1/13')
  const expectedTile = page.locator('.face-strip-tile.expected')
  await expect(expectedTile).toHaveCount(1)
  await expectedTile.tap()
  await expect(page.locator('.learn-mobile-bar')).toContainText('2/13')

  // Tap nút khác (B) -> freeCube banner
  await page.getByRole('button', { name: 'Xoay mặt B Sau theo chiều kim đồng hồ' }).tap()
  await expect(page.getByText(/Khối đã khác bài học/)).toBeVisible()

  // 10) Sticky khi cuộn 400px ở Học + không bị nav/bar che (elementFromPoint)
  await page.evaluate(() => window.scrollTo(0, 400))
  await page.waitForTimeout(150)
  const learnStickyOk = await page.evaluate(() => {
    const stage = document.querySelector('.cube-stage.is-sticky')
    const tiles = [...document.querySelectorAll('.face-strip-tile')]
    const stageTop = stage?.getBoundingClientRect().top ?? -1
    const unoccluded = tiles.every((tile) => {
      const r = tile.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return hit === tile || tile.contains(hit)
    })
    return { stageTop, unoccluded }
  })
  expect(learnStickyOk.stageTop).toBeGreaterThanOrEqual(40)
  expect(learnStickyOk.stageTop).toBeLessThanOrEqual(70)
  expect(learnStickyOk.unoccluded).toBe(true)

  // 11) Safe-area inset = 34px: strip vẫn không bị learn-mobile-bar/nav che
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.addStyleTag({ content: ':root { --safe-bottom: 34px; }' })
  await page.waitForTimeout(100)
  const safeAreaOk = await page.evaluate(() => {
    const strip = document.querySelector('.face-strip')?.getBoundingClientRect()
    const learnBar = document.querySelector('.learn-mobile-bar')?.getBoundingClientRect()
    return {
      stripBottom: strip?.bottom ?? 0,
      learnBarTop: learnBar?.top ?? window.innerHeight,
    }
  })
  expect(safeAreaOk.stripBottom).toBeLessThanOrEqual(safeAreaOk.learnBarTop + 1)

  // 8) Timer: hold không kích hoạt khi tap strip; strip xoay khi timerRunning; chặn khi pendingResult
  await gotoRoute(page, 'Bấm giờ')
  const timerStateBefore = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  await page.getByRole('button', { name: 'Xoay mặt R Phải theo chiều kim đồng hồ' }).tap()
  await expect(page.locator('.cube-viewport')).not.toHaveAttribute(
    'data-cube-state',
    timerStateBefore!,
  )
  await expect(page.locator('.timer-display')).toContainText('0.00')

  // Hold-to-start -> release -> timer running -> tap strip F
  const timerBtn = page.getByRole('button', { name: /Đồng hồ bấm giờ/ })
  await timerBtn.dispatchEvent('pointerdown')
  await page.waitForTimeout(450)
  await timerBtn.dispatchEvent('pointerup')
  await expect(timerBtn).toHaveClass(/timer-running/)
  const stateWhileRunning = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  await page.getByRole('button', { name: 'Xoay mặt F Trước theo chiều kim đồng hồ' }).tap()
  await expect(page.locator('.cube-viewport')).not.toHaveAttribute(
    'data-cube-state',
    stateWhileRunning!,
  )

  // Dừng timer -> pendingResult -> strip bị aria-disabled và không xoay
  await timerBtn.dispatchEvent('pointerdown')
  await timerBtn.dispatchEvent('pointerup')
  await expect(page.locator('.result-card')).toBeVisible()
  const uTile = page.getByRole('button', { name: 'Xoay mặt U Trên theo chiều kim đồng hồ' })
  await expect(uTile).toHaveAttribute('aria-disabled', 'true')
  const pendingState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  const uBox = await uTile.boundingBox()
  expect(uBox).not.toBeNull()
  await page.touchscreen.tap(uBox!.x + uBox!.width / 2, uBox!.y + uBox!.height / 2)
  await page.waitForTimeout(150)
  await expect(page.locator('.cube-viewport')).toHaveAttribute('data-cube-state', pendingState!)

  // Bỏ lượt trước khi rời trang Bấm giờ (LG-P0-02 hỏi xác nhận nếu còn pendingResult)
  // Batch 1 đổi "Bỏ lượt" thành 2 bước: bấm lần 1 hiện "Bỏ lượt?", lần 2 mới hủy.
  await page.locator('.result-card').getByRole('button', { name: 'Bỏ lượt', exact: true }).tap()
  await expect(
    page.locator('.result-card').getByRole('button', { name: 'Bỏ lượt?', exact: true }),
  ).toBeVisible()
  await page.locator('.result-card').getByRole('button', { name: 'Bỏ lượt?', exact: true }).tap()
  await expect(page.locator('.result-card')).toHaveCount(0)

  // 9) FreeSolve: strip hiện trước Giải khối; xoay tay khi có solutions -> hủy plan + toast
  await gotoRoute(page, 'Tự do')
  await expect(page.locator('.face-strip-tile')).toHaveCount(12)
  await page.locator('.control-bar').getByRole('button', { name: /Ngẫu nhiên/ }).tap()
  await page.getByRole('button', { name: /Giải khối/ }).tap()
  await expect(page.locator('.solutions-panel')).toBeVisible()

  await page.getByRole('button', { name: 'Xoay mặt R Phải theo chiều kim đồng hồ' }).tap()
  await expect(page.locator('.free-solve-toast')).toContainText('Đã hủy lời giải')
  await expect(page.locator('.solutions-panel')).toHaveCount(0)

  // 12) Axe check (contrast, name, target-size)
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])
})
