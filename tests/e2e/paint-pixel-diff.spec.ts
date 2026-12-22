import { expect, test, type Page } from '@playwright/test'

async function openPaint2D(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('tab', { name: 'Tô màu 2D' }).click()
  await expect(page.getByRole('button', { name: 'Xoá trắng' })).toBeVisible()
}

for (const [width, height, netSelector] of [
  [1280, 900, '.cube-net-2d-grid'],
  [360, 800, '.cube-net-mobile'],
] as const) {
  test(`Paint 2D pixel-diff (${width}x${height}): clear -> paint center changes pixels -> repeat same color produces 0 diff`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openPaint2D(page)

    const clearBtn = page.getByRole('button', { name: 'Xoá trắng' })
    await clearBtn.click()

    const net = page.locator(netSelector)
    await expect(net).toBeVisible()
    await expect(net).toHaveAttribute('data-cube-state', '.'.repeat(54))

    // Đảm bảo paint hoàn toàn ổn định trước khi chụp baseline.
    await page.waitForTimeout(200)
    const baselineBuffer = await net.screenshot({ animations: 'disabled' })

    // Sau Xoá trắng, màu đang chọn mặc định là Vàng (U). Tô 1 ô tâm ở mặt đang hiện.
    const centerSticker = net.locator('.cube-net-sticker.center').first()
    await expect(centerSticker).toBeVisible()
    await centerSticker.click()

    const stateAfterFirst = await net.getAttribute('data-cube-state')
    expect(stateAfterFirst).toHaveLength(54)
    expect(stateAfterFirst).not.toBe('.'.repeat(54))
    expect(stateAfterFirst![4]).toBe('U')

    await page.waitForTimeout(200)
    const afterFirstBuffer = await net.screenshot({ animations: 'disabled' })
    expect(Buffer.compare(baselineBuffer, afterFirstBuffer)).not.toBe(0)

    // Bấm lại đúng ô tâm đó với cùng màu đang chọn -> state và ảnh pixel không đổi.
    await centerSticker.click()
    const stateAfterSecond = await net.getAttribute('data-cube-state')
    expect(stateAfterSecond).toBe(stateAfterFirst)

    await page.waitForTimeout(200)
    const afterSecondBuffer = await net.screenshot({ animations: 'disabled' })
    expect(Buffer.compare(afterFirstBuffer, afterSecondBuffer)).toBe(0)
  })
}
