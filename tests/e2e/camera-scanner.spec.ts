import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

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

test('Camera denied fallback: Vietnamese recovery UI, photo upload input, manual 2D handoff, Axe=0', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () =>
          Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })),
      },
    })
  })
  await seedGuideDismissed(page)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('button', { name: '📷 Quét camera' }).click()

  const dialog = page.getByRole('dialog', { name: 'Quét Rubik bằng camera' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.camera-error-box')).toContainText('Cài đặt → Safari → Camera')
  await expect(dialog.locator('input[type="file"][capture="environment"]')).toHaveCount(1)

  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations).toEqual([])

  await dialog.getByRole('button', { name: '🎨 Tô màu 2D' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Tô màu 2D' })).toHaveAttribute('aria-selected', 'true')
  expect(errors).toEqual([])
})

test('Mocked getUserMedia 6-face capture -> confirm CubeNet2D -> retake -> Apply & Solve', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  // Tạo stream canvas giả lập vẽ đúng 6 mặt của khối sau scramble "R U R' U'"
  // Thứ tự quét: F -> R -> B -> L -> U -> D
  await page.addInitScript(() => {
    const WCA: Record<string, string> = {
      U: '#FACC15',
      D: '#F8FAFC',
      F: '#16A34A',
      B: '#2563EB',
      R: '#DC2626',
      L: '#F97316',
    }
    // State sau scramble "R U R' U'" (tính từ CubeEngine chuẩn U R F D L B):
    // U: U U B | U U F | R R F -> UUF UUF RRF? Không, dùng đúng chuỗi đã kiểm chứng:
    // Thay bằng chuỗi đã giải xoay R (9 bước/mặt):
    // R: U=[UUF UUF UUF], R=[RRR RRR RRR], F=[FFD FFD FFD], D=[DDB DDB DDB], L=[LLL LLL LLL], B=[UBB UBB UBB]
    const FACES: Record<string, string> = {
      F: 'FFDFFDFFD',
      R: 'RRRRRRRRR',
      B: 'UBBUBBUBB',
      L: 'LLLLLLLLL',
      U: 'UUFUUFUUF',
      D: 'DDBDDBDDB',
    }

    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 240
    const ctx = canvas.getContext('2d')!

    const drawFace = (faceKey: string) => {
      const cells = FACES[faceKey] ?? 'UUUUUUUUU'
      ctx.fillStyle = '#111827'
      ctx.fillRect(0, 0, 240, 240)
      const inset = Math.round(240 * 0.08)
      const size = 240 - inset * 2
      const cell = size / 3
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          ctx.fillStyle = WCA[cells[r * 3 + c]]
          ctx.fillRect(
            inset + c * cell + 3,
            inset + r * cell + 3,
            cell - 6,
            cell - 6,
          )
        }
      }
    }

    let currentFace = 'F'
    drawFace(currentFace)
    ;(window as unknown as { __setMockCameraFace: (f: string) => void }).__setMockCameraFace = (
      f: string,
    ) => {
      currentFace = f
      drawFace(f)
    }

    const timer = window.setInterval(() => {
      drawFace(currentFace)
    }, 50)

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const stream = canvas.captureStream(15)
          const origStop = stream.getTracks()[0]?.stop?.bind(stream.getTracks()[0])
          if (stream.getTracks()[0]) {
            stream.getTracks()[0].stop = () => {
              window.clearInterval(timer)
              origStop?.()
            }
          }
          return stream
        },
      },
    })
  })
  await seedGuideDismissed(page)

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('button', { name: '📷 Quét camera' }).click()

  const dialog = page.getByRole('dialog', { name: 'Quét Rubik bằng camera' })
  await expect(dialog).toBeVisible()

  for (const face of ['F', 'R', 'B', 'L', 'U', 'D'] as const) {
    await page.evaluate((f) => {
      ;(window as unknown as { __setMockCameraFace: (x: string) => void }).__setMockCameraFace(f)
    }, face)
    await page.waitForTimeout(180)
    const shutter = dialog.getByRole('button', { name: `📸 Chụp mặt ${face}` })
    await expect(shutter).toBeEnabled()
    await shutter.click()
  }

  // Sang màn xác nhận CubeNet2D
  await expect(dialog.getByRole('heading', { name: 'Kiểm tra & xác nhận màu' })).toBeVisible()
  await expect(dialog.locator('.cube-net-sticker')).toHaveCount(54)

  const axeConfirm = await new AxeBuilder({ page }).analyze()
  expect(axeConfirm.violations).toEqual([])

  // Chụp lại 1 mặt (F) giữ nguyên 5 mặt kia
  await dialog.getByRole('button', { name: 'Chụp lại mặt F' }).click()
  await expect(dialog.getByRole('heading', { name: /Quét mặt 1\/6/ })).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as { __setMockCameraFace: (x: string) => void }).__setMockCameraFace('F')
  })
  await page.waitForTimeout(180)
  await dialog.getByRole('button', { name: '📸 Chụp mặt F' }).click()
  await expect(dialog.getByRole('heading', { name: 'Kiểm tra & xác nhận màu' })).toBeVisible()

  // Áp dụng & Giải -> mở SolutionsPanel
  await dialog.getByRole('button', { name: '✨ Áp dụng & Giải' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.solutions-panel')).toBeVisible()
  await expect(page.getByRole('tab', { name: /Nhanh/ })).toContainText(/\d+ nước/, {
    timeout: 15_000,
  })

  // Không lưu ảnh/khung hình vào localStorage
  const storage = await page.evaluate(() =>
    Array.from({ length: window.localStorage.length }, (_, i) => {
      const k = window.localStorage.key(i) ?? ''
      return { k, v: window.localStorage.getItem(k) ?? '' }
    }),
  )
  expect(storage.every((entry) => entry.k.startsWith('rubik-trainer-'))).toBe(true)
  expect(storage.some((entry) => entry.v.includes('data:image'))).toBe(false)
  expect(errors).toEqual([])
})

test('Confirm screen shows specific Vietnamese physical error (flipped edge) with ?/retake guidance', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await page.addInitScript(() => {
    const WCA: Record<string, string> = {
      U: '#FACC15',
      D: '#F8FAFC',
      F: '#16A34A',
      B: '#2563EB',
      R: '#DC2626',
      L: '#F97316',
    }
    // Khối đã giải nhưng lật ngược viên cạnh UF (trao F[1] và U[7]) -> lỗi cạnh bị lật.
    const FACES: Record<string, string> = {
      F: 'FUFFFFFFF',
      R: 'RRRRRRRRR',
      B: 'BBBBBBBBB',
      L: 'LLLLLLLLL',
      U: 'UUUUUUUFU',
      D: 'DDDDDDDDD',
    }

    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 240
    const ctx = canvas.getContext('2d')!

    const drawFace = (faceKey: string) => {
      const cells = FACES[faceKey] ?? 'UUUUUUUUU'
      ctx.fillStyle = '#111827'
      ctx.fillRect(0, 0, 240, 240)
      const inset = Math.round(240 * 0.08)
      const size = 240 - inset * 2
      const cell = size / 3
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          ctx.fillStyle = WCA[cells[r * 3 + c]]
          ctx.fillRect(inset + c * cell + 3, inset + r * cell + 3, cell - 6, cell - 6)
        }
      }
    }

    let currentFace = 'F'
    drawFace(currentFace)
    ;(window as unknown as { __setMockCameraFace: (f: string) => void }).__setMockCameraFace = (
      f: string,
    ) => {
      currentFace = f
      drawFace(f)
    }

    const timer = window.setInterval(() => {
      drawFace(currentFace)
    }, 50)

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const stream = canvas.captureStream(15)
          const origStop = stream.getTracks()[0]?.stop?.bind(stream.getTracks()[0])
          if (stream.getTracks()[0]) {
            stream.getTracks()[0].stop = () => {
              window.clearInterval(timer)
              origStop?.()
            }
          }
          return stream
        },
      },
    })
  })
  await seedGuideDismissed(page)

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/')
  await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
  await page.getByRole('button', { name: '📷 Quét camera' }).click()

  const dialog = page.getByRole('dialog', { name: 'Quét Rubik bằng camera' })
  await expect(dialog).toBeVisible()

  for (const face of ['F', 'R', 'B', 'L', 'U', 'D'] as const) {
    await page.evaluate((f) => {
      ;(window as unknown as { __setMockCameraFace: (x: string) => void }).__setMockCameraFace(f)
    }, face)
    await page.waitForTimeout(180)
    const shutter = dialog.getByRole('button', { name: `📸 Chụp mặt ${face}` })
    await expect(shutter).toBeEnabled()
    await shutter.click()
  }

  await expect(dialog.getByRole('heading', { name: 'Kiểm tra & xác nhận màu' })).toBeVisible()
  await dialog.getByRole('button', { name: '✨ Áp dụng & Giải' }).click()

  const alert = dialog.locator('.facelet-message[role="alert"]')
  await expect(alert).toBeVisible()
  await expect(alert).toContainText('cạnh bị lật')
  await expect(alert).toContainText('dấu ?')
  await expect(dialog).toBeVisible()
  expect(errors).toEqual([])
})
