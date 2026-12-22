import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import * as THREE from 'three'
import { createSolvedCube, SOLVED_STATE_STRING } from '../../shared/cubeEngine'
import { DEFAULT_CAMERA_POS, STICKER_OFFSET } from '../../src/cube3d/constants'

function parseCameraPos(raw: string | null): [number, number, number] {
  expect(raw).toBeTruthy()
  const parts = raw!.split(',').map(Number)
  expect(parts).toHaveLength(3)
  return [parts[0], parts[1], parts[2]]
}

function projectWorldPointToPage(
  worldPoint: readonly [number, number, number],
  box: { x: number; y: number; width: number; height: number },
): { x: number; y: number } {
  const cam = new THREE.PerspectiveCamera(38, box.width / box.height, 0.1, 100)
  cam.position.set(...DEFAULT_CAMERA_POS)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld(true)
  const projected = new THREE.Vector3(worldPoint[0], worldPoint[1], worldPoint[2]).project(cam)
  return {
    x: box.x + ((projected.x + 1) / 2) * box.width,
    y: box.y + ((1 - projected.y) / 2) * box.height,
  }
}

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

async function dragOnCanvas(
  page: Page,
  startX: number,
  startY: number,
  dx: number,
  dy: number,
): Promise<void> {
  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + dx, startY + dy, { steps: 6 })
  await page.mouse.up()
}

test('Drag sticker turns layer accurately on Home, Learn (P1d wrongMove), and FreeSolve; drag background only orbits camera', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await seedGuideDismissed(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')

  const viewport = page.locator('.cube-viewport')
  const canvas = page.locator('.cube-viewport canvas')
  await expect(canvas).toBeVisible()
  await expect(viewport).toHaveAttribute('data-cube-state', SOLVED_STATE_STRING)

  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  const cx = box!.x + box!.width / 2
  const cy = box!.y + box!.height / 2

  // 1) Kéo vùng nền ngoài khối -> không xoay lớp nào (chỉ xoay camera).
  await dragOnCanvas(page, box!.x + 20, box!.y + 20, 60, 20)
  await page.waitForTimeout(200)
  await expect(viewport).toHaveAttribute('data-cube-state', SOLVED_STATE_STRING)

  // Về góc nhìn chuẩn rồi kiểm tra double-tap trên sticker (<8px) không tạo move.
  await page.getByRole('button', { name: 'Về góc nhìn ban đầu' }).click()
  await page.mouse.dblclick(cx, cy)
  await page.waitForTimeout(150)
  await expect(viewport).toHaveAttribute('data-cube-state', SOLVED_STATE_STRING)

  // 1b) Kéo trên viên tâm (U center) > 14px -> camera xoay góc nhìn, data-cube-state giữ nguyên.
  const camBeforeCenterDrag = parseCameraPos(await viewport.getAttribute('data-camera-pos'))
  const uCenterScreen = projectWorldPointToPage([0, 1 + STICKER_OFFSET, 0], box!)
  await dragOnCanvas(page, uCenterScreen.x, uCenterScreen.y, 65, 25)
  await expect
    .poll(async () => {
      const next = parseCameraPos(await viewport.getAttribute('data-camera-pos'))
      return Math.hypot(
        next[0] - camBeforeCenterDrag[0],
        next[1] - camBeforeCenterDrag[1],
        next[2] - camBeforeCenterDrag[2],
      )
    })
    .toBeGreaterThan(0.15)
  await expect(viewport).toHaveAttribute('data-cube-state', SOLVED_STATE_STRING)
  await page.getByRole('button', { name: 'Về góc nhìn ban đầu' }).click()

  // 2) Kéo phải trên sticker ngoài cùng (ô F của (1,1,1)) -> U'.
  await dragOnCanvas(page, cx, cy, 55, 0)
  const expectedAfterUPrime = createSolvedCube().applyMove("U'").getStateString()
  await expect(viewport).toHaveAttribute('data-cube-state', expectedAfterUPrime)

  // Kéo lên trên cùng vị trí -> R (sau U').
  await dragOnCanvas(page, cx, cy, 0, -55)
  const expectedAfterUPrimeR = createSolvedCube().applyMoves("U' R").getStateString()
  await expect(viewport).toHaveAttribute('data-cube-state', expectedAfterUPrimeR)

  // 3) Sang Học: Phần 2 (công thức bắt đầu bằng R). Kéo sai (kéo phải -> U') đi qua logic P1d wrongMoveToken.
  await page.locator('.app-nav').getByRole('button', { name: 'Học', exact: true }).click()
  await expect(canvas).toBeVisible()
  await page.getByRole('button', { name: /^Phần 2:/ }).click()
  await canvas.scrollIntoViewIfNeeded()
  const learnSummary = page.locator('.step-summary span').last()
  await expect(learnSummary).toHaveText('0 / 13 nước')
  const learnBox = await canvas.boundingBox()
  expect(learnBox).not.toBeNull()

  await dragOnCanvas(
    page,
    learnBox!.x + learnBox!.width / 2,
    learnBox!.y + learnBox!.height / 2,
    55,
    0,
  )
  await expect(page.locator('.learn-wrong-move-banner')).toBeVisible()
  await expect(page.locator('.learn-wrong-move-banner')).toContainText("Bạn vừa xoay U', bước này cần R")
  await expect(page.locator('.face-strip-tile').first()).toBeEnabled()
  await page.getByRole('button', { name: /Quay lại 1 nước/ }).click()
  await expect(page.locator('.learn-wrong-move-banner')).toBeHidden()
  await expect(learnSummary).toHaveText('0 / 13 nước')
  await expect(page.locator('.face-strip-tile').first()).toBeEnabled()

  // Kéo lên -> R (đúng bước đầu tiên) -> tiến lên 1 / 13 nước.
  await dragOnCanvas(
    page,
    learnBox!.x + learnBox!.width / 2,
    learnBox!.y + learnBox!.height / 2,
    0,
    -55,
  )
  await expect(learnSummary).toHaveText('1 / 13 nước')
  await expect(page.locator('.face-strip-tile').first()).toBeEnabled()

  // 4) Sang Tự do -> đổi state bằng drag sticker.
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await expect(canvas).toBeVisible()
  await canvas.scrollIntoViewIfNeeded()
  const freeBox = await canvas.boundingBox()
  expect(freeBox).not.toBeNull()
  const beforeFree = await viewport.getAttribute('data-cube-state')
  await dragOnCanvas(
    page,
    freeBox!.x + freeBox!.width / 2,
    freeBox!.y + freeBox!.height / 2,
    55,
    0,
  )
  await expect(viewport).not.toHaveAttribute('data-cube-state', beforeFree!)

  expect(errors).toEqual([])
})

test('Drag-turn toggle defaults ON, >=44px, updates aria-pressed, persists across reload, syncs via BroadcastChannel, and blocks multi-touch', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await seedGuideDismissed(page)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')

  const toggle = page.locator('.drag-turn-toggle')
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const toggleBox = await toggle.boundingBox()
  expect(toggleBox).not.toBeNull()
  expect(toggleBox!.width).toBeGreaterThanOrEqual(44)
  expect(toggleBox!.height).toBeGreaterThanOrEqual(44)

  const canvas = page.locator('.cube-viewport canvas')
  const viewport = page.locator('.cube-viewport')
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  expect(box).not.toBeNull()
  const cx = box!.x + box!.width / 2
  const cy = box!.y + box!.height / 2
  const stickerScreen = projectWorldPointToPage([1 + STICKER_OFFSET, 1, 1], box!)

  // 1) Multi-touch (2 ngón qua CDP) bắt đầu từ sticker khi đang bật drag-turn:
  //    hủy drag, thực hiện pinch-zoom thật (không bị xoay 1 ngón, không đổi state).
  const camBeforePinch = parseCameraPos(await viewport.getAttribute('data-camera-pos'))
  const distBefore = Math.hypot(...camBeforePinch)
  const dirBefore = camBeforePinch.map((v) => v / distBefore)

  const cdp = await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: stickerScreen.x, y: stickerScreen.y, id: 1 }],
  })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [
      { x: stickerScreen.x, y: stickerScreen.y, id: 1 },
      { x: stickerScreen.x + 40, y: stickerScreen.y + 10, id: 2 },
    ],
  })
  // Chưa kéo: 2 ngón đang giữ phải chỉ pinch-zoom, không xoay 1 ngón.
  await page.waitForTimeout(150)
  const camAfterTwoFingers = parseCameraPos(await viewport.getAttribute('data-camera-pos'))
  const distAfterFingers = Math.hypot(...camAfterTwoFingers)
  const dirAfterFingers = camAfterTwoFingers.map((v) => v / distAfterFingers)
  expect(Math.abs(distAfterFingers - distBefore)).toBeLessThan(0.001)
  expect(
    dirBefore[0] * dirAfterFingers[0] +
      dirBefore[1] * dirAfterFingers[1] +
      dirBefore[2] * dirAfterFingers[2],
  ).toBeGreaterThan(0.999)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [
      { x: stickerScreen.x - 35, y: stickerScreen.y - 10, id: 1 },
      { x: stickerScreen.x + 85, y: stickerScreen.y + 30, id: 2 },
    ],
  })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
  await cdp.detach()

  await expect
    .poll(async () => Math.hypot(...parseCameraPos(await viewport.getAttribute('data-camera-pos'))))
    .toBeLessThan(distBefore - 0.3)
  const camAfterPinch = parseCameraPos(await viewport.getAttribute('data-camera-pos'))
  const distAfter = Math.hypot(...camAfterPinch)
  const dirAfter = camAfterPinch.map((v) => v / distAfter)
  const dirDot = dirBefore[0] * dirAfter[0] + dirBefore[1] * dirAfter[1] + dirBefore[2] * dirAfter[2]
  expect(dirDot).toBeGreaterThan(0.999)
  await expect(viewport).toHaveAttribute('data-cube-state', SOLVED_STATE_STRING)
  await page.getByRole('button', { name: 'Về góc nhìn ban đầu' }).click()

  // 2) Mở tab thứ 2 để kiểm tra BroadcastChannel sync.
  const secondPage = await context.newPage()
  await secondPage.setViewportSize({ width: 1280, height: 900 })
  await secondPage.goto('/')
  await expect(secondPage.locator('.drag-turn-toggle')).toHaveAttribute('aria-pressed', 'true')

  // Tắt nút ở tab 1 -> tab 2 đổi aria-pressed="false" và localStorage lưu drag_turn_enabled: false.
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(secondPage.locator('.drag-turn-toggle')).toHaveAttribute('aria-pressed', 'false')
  await secondPage.close()

  await page.waitForTimeout(200)
  const storedOff = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem('rubik-trainer-state') || '{}'),
  )
  expect(storedOff.drag_turn_enabled).toBe(false)

  // Khi tắt, kéo trên sticker giữa khối chỉ xoay camera, không đổi data-cube-state.
  await dragOnCanvas(page, cx, cy, 55, 0)
  await page.waitForTimeout(200)
  await expect(viewport).toHaveAttribute('data-cube-state', SOLVED_STATE_STRING)

  // Reload -> vẫn giữ aria-pressed="false".
  await page.reload()
  await expect(page.locator('.drag-turn-toggle')).toHaveAttribute('aria-pressed', 'false')

  // Kiểm tra mobile 360x800: nút >= 44px, không tràn ngang, Axe = 0.
  await page.setViewportSize({ width: 360, height: 800 })
  const settingsBtn = page.getByRole('button', { name: /Âm thanh, ký hiệu màu và giao diện/ })
  await settingsBtn.click()
  const mobileToggle = page.locator('.drag-turn-toggle')
  await expect(mobileToggle).toBeVisible()
  const mobileBox = await mobileToggle.boundingBox()
  expect(mobileBox).not.toBeNull()
  expect(mobileBox!.width).toBeGreaterThanOrEqual(44)
  expect(mobileBox!.height).toBeGreaterThanOrEqual(44)
  await settingsBtn.click()

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth)

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])
  expect(errors).toEqual([])
})
