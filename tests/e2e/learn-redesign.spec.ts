import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { DEFAULT_LEARN_UI_PREFS } from '../../shared/types'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

function boxesOverlap(a: Box, b: Box): boolean {
  const gap = 1
  const horizontal = a.x + a.width > b.x + gap && b.x + b.width > a.x + gap
  const vertical = a.y + a.height > b.y + gap && b.y + b.height > a.y + gap
  return horizontal && vertical
}

async function assertZeroAxeViolations(page: Page, contextLabel: string) {
  await page.waitForTimeout(200)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations, `Axe violations on ${contextLabel}`).toEqual([])
}

async function openLearnStep2(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  const panelToggle = page.locator('.learn-panel-toggle')
  if ((await panelToggle.isVisible()) && (await panelToggle.getAttribute('aria-expanded')) === 'false') {
    await panelToggle.click()
  }
  await page.locator('.lesson-card').first().click()
  await page.locator('.lesson-step-tab').nth(1).click()
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Phần 2')
}

async function mustBox(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  return box!
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ({ key, prefs, lessonId }) => {
      if (window.name === '__rubik_learn_seeded__') return
      window.name = '__rubik_learn_seeded__'
      const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
      window.localStorage.setItem(
        key,
        JSON.stringify({
          ...current,
          learn_ui_prefs: prefs,
          last_lesson_id: lessonId,
        }),
      )
    },
    {
      key: 'rubik-trainer-state',
      prefs: DEFAULT_LEARN_UI_PREFS,
      lessonId: 'basic-1-notation',
    },
  )
})

test.afterEach(async ({ page }) => {
  if (!page.url().startsWith('http')) return
  await page.evaluate(
    ({ key, prefs, lessonId }) => {
      const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
      window.localStorage.setItem(
        key,
        JSON.stringify({
          ...current,
          learn_ui_prefs: prefs,
          last_lesson_id: lessonId,
        }),
      )
    },
    {
      key: 'rubik-trainer-state',
      prefs: DEFAULT_LEARN_UI_PREFS,
      lessonId: 'basic-1-notation',
    },
  )
})

test('Learn desktop 1280x900: side rails, inside notation bar, 0px canvas overlap, collapse persists, Axe 0 violations', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnStep2(page)

  const leftRail = page.locator('.learn-rail-left')
  const rightRail = page.locator('.learn-rail-right')
  const notationBar = page.locator('.learn-cube-frame .step-notation-bar')
  const canvas = page.locator('.cube-viewport canvas')

  await expect(leftRail).toBeVisible()
  await expect(rightRail).toBeVisible()
  await expect(page.locator('.learn-mobile-bar')).toBeHidden()
  await expect(notationBar).toBeVisible()
  await expect(notationBar.locator('.step-notation-token')).toContainText('R')

  const [leftBox, rightBox, notationBox, canvasBox] = await Promise.all([
    mustBox(leftRail),
    mustBox(rightRail),
    mustBox(notationBar),
    mustBox(canvas),
  ])

  expect(boxesOverlap(leftBox, canvasBox)).toBe(false)
  expect(boxesOverlap(rightBox, canvasBox)).toBe(false)
  expect(boxesOverlap(notationBox, canvasBox)).toBe(false)

  // Collapse left rail -> persists across reload
  await page.getByRole('button', { name: /Thu gọn.*thanh điều khiển trái/ }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/left-collapsed/)

  await page.reload()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/left-collapsed/)

  // Expand back
  await page.getByRole('button', { name: /Mở rộng.*thanh điều khiển trái/ }).click()
  await expect(page.locator('.learn-panels-row')).not.toHaveClass(/left-collapsed/)

  await assertZeroAxeViolations(page, 'learn-desktop-1280')
})

test('Learn customization modal: inside/outside placement, anti-lockout, persistence across reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnStep2(page)

  await page.getByRole('button', { name: 'Cài đặt nút' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sắp xếp nút (cho người lớn)' })
  await expect(dialog).toBeVisible()
  await assertZeroAxeViolations(page, 'learn-customize-modal')

  // Switch notation placement to outside
  await dialog.getByRole('radio', { name: 'Ngoài khung (phía trên)' }).click()
  // Anti-lockout: hiding Prev disables hiding Next
  const prevCheckbox = dialog.getByRole('checkbox', { name: /Nút Lùi nước/ })
  const nextCheckbox = dialog.getByRole('checkbox', { name: /Nút Tiến nước/ })
  await prevCheckbox.uncheck()
  await expect(nextCheckbox).toBeDisabled()

  // Switch panel placement to outside
  await dialog.getByRole('radio', { name: 'Ngoài khung (trên/dưới khối)' }).click()

  // Save applies draft changes
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('.learn-cube-frame .step-notation-bar')).toHaveCount(0)
  await expect(page.locator('.learn-viewport-card > .step-notation-bar')).toBeVisible()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/placement-outside/)
  await expect(page.locator('.learn-rail-left .button-prev')).toHaveCount(0)
  await expect(page.locator('.learn-rail-right .button-next')).toBeVisible()

  // Reload preserves prefs from localStorage
  await page.reload()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/placement-outside/)
  await expect(page.locator('.learn-cube-frame .step-notation-bar')).toHaveCount(0)
  await expect(page.locator('.learn-rail-left .button-prev')).toHaveCount(0)

  // Reset defaults
  await page.getByRole('button', { name: 'Cài đặt nút' }).click()
  await dialog.getByRole('button', { name: 'Mặc định' }).click()
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/placement-inside/)
  await expect(page.locator('.learn-cube-frame .step-notation-bar')).toBeVisible()
  await expect(page.locator('.learn-rail-left .button-prev')).toBeVisible()
})

test('Learn mobile 375x812: bottom tab bar, no overflow, >=44px targets, Axe 0 violations', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await openLearnStep2(page)

  await expect(page.locator('.learn-rail-left')).toBeHidden()
  await expect(page.locator('.learn-rail-right')).toBeHidden()
  const mobileBar = page.locator('.learn-mobile-bar')
  await expect(mobileBar).toBeVisible()

  const [mobileBarBox, appNavBox] = await Promise.all([
    mustBox(mobileBar),
    mustBox(page.locator('.app-nav')),
  ])
  expect(mobileBarBox.y + mobileBarBox.height).toBeLessThanOrEqual(appNavBox.y + 1)

  const metrics = await page.evaluate(() => {
    const shortButtons = [...document.querySelectorAll('button')]
      .filter((btn) => {
        const box = btn.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && box.height < 44
      })
      .map((btn) => (btn.textContent ?? '').trim())
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      shortButtons,
    }
  })

  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth)
  expect(metrics.shortButtons).toEqual([])

  await assertZeroAxeViolations(page, 'learn-mobile-375')
})

test('Learn tablet 820x900: fallback outside rails, no overflow, 0px canvas overlap', async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 900 })
  await openLearnStep2(page)

  await expect(page.locator('.learn-mobile-bar')).toBeHidden()
  const leftRail = page.locator('.learn-rail-left')
  const rightRail = page.locator('.learn-rail-right')
  const canvas = page.locator('.cube-viewport canvas')

  await expect(leftRail).toBeVisible()
  await expect(rightRail).toBeVisible()

  const [leftBox, rightBox, canvasBox] = await Promise.all([
    mustBox(leftRail),
    mustBox(rightRail),
    mustBox(canvas),
  ])
  expect(boxesOverlap(leftBox, canvasBox)).toBe(false)
  expect(boxesOverlap(rightBox, canvasBox)).toBe(false)

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  )
  expect(overflow).toBe(true)
})

test('Learn backward seek animates and restores state, Play becomes Replay at end, cleanup & dropdown work', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnStep2(page)

  // Removed elements in Learn
  await expect(page.locator('.learn-viewport-card .cube-hint')).toHaveCount(0)
  await expect(page.getByText('Xem cách xoay từng trục')).toHaveCount(0)
  await expect(page.locator('.lesson-quiz')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Bước trước', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Bước tiếp', exact: true })).toHaveCount(0)

  // Step tabs change part on desktop
  await page.locator('.lesson-step-tab').nth(0).click()
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Phần 1')
  await page.locator('.lesson-step-tab').nth(1).click()
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Phần 2')

  const viewportState = () => page.locator('.cube-viewport').first().getAttribute('data-cube-state')
  const initialState = await viewportState()
  expect(initialState).toHaveLength(54)

  // Step forward twice, then seek back twice
  const nextBtn = page.locator('.learn-rail-right .button-next')
  const prevBtn = page.locator('.learn-rail-left .button-prev')
  await nextBtn.click()
  await expect(nextBtn).toBeEnabled({ timeout: 5_000 })
  const stateAfterOne = await viewportState()
  expect(stateAfterOne).not.toBe(initialState)

  await nextBtn.click()
  await expect(nextBtn).toBeEnabled({ timeout: 5_000 })
  const stateAfterTwo = await viewportState()
  expect(stateAfterTwo).not.toBe(stateAfterOne)

  // Multi-step backward seek via StepIndicator dot 0 -> animates back to initialState
  await page.locator('.step-dot').first().click()
  await expect.poll(viewportState, { timeout: 5_000 }).toBe(initialState)
  await expect(prevBtn).toBeDisabled()

  // Set speed 2× so forward/replay sequence runs quickly, seek near end then step to final move
  await page.locator('.learn-rail-right .speed-button', { hasText: '2×' }).click()
  const moveChips = page.locator('.algorithm-row .move-chip')
  const chipCount = await moveChips.count()
  await moveChips.nth(chipCount - 1).click()
  await expect(nextBtn).toBeEnabled({ timeout: 10_000 })
  await nextBtn.click()
  await expect(page.locator('.step-notation-bar')).toContainText('Đã xong ✓', { timeout: 5_000 })
  await expect(page.locator('.step-notation-token')).toContainText('Đã hết nước của bước này ✓')
  const replayBtn = page.locator('.learn-rail-left .button-play')
  await expect(replayBtn).toContainText('Chơi lại')
  await replayBtn.click()
  await expect(page.locator('.step-summary span').last()).not.toHaveText('Hoàn thành!', {
    timeout: 5_000,
  })
  await expect(replayBtn).toContainText('Tạm dừng')
  await replayBtn.click()
})

test('Learn mobile 375x812: collapsible panel, collapsible AlgoDemoMedia, visible Reset/Random >=44px', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  const panelToggle = page.locator('.learn-panel-toggle')
  await expect(panelToggle).toBeVisible()
  await expect(panelToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#learn-panel-body')).toBeHidden()

  // Visible Reset and Random buttons on mobile
  const mobileQuick = page.locator('.learn-mobile-quick-actions')
  await expect(mobileQuick.getByRole('button', { name: /Làm lại từ đầu/ })).toBeVisible()
  await expect(mobileQuick.getByRole('button', { name: /Ngẫu nhiên/ })).toBeVisible()

  // Expand Learn panel and pick a lesson with AlgorithmDemoMedia -> collapsible <details> + poster visible on mobile
  await panelToggle.click()
  await expect(panelToggle).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#learn-panel-body')).toBeVisible()
  await page.locator('.lesson-card').nth(1).click()
  await page.locator('.lesson-step-tab').nth(1).click()
  const algoMedia = page.locator('details.algo-media')
  if ((await algoMedia.count()) > 0) {
    await expect(algoMedia).toBeVisible()
    await expect(algoMedia.locator('.algo-media-poster')).toBeVisible()
    await expect(algoMedia).not.toHaveAttribute('open', '')
  }
})

test('Freeplay mobile 360x800 & 375x812: ControlBar visible >=44px and solved cube does not overflow or expand', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const key = 'rubik-trainer-state'
    const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
    window.localStorage.setItem(key, JSON.stringify({ ...current, free_solve_view: '3d' }))
  })
  for (const [width, height] of [
    [360, 800],
    [375, 812],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
    await expect(page.locator('.cube-viewport canvas')).toBeVisible()

    const controlBar = page.locator('.free-solve-stage .control-bar')
    await expect(controlBar.getByRole('button', { name: /Ngẫu nhiên/ })).toBeVisible()
    await expect(controlBar.getByRole('button', { name: 'Về Solved', exact: true })).toBeVisible()
    await expect(controlBar.getByRole('button', { name: '1×', exact: true })).toBeVisible()

    await controlBar.getByRole('button', { name: /Ngẫu nhiên/ }).click()
    await page.getByRole('button', { name: /Giải khối/ }).click()
    await expect(page.locator('.solutions-panel.collapsed')).toBeVisible()
    await page.getByRole('button', { name: /Mở bảng giải/ }).click()
    await expect(page.getByRole('tab', { name: /Nhanh/ })).toContainText(/\d+ nước/, {
      timeout: 15_000,
    })

    const metrics = await page.evaluate(() => {
      const cubeRect = document.querySelector('.cube-viewport')?.getBoundingClientRect()
      const shortButtons = [...document.querySelectorAll('.control-bar button')]
        .filter((btn) => {
          const box = btn.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && box.height < 44
        })
        .map((btn) => (btn.textContent ?? '').trim())
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        cubeWidth: cubeRect?.width ?? 0,
        shortButtons,
      }
    })
    expect(metrics.scrollWidth, `overflow at ${width}x${height}`).toBeLessThanOrEqual(
      metrics.innerWidth,
    )
    expect(metrics.cubeWidth, `cube width at ${width}x${height}`).toBeLessThanOrEqual(
      metrics.innerWidth,
    )
    expect(metrics.shortButtons, `short ControlBar buttons at ${width}x${height}`).toEqual([])
  }
})

test('Learn backward seek ANIMATES move-by-move (no jump): intermediate states + busy window observed', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnStep2(page)

  // 0.5x speed -> ~760ms per move: đủ thời gian bắt intermediate state khi seek ngược
  await page.locator('.learn-rail-right .speed-button', { hasText: '0,5' }).click()

  const stateNow = () => page.locator('.cube-viewport').first().getAttribute('data-cube-state')
  const nextBtn = page.locator('.learn-rail-right .button-next')
  const prevBtn = page.locator('.learn-rail-left .button-prev')

  const initialState = await stateNow()
  expect(initialState).toHaveLength(54)

  // basic-1 bước 2 = "R R' U ..." -> cần 3 nước để khối khác initialState (R R' triệt tiêu)
  await nextBtn.click()
  await expect(nextBtn).toBeEnabled({ timeout: 8_000 })
  const stateAfterOne = await stateNow()
  expect(stateAfterOne).not.toBe(initialState)

  await nextBtn.click()
  await expect(nextBtn).toBeEnabled({ timeout: 8_000 })

  await nextBtn.click()
  await expect(nextBtn).toBeEnabled({ timeout: 8_000 })
  const stateAfterThree = await stateNow()
  expect(stateAfterThree).not.toBe(stateAfterOne)

  // Seek ngược về bước 1 qua step dot -> PHẢI animate từng nước ngược, không jump
  await page.locator('.step-dot').first().click()

  const observed: string[] = []
  let sawBusy = false
  let finalState: string | null = null
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    const [state, nextDisabled] = await Promise.all([stateNow(), nextBtn.isDisabled()])
    if (nextDisabled) sawBusy = true
    if (state && observed[observed.length - 1] !== state) observed.push(state)
    finalState = state
    if (state === initialState && !nextDisabled && observed.length >= 3) break
    await page.waitForTimeout(60)
  }

  // Chứng minh animation: quan sát >=3 trạng thái nối tiếp (jump chỉ có 2: đầu -> cuối)
  expect(observed.length, 'backward seek must pass intermediate states').toBeGreaterThanOrEqual(3)
  expect(observed, 'must pass through the state after 1 move').toContain(stateAfterOne)
  expect(finalState).toBe(initialState)
  expect(sawBusy, 'Next must stay locked (busy) during backward animation').toBe(true)

  // Về bước 1: Prev disabled
  await expect(prevBtn).toBeDisabled()
})

test('Learn mobile 360x800: Đặt lại/Ngẫu nhiên luôn hiện >=44px, không tràn ngang, panel gập mặc định', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()

  // Panel "Học công thức" gập mặc định trên mobile
  const panelToggle = page.locator('.learn-panel-toggle')
  await expect(panelToggle).toBeVisible()
  await expect(panelToggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#learn-panel-body')).toBeHidden()

  // Làm lại từ đầu + Ngẫu nhiên luôn hiện (không nằm trong "Thêm nút & cài đặt"), chạm >=44px
  const mobileQuick = page.locator('.learn-mobile-quick-actions')
  const resetBtn = mobileQuick.getByRole('button', { name: /Làm lại từ đầu/ })
  const randomBtn = mobileQuick.getByRole('button', { name: /Ngẫu nhiên/ })
  await expect(resetBtn).toBeVisible()
  await expect(randomBtn).toBeVisible()
  const [resetBox, randomBox] = await Promise.all([mustBox(resetBtn), mustBox(randomBtn)])
  expect(resetBox.height).toBeGreaterThanOrEqual(44)
  expect(randomBox.height).toBeGreaterThanOrEqual(44)

  // Không tràn ngang
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  )
  expect(overflow).toBe(true)
})
