import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('paint clear alert meets axe contrast in dark/neon', async ({ page }) => {
  for (const theme of ['dark', 'neon'] as const) {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto('/')
    await page.getByRole('radio', { name: theme === 'dark' ? 'Tối' : 'Neon' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Tự do', exact: true }).first().click()
    await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
    await page.getByRole('button', { name: 'Xoá trắng' }).click()
    await expect(page.locator('.facelet-message[role="alert"]')).toContainText('Viên tâm đang trống')
    await expect
      .poll(
        () =>
          page.locator('.cube-net-history-btn').first().evaluate((el) => getComputedStyle(el).opacity),
        { message: 'undo enabled after clear', timeout: 2000 },
      )
      .toBe('1')
    const after = await new AxeBuilder({ page }).analyze()
    expect(after.violations, `axe after clear ${theme}`).toEqual([])
  }
})