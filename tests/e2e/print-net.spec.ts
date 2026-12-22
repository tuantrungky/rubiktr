import { expect, test } from '@playwright/test'

test('Print stylesheet hides nav, HUD, and paint palette while keeping 2D net visible; screen unchanged', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()

  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  const hud = page.locator('.cube-stage-hud').first()
  await expect(hud).toBeVisible()

  // Kiểm tra 3D HUD ẩn khi in
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.app-nav')).toBeHidden()
  for (const el of await page.locator('.cube-stage-hud').all()) {
    await expect(el).toBeHidden()
  }

  // Trả về screen -> nav và HUD hiện lại như cũ
  await page.emulateMedia({ media: 'screen' })
  await expect(page.locator('.app-nav')).toBeVisible()
  await expect(hud).toBeVisible()

  // Chuyển sang Tô màu 2D -> screen hiện bảng bút + net 2D
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
  await expect(page.locator('.cube-net-palette')).toBeVisible()
  await expect(page.locator('.cube-net-2d-grid')).toBeVisible()

  // Chế độ in: nav và bảng bút ẩn, lưới net 2D vẫn hiện
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.app-nav')).toBeHidden()
  await expect(page.locator('.cube-net-palette')).toBeHidden()
  await expect(page.locator('.control-bar')).toBeHidden()
  await expect(page.locator('.free-solve-cta-row')).toBeHidden()
  await expect(page.locator('.cube-net-2d-grid')).toBeVisible()

  // Quay lại screen: giao diện trở về nguyên trạng
  await page.emulateMedia({ media: 'screen' })
  await expect(page.locator('.app-nav')).toBeVisible()
  await expect(page.locator('.cube-net-palette')).toBeVisible()
  await expect(page.locator('.cube-net-2d-grid')).toBeVisible()
})
