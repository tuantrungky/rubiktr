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
    const pills = [...document.querySelectorAll('.cube-stage-hud-pill')].map((el) => {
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
    const badgeEl = document.querySelector('.cube-stage-lock-badge')
    const badgeRect = badgeEl ? badgeEl.getBoundingClientRect() : null
    const badge =
      badgeRect && badgeRect.width > 0 && badgeRect.height > 0
        ? {
            label: 'cube-stage-lock-badge',
            left: badgeRect.left,
            top: badgeRect.top,
            right: badgeRect.right,
            bottom: badgeRect.bottom,
          }
        : null
    const strip = document.querySelector('.face-strip')?.getBoundingClientRect()
    const viewport = document.querySelector('.cube-viewport')?.getBoundingClientRect()

    const hudItems = [...buttons, ...pills, ...(badge ? [badge] : [])]
    const overlaps: string[] = []
    for (let i = 0; i < hudItems.length; i += 1) {
      for (let j = i + 1; j < hudItems.length; j += 1) {
        const a = hudItems[i]
        const b = hudItems[j]
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (overlapX > 0.5 && overlapY > 0.5) {
          overlaps.push(`${a.label} <-> ${b.label}`)
        }
      }
      if (strip) {
        const a = hudItems[i]
        const overlapX = Math.min(a.right, strip.right) - Math.max(a.left, strip.left)
        const overlapY = Math.min(a.bottom, strip.bottom) - Math.max(a.top, strip.top)
        if (overlapX > 0.5 && overlapY > 0.5) {
          overlaps.push(`${a.label} <-> face-strip`)
        }
      }
    }

    const touchTargets = [...buttons, ...pills]
    const small = touchTargets.filter((b) => b.width < 43.5 || b.height < 43.5)
    const outsideViewport = viewport
      ? hudItems.filter(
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

  expect(layout.count, `${context}: expected 7 HUD buttons`).toBe(7)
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
    { name: 'mobile-360x800', width: 360, height: 800 },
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

  // Verify rotateLocked=true lock badge does not overlap top-right HUD at 360x800 (including Học with bottom-left pills)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Khóa xoay góc nhìn' }).click()
  for (const route of ['Trang chủ', 'Học', 'Tự do'] as const) {
    await page.locator('.app-nav').getByRole('button', { name: route, exact: true }).click()
    await expect(page.locator('.cube-viewport canvas')).toBeVisible()
    await expect(page.locator('.cube-stage-lock-badge')).toBeVisible()
    await assertHudNonOverlap(page, `mobile-360x800 rotateLocked=true ${route}`)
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

test('Free-color UX: paintable unique centers, Xoá trắng + Hoàn tác/Làm lại, draft preservation, Về Solved', async ({
  page,
}) => {
  await seedGuideDismissed(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()

  // Reset control is "Về Solved" in rotate mode as well
  await expect(page.locator('.control-bar').getByRole('button', { name: 'Về Solved', exact: true })).toBeVisible()

  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
  await expect(page.locator('.control-bar').getByRole('button', { name: 'Về Solved', exact: true })).toBeVisible()

  const grid = page.locator('.cube-net-2d-grid')
  const initialState = await grid.getAttribute('data-cube-state')
  expect(initialState).toBeTruthy()

  // Erasing a center is allowed and frees its color
  await page.getByRole('button', { name: 'Tẩy bỏ màu' }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker.center').click()
  const afterEraseU = await grid.getAttribute('data-cube-state')
  expect(afterEraseU).not.toBe(initialState)
  expect(afterEraseU![4]).toBe('.')

  // There is no lock/unlock control anymore
  await expect(page.getByRole('button', { name: 'Mở khóa tâm' })).toHaveCount(0)

  // Painting U center with a color already used by another center (Xanh lá = F) must be rejected
  await page.getByRole('button', { name: /^Chọn màu Xanh lá/ }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker.center').click()
  await expect(grid).toHaveAttribute('data-cube-state', afterEraseU!)
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText(
    'Màu Xanh lá đã dùng ở viên tâm khác — chọn màu khác.',
  )

  // Erasing F center frees Xanh lá, so painting U center with Xanh lá now succeeds
  await page.getByRole('button', { name: 'Tẩy bỏ màu' }).click()
  await page.locator('.cube-net-face-f .cube-net-sticker.center').click()
  await page.getByRole('button', { name: /^Chọn màu Xanh lá/ }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker.center').click()
  const afterMoveGreenCenter = await grid.getAttribute('data-cube-state')
  expect(afterMoveGreenCenter![4]).toBe('F')
  expect(afterMoveGreenCenter![22]).toBe('.')

  // Undo & redo for center edits
  await page.getByRole('button', { name: '↶ Hoàn tác' }).click()
  const afterUndoCenter = await grid.getAttribute('data-cube-state')
  expect(afterUndoCenter![4]).toBe('.')
  await page.getByRole('button', { name: '↷ Làm lại' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', afterMoveGreenCenter!)

  const beforeClear = afterMoveGreenCenter!

  await page.getByRole('button', { name: 'Xoá trắng' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', '.'.repeat(54))
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Bảng đã trắng')
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Viên tâm đang trống')

  // Painting a center on a cleared 54-dot board succeeds
  await page.getByRole('button', { name: /^Chọn màu Vàng/ }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker.center').click()
  const afterPaintEmptyCenter = await grid.getAttribute('data-cube-state')
  expect(afterPaintEmptyCenter![4]).toBe('U')
  expect(afterPaintEmptyCenter!.slice(0, 4)).toBe('....')

  // Duplicate center on a cleared board is also rejected
  await page.locator('.cube-net-face-d .cube-net-sticker.center').click()
  await expect(grid).toHaveAttribute('data-cube-state', afterPaintEmptyCenter!)
  await expect(page.locator('.facelet-message[role="alert"]')).toContainText(
    'Màu Vàng đã dùng ở viên tâm khác — chọn màu khác.',
  )

  // Undo back to cleared, then back to beforeClear
  await page.getByRole('button', { name: '↶ Hoàn tác' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', '.'.repeat(54))
  await page.getByRole('button', { name: '↶ Hoàn tác' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', beforeClear)

  await page.getByRole('button', { name: '↷ Làm lại' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', '.'.repeat(54))

  // Restore partial draft across mode switch Tô màu 2D -> Xoay mặt -> Tô màu 2D
  await page.getByRole('button', { name: '↶ Hoàn tác' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', beforeClear)
  await page.getByRole('tab', { name: 'Xoay mặt' }).click()
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
  await expect(grid).toHaveAttribute('data-cube-state', beforeClear)
  await expect(page.locator('.facelet-status')).toContainText('Đang giữ bản tô màu dở dang')

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])
})

test('Camera button styling: outlined primary, height, no overflow, axe across light/dark/neon', async ({
  page,
}) => {
  await seedGuideDismissed(page)

  // Desktop 1280x900
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()

  const camBtn = page.locator('.free-solve-camera-btn')
  await expect(camBtn).toBeVisible()
  const desktopStyle = await camBtn.evaluate((el) => {
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    return {
      borderTopWidth: cs.borderTopWidth,
      borderTopStyle: cs.borderTopStyle,
      height: rect.height,
    }
  })
  expect(desktopStyle.borderTopWidth).toBe('2px')
  expect(desktopStyle.borderTopStyle).toBe('solid')
  expect(desktopStyle.height).toBeGreaterThanOrEqual(44)

  // Mobile 360x800 and 390x844 across light/dark/neon
  for (const theme of ['light', 'dark', 'neon'] as const) {
    await page.setViewportSize({ width: 1280, height: 900 })
    const radioName = theme === 'light' ? 'Sáng' : theme === 'dark' ? 'Tối' : 'Neon'
    await page.getByRole('radio', { name: radioName }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.waitForTimeout(250)

    for (const [w, h] of [
      [360, 800],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width: w, height: h })
      const metrics = await camBtn.evaluate((el) => {
        const rect = el.getBoundingClientRect()
        return {
          height: rect.height,
          right: rect.right,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }
      })
      expect(metrics.height, `${theme} ${w}x${h} cam height`).toBeGreaterThanOrEqual(48)
      expect(metrics.right, `${theme} ${w}x${h} cam right`).toBeLessThanOrEqual(w)
      expect(metrics.overflow, `${theme} ${w}x${h} overflow`).toBeLessThanOrEqual(0)
    }

    const axe = await new AxeBuilder({ page }).analyze()
    expect(axe.violations, `axe ${theme} free-solve camera btn`).toEqual([])
  }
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
