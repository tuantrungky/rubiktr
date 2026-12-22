import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function assertZeroAxeViolations(page: Page, contextLabel: string) {
  await page.waitForTimeout(200)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations, `Axe violations on ${contextLabel}`).toEqual([])
}

test('Free Solve desktop 1280x900: random -> 4 plans (impossible <= 21) -> stepper -> 2D rotate & paint -> localStorage namespaced', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await assertZeroAxeViolations(page, 'home-desktop')

  await page.getByRole('button', { name: 'Tự do', exact: true }).first().click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  // SolutionsPanel ẩn mặc định trước khi giải.
  await expect(page.locator('.solutions-panel')).toHaveCount(0)
  await assertZeroAxeViolations(page, 'freeplay-initial-desktop')

  // Random -> Giải khối -> 4 phương án xuất hiện
  await page.getByRole('button', { name: /Ngẫu nhiên/ }).click()
  await page.getByRole('button', { name: /Giải khối/ }).click()
  await expect(page.locator('.solutions-panel')).toBeVisible()

  const fastTab = page.getByRole('tab', { name: /Nhanh/ })
  const lessonTab = page.getByRole('tab', { name: /Theo bài học/ })
  const easyTab = page.getByRole('tab', { name: /Dễ làm/ })
  const impossibleTab = page.getByRole('tab', { name: /Không tưởng/ })

  await expect(fastTab).toContainText(/\d+ nước/, { timeout: 15_000 })
  await expect(lessonTab).toContainText(/\d+ nước/, { timeout: 15_000 })
  await expect(easyTab).toContainText(/\d+ nước/, { timeout: 15_000 })
  await expect(impossibleTab).toContainText(/\d+ nước/, { timeout: 15_000 })

  const impText = (await impossibleTab.innerText()).trim()
  const impCountMatch = /(\d+)\s*nước/.exec(impText)
  expect(impCountMatch).not.toBeNull()
  expect(Number(impCountMatch![1])).toBeLessThanOrEqual(21)

  await assertZeroAxeViolations(page, 'freeplay-solved-desktop')

  // Chọn phương án Không tưởng -> Stepper Next / Prev / ExplanationPanel
  await impossibleTab.click()
  await expect(page.locator('.stepper-stage-btn')).toContainText(/^Nước 0\//)
  await page.getByRole('button', { name: 'Tiến một bước' }).click()
  await expect(page.locator('.stepper-stage-btn')).toContainText(/^Nước 1\//)
  await page.getByRole('button', { name: 'Lùi một bước' }).click()
  await expect(page.locator('.stepper-stage-btn')).toContainText(/^Nước 0\//)

  // ExplanationPanel ẩn mặc định, bấm vào nút Bước để mở
  await expect(page.locator('.explanation-panel')).toHaveCount(0)
  await page.locator('.stepper-stage-btn').click()
  await expect(page.locator('.explanation-panel')).toBeVisible()

  // Chuyển sang 2D net, xoay một mặt
  await page.getByRole('tab', { name: '2D', exact: true }).click()
  await expect(page.locator('.cube-net-sticker')).toHaveCount(54)
  await assertZeroAxeViolations(page, 'freeplay-2d-rotate-desktop')

  const before2D = await page.locator('.cube-net-2d-grid').getAttribute('data-cube-state')
  await page.locator('.cube-net-face-r .cube-net-sticker').first().click()
  await expect
    .poll(async () => page.locator('.cube-net-2d-grid').getAttribute('data-cube-state'))
    .not.toBe(before2D)

  // Chuyển sang Tô màu 2D -> test state lỗi -> Về Solved
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
  await assertZeroAxeViolations(page, 'freeplay-2d-paint-desktop')
  await page.getByRole('button', { name: 'Tẩy bỏ màu' }).click()
  await page.locator('.cube-net-face-u .cube-net-sticker').first().click()
  await page.getByRole('button', { name: /Áp dụng & Giải/ }).click()
  await expect(page.locator('.facelet-message[role="alert"]')).toBeVisible()

  await page.getByRole('button', { name: 'Về Solved', exact: true }).click()
  await page.getByRole('tab', { name: '3D', exact: true }).click()

  // Kiểm tra Axe trên các route còn lại (Học, Bấm giờ, Lịch sử)
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await assertZeroAxeViolations(page, 'learn-desktop')

  await page.getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await expect(page.locator('.scramble-row code')).toBeVisible()
  await assertZeroAxeViolations(page, 'timer-desktop')

  await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Các lượt giải của bạn' })).toBeVisible()
  await assertZeroAxeViolations(page, 'history-desktop')

  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
    keys: Array.from({ length: window.localStorage.length }, (_, index) =>
      window.localStorage.key(index) ?? '',
    ),
  }))
  // Client-side cố ý ghi localStorage: phải có dữ liệu trong namespace, không dùng sessionStorage.
  expect(storage.session).toBe(0)
  expect(storage.local).toBeGreaterThan(0)
  expect(storage.keys.every((key) => key.startsWith('rubik-trainer-'))).toBe(true)
  expect(errors).toEqual([])
})

test('Mobile 390x844: 0 overflow, tap targets >= 44px, Axe = 0 across routes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()

  const routes = ['Trang chủ', 'Học', 'Tự do', 'Bấm giờ', 'Lịch sử'] as const
  for (const label of routes) {
    await page.locator('.app-nav').getByRole('button', { name: label, exact: true }).click()
    await page.waitForTimeout(250)

    const layout = await page.evaluate(() => {
      const shortButtons = [...document.querySelectorAll('button')]
        .filter((btn) => {
          if (btn.classList.contains('cube-net-sticker')) return false
          const box = btn.getBoundingClientRect()
          return box.width > 0 && box.height > 0 && box.height < 44
        })
        .map((btn) => ({
          text: (btn.textContent ?? '').trim().slice(0, 30),
          height: Math.round(btn.getBoundingClientRect().height),
        }))
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        shortButtons,
      }
    })
    expect(layout.scrollWidth, `overflow on ${label}`).toBeLessThanOrEqual(layout.innerWidth)
    expect(layout.shortButtons, `short buttons on ${label}`).toEqual([])
    await assertZeroAxeViolations(page, `mobile-390-${label}`)
  }

  // Kiểm tra thêm Free Solve 2D trên mobile 390px không tràn ngang
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('tab', { name: '2D', exact: true }).click()
  const overflow2D = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(overflow2D.scrollWidth).toBeLessThanOrEqual(overflow2D.innerWidth)
  await assertZeroAxeViolations(page, 'mobile-390-freeplay-2d')
})
