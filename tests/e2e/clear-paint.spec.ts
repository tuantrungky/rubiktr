import { expect, test } from '@playwright/test'

for (const [w, h] of [
  [360, 800],
  [1280, 900],
] as const) {
  test(`Tô màu 2D ${w}x${h}: Xoá trắng xoá hết màu, nút >=48px, không tràn ngang`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.getByRole('button', { name: 'Tự do', exact: true }).first().click()
    await page.getByRole('tab', { name: 'Tô màu 2D' }).click()

    const clear = page.getByRole('button', { name: 'Xoá trắng' })
    await expect(clear).toBeVisible()
    const box = await clear.boundingBox()
    expect(box!.height).toBeGreaterThanOrEqual(48)
    expect(box!.width).toBeGreaterThanOrEqual(48)
    const style = await clear.evaluate((el) => {
      const s = getComputedStyle(el)
      return { ta: s.touchAction, us: s.userSelect }
    })
    expect(style.ta).toBe('manipulation')
    expect(style.us).toBe('none')

    await clear.click()
    const state = page.locator('[data-cube-state]').first()
    await expect(state).toHaveAttribute('data-cube-state', '.'.repeat(54))

    // Tô lại một viên tâm sau khi xoá vẫn hoạt động.
    await page.locator('.cube-net-sticker.center').first().click()
    const afterCenterPaint = await state.getAttribute('data-cube-state')
    expect(afterCenterPaint).not.toBe('.'.repeat(54))
    expect(afterCenterPaint![4]).toBe('U')
    await clear.click()
    await expect(state).toHaveAttribute('data-cube-state', '.'.repeat(54))

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
