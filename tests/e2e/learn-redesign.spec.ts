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
  await page.locator('.lesson-card').first().click()
  await page.locator('.lesson-step-tab').nth(1).click()
  await expect(page.locator('.lesson-step-tab.active')).toContainText('Bước 2')
}

async function mustBox(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  return box!
}

test.beforeEach(async ({ request }) => {
  await request.put('/api/state', {
    data: { key: 'learn_ui_prefs', value: DEFAULT_LEARN_UI_PREFS },
  })
  await request.put('/api/state', {
    data: { key: 'last_lesson_id', value: 'basic-1-notation' },
  })
})

test.afterEach(async ({ request }) => {
  await request.put('/api/state', {
    data: { key: 'learn_ui_prefs', value: DEFAULT_LEARN_UI_PREFS },
  })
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
  await page.getByRole('button', { name: 'Thu gọn thanh điều khiển trái' }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/left-collapsed/)

  await page.reload()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/left-collapsed/)

  // Expand back
  await page.getByRole('button', { name: 'Mở rộng thanh điều khiển trái' }).click()
  await expect(page.locator('.learn-panels-row')).not.toHaveClass(/left-collapsed/)

  await assertZeroAxeViolations(page, 'learn-desktop-1280')
})

test('Learn customization modal: inside/outside placement, anti-lockout, persistence across reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnStep2(page)

  await page.getByRole('button', { name: 'Tuỳ chỉnh nút' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tuỳ chỉnh nút màn Học' })
  await expect(dialog).toBeVisible()
  await assertZeroAxeViolations(page, 'learn-customize-modal')

  // Switch notation placement to outside
  await dialog.getByRole('radio', { name: 'Ngoài khung (phía trên)' }).click()
  await expect(page.locator('.learn-cube-frame .step-notation-bar')).toHaveCount(0)
  await expect(page.locator('.learn-viewport-card > .step-notation-bar')).toBeVisible()

  // Switch panel placement to outside
  await dialog.getByRole('radio', { name: 'Ngoài khung (trên/dưới khối)' }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/placement-outside/)

  // Anti-lockout: hiding Prev disables hiding Next
  const prevCheckbox = dialog.getByRole('checkbox', { name: 'Nút Lùi bước' })
  const nextCheckbox = dialog.getByRole('checkbox', { name: 'Nút Tiến bước' })
  await prevCheckbox.uncheck()
  await expect(nextCheckbox).toBeDisabled()

  await dialog.getByRole('button', { name: 'Đóng' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('.learn-rail-left .button-prev')).toHaveCount(0)
  await expect(page.locator('.learn-rail-right .button-next')).toBeVisible()

  // Reload preserves prefs from SQLite /api/state
  await page.reload()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.learn-panels-row')).toHaveClass(/placement-outside/)
  await expect(page.locator('.learn-cube-frame .step-notation-bar')).toHaveCount(0)
  await expect(page.locator('.learn-rail-left .button-prev')).toHaveCount(0)

  // Reset defaults
  await page.getByRole('button', { name: 'Tuỳ chỉnh nút' }).click()
  await dialog.getByRole('button', { name: 'Mặc định' }).click()
  await dialog.getByRole('button', { name: 'Đóng' }).click()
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
