import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { DEFAULT_LEARN_UI_PREFS } from '../../shared/types'

async function assertZeroAxeViolations(page: Page, contextLabel: string) {
  await page.waitForTimeout(150)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations, `Axe violations on ${contextLabel}`).toEqual([])
}

async function openLearnLessonStep(page: Page, lessonOrderIndex: number, stepIndex: number) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Rubik Trainer', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Học', exact: true }).click()
  await expect(page.locator('.cube-viewport canvas')).toBeVisible()
  const panelToggle = page.locator('.learn-panel-toggle')
  if ((await panelToggle.isVisible()) && (await panelToggle.getAttribute('aria-expanded')) === 'false') {
    await panelToggle.click()
  }
  await page.locator('.lesson-card').nth(lessonOrderIndex).click()
  await page.locator('.lesson-step-tab').nth(stepIndex).click()
}

function faceTile(page: Page, token: string) {
  const face = token.charAt(0)
  const isPrime = token.endsWith("'")
  const names: Record<string, string> = {
    U: 'Trên',
    D: 'Dưới',
    L: 'Trái',
    R: 'Phải',
    F: 'Trước',
    B: 'Sau',
  }
  const dir = isPrime ? 'ngược chiều kim đồng hồ' : 'theo chiều kim đồng hồ'
  return page.getByRole('button', { name: `Xoay mặt ${token} ${names[face]} ${dir}` })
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

test('Learn 1-tap wrong move recovery: undo restores state & moveIndex, fix advances, 2nd wrong move falls back to freeCube', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnLessonStep(page, 0, 1) // basic-1-notation, Phần 2: R R' U U' ...

  const viewport = page.locator('.cube-viewport').first()
  const summary = page.locator('.step-summary span').last()
  await expect(summary).toHaveText('0 / 13 nước')
  const stateBeforeWrong = await viewport.getAttribute('data-cube-state')
  expect(stateBeforeWrong).toHaveLength(54)

  // Nước cần xoay là R; bấm U sai -> khối giữ nguyên nước U, không mất moveIndex, hiện 2 nút >=44px
  await faceTile(page, 'U').click()
  await expect(page.locator('.learn-wrong-move-banner')).toBeVisible()
  await expect(page.locator('.learn-wrong-move-banner')).toContainText('Bạn vừa xoay U, bước này cần R')
  await expect(summary).toHaveText('0 / 13 nước')
  await expect
    .poll(() => viewport.getAttribute('data-cube-state'), { timeout: 5_000 })
    .not.toBe(stateBeforeWrong)
  await expect(faceTile(page, 'U')).toBeEnabled({ timeout: 5_000 })

  const undoBtn = page.getByRole('button', { name: /Quay lại 1 nước/ })
  const fixBtn = page.getByRole('button', { name: /Làm giúp bước này/ })
  await expect(undoBtn).toBeVisible()
  await expect(fixBtn).toBeVisible()
  const [undoBox, fixBox] = await Promise.all([undoBtn.boundingBox(), fixBtn.boundingBox()])
  expect(undoBox!.height).toBeGreaterThanOrEqual(44)
  expect(fixBox!.height).toBeGreaterThanOrEqual(44)

  await assertZeroAxeViolations(page, 'learn-wrong-move-banner')

  // Bấm "Quay lại 1 nước" -> tự xoay U', trở về đúng state và moveIndex trước khi sai
  await undoBtn.click()
  await expect.poll(() => viewport.getAttribute('data-cube-state'), { timeout: 5_000 }).toBe(
    stateBeforeWrong,
  )
  await expect(page.locator('.learn-wrong-move-banner')).toBeHidden()
  await expect(summary).toHaveText('0 / 13 nước')

  // Sai lần nữa (bấm U), rồi bấm "Làm giúp bước này" -> hoàn tác U rồi xoay R, tiến lên 1/13
  await faceTile(page, 'U').click()
  await expect(page.locator('.learn-wrong-move-banner')).toBeVisible()
  await fixBtn.click()
  await expect(page.locator('.learn-wrong-move-banner')).toBeHidden({ timeout: 5_000 })
  await expect(summary).toHaveText('1 / 13 nước', { timeout: 5_000 })

  // Nước tiếp theo là R'; bấm F (sai 1), chờ xoay xong rồi bấm F lần 2 -> chuyển sang freeCube
  await faceTile(page, 'F').click()
  await expect(page.locator('.learn-wrong-move-banner')).toContainText("Bạn vừa xoay F, bước này cần R'")
  await expect(faceTile(page, 'F')).toBeEnabled({ timeout: 5_000 })
  await faceTile(page, 'F').click()
  await expect(page.locator('.learn-wrong-move-banner')).toBeHidden()
  await expect(page.getByText(/Khối đã khác bài học — bấm Làm lại từ đầu/)).toBeVisible()

  expect(errors).toEqual([])
})

test('Learn 3-level hints show Vietnamese instructions and X-ray toggle works without errors', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })

  await page.setViewportSize({ width: 1280, height: 900 })
  await openLearnLessonStep(page, 1, 1) // basic-2-white-cross, Phần 2: F' U L' U'

  const xrayBtn = page.getByRole('button', { name: /X-ray/ })
  const hintBtn = page.getByRole('button', { name: /^Gợi ý/ })
  await expect(xrayBtn).toBeVisible()
  await expect(xrayBtn).toHaveAttribute('aria-pressed', 'false')
  await expect(hintBtn).toBeVisible()

  const [xrayBox, hintBox] = await Promise.all([xrayBtn.boundingBox(), hintBtn.boundingBox()])
  expect(xrayBox!.height).toBeGreaterThanOrEqual(44)
  expect(hintBox!.height).toBeGreaterThanOrEqual(44)

  // Bật/tắt X-ray thủ công
  await xrayBtn.click()
  await expect(xrayBtn).toHaveAttribute('aria-pressed', 'true')
  await xrayBtn.click()
  await expect(xrayBtn).toHaveAttribute('aria-pressed', 'false')

  // Bấm Gợi ý qua 3 bậc
  await hintBtn.click()
  const hintCard = page.locator('.learn-hint-card')
  await expect(hintCard).toBeVisible()
  await expect(hintCard).toContainText('Gợi ý (Bậc 1/3)')
  await expect(hintCard).toContainText('Bậc 1:')

  await hintBtn.click()
  await expect(hintCard).toContainText('Gợi ý (Bậc 2/3)')
  await expect(hintCard).toContainText("Mặt Trước (F'): xoay ngược chiều kim đồng hồ khi nhìn từ phía trước")
  await expect(hintCard).toContainText('X-ray')

  await hintBtn.click()
  await expect(hintCard).toContainText('Gợi ý (Bậc 3/3)')
  const helpStepBtn = hintCard.getByRole('button', { name: /Làm giúp bước này/ })
  const finishBtn = hintCard.getByRole('button', { name: /Làm nốt/ })
  await expect(helpStepBtn).toBeVisible()
  await expect(finishBtn).toBeVisible()
  const [helpBox, finishBox] = await Promise.all([
    helpStepBtn.boundingBox(),
    finishBtn.boundingBox(),
  ])
  expect(helpBox!.height).toBeGreaterThanOrEqual(44)
  expect(finishBox!.height).toBeGreaterThanOrEqual(44)

  await assertZeroAxeViolations(page, 'learn-hints-level-3')

  // Bấm "Làm nốt" hoàn thành toàn bộ công thức và hiện lời khen
  await finishBtn.click()
  await expect(page.locator('.learn-complete-banner')).toContainText(
    '🌟 Giỏi lắm! Bạn đã xoay đúng công thức!',
    { timeout: 10_000 },
  )

  expect(errors).toEqual([])
})

test('Learn completion praise on manual last move and mobile 360x800 layout check', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await openLearnLessonStep(page, 0, 2) // basic-1-notation, Phần 3: R R'

  await faceTile(page, 'R').click()
  await expect(page.locator('.learn-complete-banner')).toHaveCount(0)
  await faceTile(page, "R'").click()
  await expect(page.locator('.learn-complete-banner')).toContainText(
    '🌟 Giỏi lắm! Bạn đã xoay đúng công thức!',
    { timeout: 5_000 },
  )

  // Mở gợi ý trên mobile 360x800 để kiểm tra không tràn ngang và nút >=44px
  await page.getByRole('button', { name: /^Gợi ý/ }).click()
  await expect(page.locator('.learn-hint-card')).toBeVisible()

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
})
