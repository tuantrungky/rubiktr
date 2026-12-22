import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function seedDismissedGuide(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const key = 'rubik-trainer-state'
    const current = JSON.parse(window.localStorage.getItem(key) || '{}') as Record<string, unknown>
    window.localStorage.setItem(key, JSON.stringify({ guide_dismissed: true, ...current }))
  })
}

test('Color-blind mode persists across reload, renders 54 2D badges + palette + FacePad without overflow at 360x800, and toggles 3D cleanly', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })

  await seedDismissedGuide(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')

  // Mở nhóm cài đặt trên mobile (360×800), đo nút >=44px và bật Ký hiệu màu.
  const settingsBtn = page.getByRole('button', { name: /Âm thanh, ký hiệu màu và giao diện/ })
  await expect(settingsBtn).toBeVisible()
  await settingsBtn.click()

  const toggle = page.getByRole('button', { name: /Ký hiệu màu/ })
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  const toggleBox = await toggle.boundingBox()
  expect(toggleBox).not.toBeNull()
  expect(toggleBox!.width).toBeGreaterThanOrEqual(44)
  expect(toggleBox!.height).toBeGreaterThanOrEqual(44)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.face-pad-dot.is-colorblind')).toHaveCount(12)

  // Kiểm tra lưu đúng key colorblind_mode trong rubik-trainer-state.
  const savedState = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem('rubik-trainer-state') || '{}'),
  )
  expect(savedState.colorblind_mode).toBe(true)

  // Reload trang: trạng thái colorblind_mode vẫn giữ nguyên.
  await page.reload()
  await settingsBtn.click()
  await expect(page.getByRole('button', { name: /Ký hiệu màu/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await settingsBtn.click()

  // Kiểm tra 3D (toggle tắt/bật ở Trang chủ không lỗi WebGL/console).
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await settingsBtn.click()
  await page.getByRole('button', { name: /Ký hiệu màu/ }).click()
  await expect(page.getByRole('button', { name: /Ký hiệu màu/ })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await page.getByRole('button', { name: /Ký hiệu màu/ }).click()
  await expect(page.getByRole('button', { name: /Ký hiệu màu/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await settingsBtn.click()

  // Chuyển sang Tự do -> 2D -> Tô màu 2D trên 360×800: kiểm tra badge 2D, palette, không tràn ngang, axe sạch.
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('tab', { name: '2D', exact: true }).click()
  await expect(page.locator('.cube-net-2d-wrap')).toHaveAttribute('data-colorblind', 'true')
  await expect(page.locator('.cube-net-mobile-face .cube-net-colorblind-badge')).toHaveCount(9)

  await page.getByRole('tab', { name: 'Tô màu 2D', exact: true }).click()
  await expect(page.locator('.palette-color.is-colorblind')).toHaveCount(6)
  await expect(page.locator('.cube-net-mobile-face .cube-net-colorblind-badge')).toHaveCount(9)

  // Chờ CSS transition 150ms của tab .segmented-btn hoàn tất trước khi đo axe contrast.
  await page.waitForTimeout(250)

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth)

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  // Trên desktop (1280×800), lưới 2D hiện đủ 54 badge trên cả 54 sticker.
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('.cube-net-2d-grid .cube-net-colorblind-badge')).toHaveCount(54)

  // Chuyển lại 3D và tắt/bật không lỗi console.
  await page.getByRole('tab', { name: '3D', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  await page.getByRole('button', { name: /Ký hiệu màu/ }).click()
  await expect(page.locator('.face-pad-dot.is-colorblind')).toHaveCount(0)

  expect(errors).toEqual([])
})
