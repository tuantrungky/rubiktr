import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function seedInitialBest30s(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const stateKey = 'rubik-trainer-state'
    const currentState = JSON.parse(window.localStorage.getItem(stateKey) || '{}') as Record<
      string,
      unknown
    >
    window.localStorage.setItem(
      stateKey,
      JSON.stringify({ guide_dismissed: true, ...currentState }),
    )

    const solvesKey = 'rubik-trainer-solves'
    if (!window.localStorage.getItem(solvesKey)) {
      window.localStorage.setItem(
        solvesKey,
        JSON.stringify({
          items: [
            {
              id: 1,
              timeMs: 30000,
              status: 'ok',
              scramble: "R U R' U' R U R' U' R U R' U' R U R' U' R U R' U'",
              algorithm: null,
              clientId: 'seed-pb-30s',
              createdAt: '2026-12-22T00:00:00.000Z',
              effectiveMs: 30000,
            },
          ],
          total: 1,
          lastId: 1,
        }),
      )
    }
  })
}

async function runQuickSolve(page: Page): Promise<void> {
  const timer = page.locator('.timer-button')
  await timer.scrollIntoViewIfNeeded()
  await timer.focus()

  await page.keyboard.down('Space')
  await page.waitForTimeout(400)
  await page.keyboard.up('Space')
  await expect(timer).toHaveClass(/timer-running/)

  await page.waitForTimeout(250)
  await page.keyboard.down('Space')
  await page.waitForTimeout(50)
  await page.keyboard.up('Space')
  await expect(page.locator('.result-card')).toBeVisible()
}

test('PB celebration shows banner, >=44px close button, no overflow at 360x800, and clears on new run or tab switch', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })

  await seedInitialBest30s(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await expect(page.locator('.stat-row')).toContainText('Tốt nhất: 30.00')

  await runQuickSolve(page)
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()

  const banner = page.locator('.pb-celebration')
  await expect(banner).toBeVisible()
  await expect(banner).toContainText('Kỷ lục mới của bạn!')
  await expect(banner).toContainText('nhanh hơn')
  const confetti = page.locator('.pb-confetti-canvas')
  await expect(confetti).toBeVisible()
  await confetti.waitFor({ state: 'detached', timeout: 3000 })

  const closeBtn = banner.getByRole('button', { name: 'Đóng thông báo kỷ lục mới' })
  await expect(closeBtn).toBeVisible()
  const closeBox = await closeBtn.boundingBox()
  expect(closeBox).not.toBeNull()
  expect(closeBox!.width).toBeGreaterThanOrEqual(44)
  expect(closeBox!.height).toBeGreaterThanOrEqual(44)

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth)

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  // Bắt đầu lượt mới xoá banner kỷ lục
  const timer = page.locator('.timer-button')
  await timer.focus()
  await page.keyboard.down('Space')
  await page.waitForTimeout(400)
  await page.keyboard.up('Space')
  await expect(timer).toHaveClass(/timer-running/)
  await expect(banner).toBeHidden()

  // Kết thúc lượt 2 và vẫn xoá banner khi đổi tab (hoặc đóng bằng nút X)
  await page.waitForTimeout(150)
  await page.keyboard.down('Space')
  await page.waitForTimeout(50)
  await page.keyboard.up('Space')
  await expect(page.locator('.result-card')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(banner).toBeVisible()

  await page.locator('.app-nav').getByRole('button', { name: 'Học', exact: true }).click()
  await page.locator('.app-nav').getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await expect(banner).toBeHidden()

  expect(errors).toEqual([])
})

test('PB celebration respects prefers-reduced-motion without spawning confetti canvas', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await seedInitialBest30s(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Bấm giờ', exact: true }).click()

  await runQuickSolve(page)
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()

  const banner = page.locator('.pb-celebration')
  await expect(banner).toBeVisible()
  await expect(page.locator('.pb-confetti-canvas')).toHaveCount(0)

  await banner.getByRole('button', { name: 'Đóng thông báo kỷ lục mới' }).click()
  await expect(banner).toBeHidden()
})
