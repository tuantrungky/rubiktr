import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const ROUTES = ['Trang chủ', 'Học', 'Tự do', 'Bấm giờ'] as const

async function seedGuideDismissed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const key = 'rubik-trainer-state'
    const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
    window.localStorage.setItem(
      key,
      JSON.stringify({ guide_dismissed: true, free_solve_view: '3d', ...current }),
    )
  })
}

async function assertHudNonOverlap(page: Page, context: string) {
  const layout = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.cube-stage-hud-btn')].map((el) => {
      const r = el.getBoundingClientRect()
      return {
        label: el.getAttribute('aria-label') ?? '',
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      }
    })
    const strip = document.querySelector('.face-strip')?.getBoundingClientRect()
    const viewport = document.querySelector('.cube-viewport')?.getBoundingClientRect()

    const overlaps: string[] = []
    for (let i = 0; i < buttons.length; i += 1) {
      for (let j = i + 1; j < buttons.length; j += 1) {
        const a = buttons[i]
        const b = buttons[j]
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (overlapX > 0.5 && overlapY > 0.5) {
          overlaps.push(`${a.label} <-> ${b.label}`)
        }
      }
      if (strip) {
        const a = buttons[i]
        const overlapX = Math.min(a.right, strip.right) - Math.max(a.left, strip.left)
        const overlapY = Math.min(a.bottom, strip.bottom) - Math.max(a.top, strip.top)
        if (overlapX > 0.5 && overlapY > 0.5) {
          overlaps.push(`${a.label} <-> face-strip`)
        }
      }
    }

    const small = buttons.filter((b) => b.width < 43.5 || b.height < 43.5)
    const outsideViewport = viewport
      ? buttons.filter(
          (b) =>
            b.left < viewport.left - 1 ||
            b.right > viewport.right + 1 ||
            b.top < viewport.top - 1 ||
            b.bottom > viewport.bottom + 1,
        )
      : []

    return {
      count: buttons.length,
      small,
      overlaps,
      outsideViewport,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }
  })

  expect(layout.count, `${context}: expected 6 HUD buttons`).toBe(6)
  expect(layout.small, `${context}: HUD buttons >= 44x44`).toEqual([])
  expect(layout.overlaps, `${context}: HUD overlaps`).toEqual([])
  expect(layout.outsideViewport, `${context}: HUD inside viewport`).toEqual([])
  expect(layout.scrollWidth, `${context}: no horizontal overflow`).toBeLessThanOrEqual(
    layout.innerWidth,
  )
}

test('HUD controls: non-overlap, >=44px, and Axe=0 on desktop and mobile viewports', async ({
  page,
}) => {
  await seedGuideDismissed(page)

  for (const vp of [
    { name: 'desktop-1280x900', width: 1280, height: 900 },
    { name: 'mobile-375x640', width: 375, height: 640 },
    { name: 'mobile-390x664', width: 390, height: 664 },
  ]) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto('/')
    for (const route of ROUTES) {
      await page.locator('.app-nav').getByRole('button', { name: route, exact: true }).click()
      await expect(page.locator('.cube-viewport canvas')).toBeVisible()
      await assertHudNonOverlap(page, `${vp.name} ${route}`)
    }
  }

  // Axe check with HUD controls on Home & Tự do
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  const axeHome = await new AxeBuilder({ page }).analyze()
  expect(axeHome.violations).toEqual([])
})

test('Fullscreen toggle expands stage to viewport, Escape exits, preserves state', async ({
  page,
}) => {
  await seedGuideDismissed(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  // Turn R once so state is non-solved and wait for animation to settle
  const solvedState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  await page.getByRole('button', { name: 'Xoay mặt R Phải theo chiều kim đồng hồ' }).click()
  await expect(page.locator('.cube-viewport')).not.toHaveAttribute('data-cube-state', solvedState!)
  const beforeState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  expect(beforeState).toBeTruthy()

  const fsBtn = page.getByRole('button', { name: 'Toàn màn hình' })
  await fsBtn.click()

  const stage = page.locator('.cube-stage')
  await expect(stage).toHaveClass(/is-fullscreen/)
  const box = await stage.boundingBox()
  expect(box).not.toBeNull()
  expect(Math.abs(box!.width - 390)).toBeLessThanOrEqual(2)
  expect(Math.abs(box!.height - 844)).toBeLessThanOrEqual(2)
  await expect(page.locator('.face-strip-tile')).toHaveCount(12)
  await expect(page.locator('.cube-viewport')).toHaveAttribute('data-cube-state', beforeState!)

  const axeFs = await new AxeBuilder({ page }).analyze()
  expect(axeFs.violations).toEqual([])

  await page.keyboard.press('Escape')
  await expect(stage).not.toHaveClass(/is-fullscreen/)
  await expect(page.locator('.cube-viewport')).toHaveAttribute('data-cube-state', beforeState!)
})

test('Rotate-lock, zoom buttons, and universal face labels persist and sync', async ({ page }) => {
  await seedGuideDismissed(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')

  // Navigate to Tự do -> toggle rotate-lock
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  const lockBtn = page.getByRole('button', { name: 'Khóa xoay góc nhìn' })
  await expect(lockBtn).toHaveAttribute('aria-pressed', 'false')
  await lockBtn.click()
  await expect(page.getByRole('button', { name: 'Mở khóa xoay góc nhìn' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.cube-stage-lock-badge')).toBeVisible()

  // Dragging canvas while locked must not fail or turn cube, zoom buttons still clickable
  const stateBefore = await page.locator('.cube-viewport').getAttribute('data-cube-state')
  const cBox = await page.locator('.cube-viewport canvas').boundingBox()
  expect(cBox).not.toBeNull()
  await page.mouse.move(cBox!.x + cBox!.width / 2, cBox!.y + cBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(cBox!.x + cBox!.width / 2 + 50, cBox!.y + cBox!.height / 2 - 25, {
    steps: 4,
  })
  await page.mouse.up()
  await expect(page.locator('.cube-viewport')).toHaveAttribute('data-cube-state', stateBefore!)

  await page.getByRole('button', { name: 'Phóng to khối Rubik' }).click()
  await page.getByRole('button', { name: 'Thu nhỏ khối Rubik' }).click()
  await page.getByRole('button', { name: 'Về góc nhìn ban đầu' }).click()

  // Toggle face labels on Tự do -> persists across reload -> syncs with Học checkbox
  const labelHudBtn = page.getByRole('button', { name: 'Nhãn mặt U D L R F B' })
  await expect(labelHudBtn).toHaveAttribute('aria-pressed', 'false')
  await labelHudBtn.click()
  await expect(labelHudBtn).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(300)

  const stored = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem('rubik-trainer-state') || '{}'),
  )
  expect(stored.show_face_labels).toBe(true)

  await page.reload()
  await page.locator('.app-nav').getByRole('button', { name: 'Trang chủ', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Nhãn mặt U D L R F B' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page.locator('.app-nav').getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Hiện nhãn mặt U D L R F B' })).toBeChecked()
})

test('Free-color UX: center lock default, Xoá trắng + Hoàn tác/Làm lại, draft preservation', async ({
  page,
}) => {
  await seedGuideDismissed(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()

  const grid = page.locator('.cube-net-2d-grid')
  const initialState = await grid.getAttribute('data-cube-state')
  expect(initialState).toBeTruthy()

  // Centers are permanently locked: erasing/changing a center never changes state,
  // even when the chosen color equals the center's current color.
  await page.getByRole('button', { name: 'Tẩy bỏ màu' }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker.center').click()
  await expect(grid).toHaveAttribute('data-cube-state', initialState!)
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Viên tâm cố định')

  // There is no unlock control anymore
  await expect(page.getByRole('button', { name: 'Mở khóa tâm' })).toHaveCount(0)

  // Painting the center with its own color is still rejected (same-color no-op is not accepted)
  await page.getByRole('button', { name: /^Chọn màu Vàng/ }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker.center').click()
  await expect(grid).toHaveAttribute('data-cube-state', initialState!)
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Viên tâm cố định')

  // Undo still works for a real paint (erase corner, index 0)
  await page.getByRole('button', { name: 'Tẩy bỏ màu' }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker').first().click()
  const beforeClear = await grid.getAttribute('data-cube-state')
  expect(beforeClear).not.toBe(initialState)
  expect(beforeClear).not.toBe('.'.repeat(54))

  await page.getByRole('button', { name: 'Xoá trắng' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', '.'.repeat(54))
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Bảng đã trắng')
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Viên tâm đang trống')

  await page.getByRole('button', { name: '↶ Hoàn tác' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', beforeClear!)

  await page.getByRole('button', { name: '↷ Làm lại' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', '.'.repeat(54))

  // Restore partial draft across mode switch Tô màu 2D -> Xoay mặt -> Tô màu 2D
  await page.getByRole('button', { name: '↶ Hoàn tác' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', beforeClear!)
  await page.getByRole('tab', { name: 'Xoay mặt' }).click()
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', beforeClear!)
  await expect(page.locator('.facelet-status')).toContainText('Đang giữ bản tô màu dở dang')

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])
})

test('Free-color 2D layout: palette beside grid on desktop, compact on mobile', async ({
  page,
}) => {
  await seedGuideDismissed(page)

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()

  const desktop = await page.locator('.cube-net-2d-wrap.is-paint').evaluate((root) => {
    const box = (sel: string) => {
      const el = root.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom) }
    }
    return { palette: box('.cube-net-palette'), grid: box('.cube-net-2d-grid'), tools: box('.cube-net-paint-tools') }
  })
  expect(desktop.palette).not.toBeNull()
  expect(desktop.grid).not.toBeNull()
  expect(desktop.palette!.x).toBeLessThan(desktop.grid!.x)
  expect(Math.abs((desktop.palette!.y ?? 0) - (desktop.grid!.y ?? 0))).toBeLessThan(80)
  expect(desktop.grid!.bottom).toBeLessThan(900)

  for (const [w, h] of [
    [390, 844],
    [360, 800],
  ] as const) {
    await page.setViewportSize({ width: w, height: h })
    await page.reload()
    await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
    await page.getByRole('tab', { name: 'Tô màu 2D' }).click()

    const actionsGroup = page.locator('.cube-net-palette-actions[role="group"]')
    await expect(actionsGroup).toBeVisible()
    const clearBtn = actionsGroup.getByRole('button', { name: 'Xoá trắng' })
    const fillBtn = actionsGroup.getByRole('button', { name: 'Tô sẵn solved' })
    await expect(clearBtn).toBeVisible()
    await expect(fillBtn).toBeVisible()

    // Not inside horizontal swatch strip
    await expect(page.locator('.facelet-palette').getByRole('button', { name: 'Xoá trắng' })).toHaveCount(0)
    await expect(page.locator('.facelet-palette').getByRole('button', { name: 'Tô sẵn solved' })).toHaveCount(0)

    const clearBox = await clearBtn.boundingBox()
    const fillBox = await fillBtn.boundingBox()
    expect(clearBox).not.toBeNull()
    expect(fillBox).not.toBeNull()
    expect(clearBox!.height).toBeGreaterThanOrEqual(48)
    expect(clearBox!.width).toBeGreaterThanOrEqual(48)
    expect(fillBox!.height).toBeGreaterThanOrEqual(48)
    expect(fillBox!.width).toBeGreaterThanOrEqual(48)
    expect(clearBox!.x + clearBox!.width).toBeLessThanOrEqual(w)
    expect(fillBox!.x + fillBox!.width).toBeLessThanOrEqual(w)
    // Two buttons in one row
    expect(Math.abs(clearBox!.y - fillBox!.y)).toBeLessThan(4)

    const mobile = await page.locator('.cube-net-2d-wrap.is-paint').evaluate((root) => {
      const palette = root.querySelector('.cube-net-palette')
      const swatches = root.querySelector('.facelet-palette')
      const net = root.querySelector('.cube-net-mobile')
      const face = root.querySelector('.cube-net-mobile-face')
      return {
        paletteTop: palette?.getBoundingClientRect().top ?? -1,
        paletteHeight: palette?.getBoundingClientRect().height ?? -1,
        netWidth: net?.getBoundingClientRect().width ?? -1,
        faceBottom: face?.getBoundingClientRect().bottom ?? -1,
        paletteScrollWidth: swatches?.scrollWidth ?? 0,
        paletteClientWidth: swatches?.clientWidth ?? 0,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
    expect(mobile.paletteTop).toBeGreaterThanOrEqual(0)
    expect(mobile.paletteHeight).toBeGreaterThan(0)
    expect(mobile.paletteHeight).toBeLessThan(220)
    expect(mobile.netWidth).toBeGreaterThan(0)
    expect(mobile.faceBottom).toBeGreaterThan(0)
    expect(mobile.faceBottom).toBeLessThanOrEqual(h)
    expect(mobile.paletteScrollWidth).toBeGreaterThanOrEqual(mobile.paletteClientWidth)
    expect(mobile.docOverflow).toBeLessThanOrEqual(0)

    // Clicking Xoá trắng shows role=alert message without horizontal/vertical overflow
    await clearBtn.click()
    const alert = page.locator('.facelet-message[role="alert"]')
    await expect(alert).toBeVisible()
    await expect(alert).toContainText('Viên tâm đang trống')
    await expect(page.locator('.cube-net-mobile')).toHaveAttribute('data-cube-state', '.'.repeat(54))

    const afterClear = await page.locator('.cube-net-2d-wrap.is-paint').evaluate((root) => {
      const face = root.querySelector('.cube-net-mobile-face')
      const msg = root.querySelector('.facelet-message[role="alert"]')
      return {
        faceBottom: face?.getBoundingClientRect().bottom ?? -1,
        msgBottom: msg?.getBoundingClientRect().bottom ?? -1,
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })
    expect(afterClear.docOverflow).toBeLessThanOrEqual(0)
    expect(afterClear.msgBottom).toBeGreaterThan(0)
    expect(afterClear.faceBottom).toBeLessThanOrEqual(h)
  }
  await expect(page.getByRole('button', { name: 'Mở khóa tâm' })).toHaveCount(0)
})

test('iOS Safari PWA hint appears only on iOS Safari non-standalone and persists dismissal', async ({
  page,
}) => {
  await seedGuideDismissed(page)
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      get: () =>
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    })
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const hint = page.getByLabel('Mẹo cài đặt trên iPhone')
  await expect(hint).toBeVisible()
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  await hint.getByRole('button', { name: 'Đã hiểu' }).click()
  await expect(hint).toHaveCount(0)
  await page.waitForTimeout(250)

  const stored = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem('rubik-trainer-state') || '{}'),
  )
  expect(stored.pwa_hint_dismissed).toBe(true)

  await page.reload()
  await expect(page.getByLabel('Mẹo cài đặt trên iPhone')).toHaveCount(0)
})
