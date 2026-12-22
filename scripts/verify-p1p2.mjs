import { chromium } from 'playwright'
import { spawn } from 'node:child_process'

const PORT = 8555
const BASE = `http://127.0.0.1:${PORT}`
const preview = spawn(
  'npm',
  [
    'run',
    'preview',
    '--',
    '--port',
    String(PORT),
    '--strictPort',
    '--host',
    '127.0.0.1',
    '--bypass-lock',
  ],
  {
    stdio: 'ignore',
    detached: true,
  },
)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const stopPreview = () => {
  try {
    process.kill(-preview.pid, 'SIGTERM')
  } catch {
    preview.kill()
  }
}
process.on('exit', stopPreview)
const TECH = /Phase\s*\d|Three\.js|npm\s+start|cubeEngine|controller|cubie/i
const results = []
const check = (name, ok, extra = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` :: ${extra}` : ''}`)
  if (!ok) process.exitCode = 1
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const apiRequests = []
context.on('request', (request) => {
  try {
    const pathname = new URL(request.url()).pathname
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      apiRequests.push(`${request.method()} ${pathname}`)
    }
  } catch {
    /* URL không hợp lệ — bỏ qua */
  }
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })

const bodyText = () => page.evaluate(() => document.body.innerText)
const STATE_KEY = 'rubik-trainer-state'
const SOLVES_KEY = 'rubik-trainer-solves'

const readLocal = (key) =>
  page.evaluate((storageKey) => {
    const raw = window.localStorage.getItem(storageKey)
    return raw ? JSON.parse(raw) : null
  }, key)
const readState = async () => (await readLocal(STATE_KEY)) ?? {}
const readSolves = async () => (await readLocal(SOLVES_KEY)) ?? { items: [], total: 0 }
const readProgress = async (lessonId) =>
  (await readLocal(`rubik-trainer-progress_${lessonId}`)) ?? null

async function waitForPreview() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const res = await context.request.get(BASE + '/')
      if (res.ok()) return
    } catch { /* chưa xong */ }
    await sleep(200)
  }
  throw new Error('preview khong khoi dong tren ' + BASE)
}
await waitForPreview()

// Trạng thái localStorage sạch để kiểm tra lặp lại được.
await page.goto(BASE + '/')
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.evaluate(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
})
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.waitForTimeout(700)

// --- Bước 6: guide card ẩn qua reload ---
check('guide card hiện lần đầu', await page.getByRole('heading', { name: '3 điều bạn cần biết trước khi bắt đầu' }).isVisible())
await page.getByRole('button', { name: 'Tôi hiểu rồi' }).click()
await page.waitForTimeout(350)
const stateAfterDismiss = await readState()
check('localStorage state guide_dismissed=true', stateAfterDismiss.guide_dismissed === true)
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.waitForTimeout(700)
check('reload vẫn ẩn hướng dẫn', (await page.getByRole('heading', { name: '3 điều bạn cần biết trước khi bắt đầu' }).count()) === 0)

// --- Bước 6: không còn chuỗi kỹ thuật trên UI ---
const routeTexts = {}
routeTexts.home = await bodyText()
await page.getByRole('button', { name: 'Học', exact: true }).click()
await page.locator('.cube-viewport canvas').waitFor()
routeTexts.learn = await bodyText()
await page.getByRole('button', { name: 'Bấm giờ', exact: true }).click()
await page.locator('.scramble-row code').waitFor()
routeTexts.timer = await bodyText()
await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
await page.getByRole('heading', { name: 'Các lượt giải của bạn' }).waitFor()
routeTexts.history = await bodyText()
await page.getByRole('button', { name: 'Trang chủ', exact: true }).click()
await page.locator('.app-nav').getByRole('button', { name: 'Tự do', exact: true }).click()
await page.locator('.cube-viewport canvas').waitFor()
routeTexts.freeplay = await bodyText()
for (const [route, text] of Object.entries(routeTexts)) {
  check(`không có chuỗi kỹ thuật ở route ${route}`, !TECH.test(text), (text.match(TECH) ?? [''])[0])
}

// --- Bước 8: học bước + reload khôi phục stepIndex ---
await page.getByRole('button', { name: 'Học', exact: true }).click()
await page.locator('.lesson-grid .lesson-card').first().waitFor()
check('curriculum có 16 bài', (await page.locator('.lesson-grid .lesson-card').count()) === 16)
check('bài mặc định basic-1', (await page.locator('.lesson-card.active .lesson-card-title').innerText()).includes('Làm quen'))
const activeStepBefore = Number(((await page.locator('.lesson-step-tab.active').innerText()).match(/Phần\s+(\d+)/)?.[1]) ?? '1')
await page.locator('.lesson-step-tab').nth(activeStepBefore).click()
await page.waitForTimeout(500)
const expectedStep = activeStepBefore + 1
const progress = await readProgress('basic-1-notation')
check(`localStorage progress lưu stepIndex=${expectedStep - 1}`, progress?.stepIndex === expectedStep - 1, JSON.stringify(progress))
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.getByRole('button', { name: 'Học', exact: true }).click()
await page.locator('.lesson-step-tab.active').waitFor()
check(`reload khôi phục phần ${expectedStep}`, (await page.locator('.lesson-step-tab.active').innerText()).trim().startsWith(`Phần ${expectedStep}`))

// Play / Pause / Lùi bước
const summary = () => page.locator('.step-summary span').last().innerText()
const startSummary = await summary()
await page.getByRole('button', { name: 'Phát', exact: true }).click()
let playedSummary = startSummary
for (let attempt = 0; attempt < 20 && playedSummary === startSummary; attempt += 1) {
  await page.waitForTimeout(250)
  playedSummary = await summary()
}
check('Play tự tiến bước', playedSummary !== startSummary, `${startSummary} -> ${playedSummary}`)
await page.getByRole('button', { name: 'Tạm dừng', exact: true }).click()
const pausedSummary = await summary()
await page.waitForTimeout(900)
check('Pause dừng tiến bước', (await summary()) === pausedSummary, pausedSummary)
await page.getByRole('button', { name: /Lùi/ }).click()
await page.waitForTimeout(500)
check('Lùi bước giảm tiến độ', (await summary()) !== pausedSummary, `${pausedSummary} -> ${await summary()}`)

// Nhãn mặt + glossary
const labelToggle = page.getByRole('checkbox', { name: 'Hiện nhãn mặt U D L R F B' })
const beforeLabels = await labelToggle.isChecked()
await labelToggle.click()
await page.waitForTimeout(400)
check('toggle nhãn mặt đổi trạng thái', (await labelToggle.isChecked()) !== beforeLabels)
const stateLabels = await readState()
check('nhãn mặt lưu localStorage', stateLabels.show_face_labels === (await labelToggle.isChecked()))

await page.getByRole('button', { name: '📖 Từ điển thuật ngữ', exact: true }).click()
check('GlossaryPopover mở', await page.getByRole('dialog', { name: 'Từ điển thuật ngữ Rubik' }).isVisible())
await page.keyboard.press('Escape')
check('GlossaryPopover đóng bằng Esc', (await page.getByRole('dialog', { name: 'Từ điển thuật ngữ Rubik' }).count()) === 0)

// --- Resume (Plan 1-4 §6.3): basic-5 đã lưu stepIndex=2 (bước kiểm tra text) -> Bước 2 + 6 chips ---
// last_lesson_id phải trỏ basic-5: đó là điều kiện boot resume đọc bài cuối (như người dùng
// thật đã học bài này), còn việc lọc bước text-only là phần đang kiểm chứng.
await page.waitForTimeout(300)
await page.evaluate(() => {
  const lessonId = 'basic-5-yellow-cross'
  const stateKey = 'rubik-trainer-state'
  const state = JSON.parse(window.localStorage.getItem(stateKey) || '{}')
  state.last_lesson_id = lessonId
  window.localStorage.setItem(stateKey, JSON.stringify(state))

  const updatedAt = new Date().toISOString()
  window.localStorage.setItem(
    `rubik-trainer-progress_${lessonId}`,
    JSON.stringify({ profileId: 1, lessonId, stepIndex: 2, completed: true, updatedAt }),
  )
  const listKey = 'rubik-trainer-progressList'
  const list = JSON.parse(window.localStorage.getItem(listKey) || '{"items":[],"total":0}')
  const existing = list.items.find((item) => item.lessonId === lessonId)
  if (existing) {
    existing.stepIndex = 2
    existing.completed = true
    existing.updatedAt = updatedAt
  } else {
    list.items.push({ profileId: 1, lessonId, stepIndex: 2, completed: true, updatedAt })
  }
  list.total = list.items.length
  window.localStorage.setItem(listKey, JSON.stringify(list))
})
const resumedProgress = await readProgress('basic-5-yellow-cross')
check('localStorage giữ basic-5 stepIndex=2', resumedProgress?.stepIndex === 2, JSON.stringify(resumedProgress))
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.getByRole('button', { name: 'Học', exact: true }).click()
await page.locator('.lesson-step-tab.active').waitFor()
check('resume basic-5 saved=2 -> Phần 2', (await page.locator('.lesson-step-tab.active').innerText()).trim().startsWith('Phần 2'))
check('resume basic-5 hiện 6 algorithm chips', (await page.locator('.move-chip').count()) === 6)

// --- Bước 8: Bấm giờ luôn có scramble 20 bước, lưu scramble 20 token ---
await page.getByRole('button', { name: 'Bấm giờ', exact: true }).click()
const scrambleText = (await page.locator('.scramble-row code').innerText()).trim()
check('Bấm giờ tự sinh scramble 20 bước', scrambleText.split(/\s+/).length === 20, scrambleText)
await page.getByRole('button', { name: /Đồng hồ bấm giờ/ }).scrollIntoViewIfNeeded()
await page.getByRole('button', { name: /Đồng hồ bấm giờ/ }).focus()
await page.keyboard.down('Space')
await page.waitForTimeout(450)
await page.keyboard.up('Space')
await page.waitForTimeout(350)
await page.keyboard.down('Space')
await page.waitForTimeout(60)
await page.keyboard.up('Space')
await page.locator('.result-card').waitFor()
check('Timer khoá khi còn lượt chưa lưu', await page.getByRole('button', { name: /Đồng hồ bấm giờ/ }).isDisabled())
await page.keyboard.down('Space')
await page.waitForTimeout(450)
await page.keyboard.up('Space')
check('Timer không chạy khi còn lượt chưa lưu', (await page.locator('.timer-running').count()) === 0)

await page.getByRole('button', { name: 'Lưu', exact: true }).click()
await page.getByText('Đã lưu lượt giải.').waitFor()
const solves = await readSolves()
const latest = solves.items[0]
check('lượt bấm giờ lưu scramble 20 token', latest.scramble.trim().split(/\s+/).length === 20, latest.scramble)
check('lượt bấm giờ không lưu công thức', latest.algorithm === null, String(latest.algorithm))
check('stats cập nhật số lần sau khi lưu', (await page.locator('.stat-row').innerText()).includes('Số lần: 1'), await page.locator('.stat-row').innerText())

// --- Bước 7: sửa +2 và xóa trên lịch sử, reload giữ trạng thái ---
await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
await page.getByRole('heading', { name: 'Các lượt giải của bạn' }).waitFor()
await page.locator('.history-table tbody tr').first().waitFor()
await page.locator('.history-table tbody tr').first().getByRole('button', { name: '+2', exact: true }).click()
await page.waitForTimeout(500)
check('HistoryPage PATCH +2 cập nhật pill', (await page.locator('.history-table tbody tr').first().locator('.status-pill').innerText()).trim() === '+2 giây')
const afterPatch = await readSolves()
check(
  'localStorage nhận status plus2 + effectiveMs',
  afterPatch.items[0].status === 'plus2' && afterPatch.items[0].effectiveMs === afterPatch.items[0].timeMs + 2000,
  JSON.stringify(afterPatch.items[0]),
)
await page.reload()
await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
await page.getByRole('heading', { name: 'Các lượt giải của bạn' }).waitFor()
await page.locator('.history-table tbody tr').first().waitFor()
check('reload lịch sử vẫn +2', (await page.locator('.history-table tbody tr').first().locator('.status-pill').innerText()).trim() === '+2 giây')
await page.locator('.history-table tbody tr').first().getByRole('button', { name: 'Xóa', exact: true }).click()
await page.getByRole('button', { name: 'Xóa luôn', exact: true }).click()
await page.waitForTimeout(500)
const afterDelete = await readSolves()
check('HistoryPage DELETE xóa lượt', afterDelete.total === 0, JSON.stringify(afterDelete))

// --- Bước 10: lượt mới chặn khi còn lượt chưa lưu, rồi sinh scramble mới ---
const savedScramble = latest.scramble
await page.getByRole('button', { name: 'Bấm giờ', exact: true }).click()
const timerButton2 = page.getByRole('button', { name: /Đồng hồ bấm giờ/ })
await timerButton2.scrollIntoViewIfNeeded()
await timerButton2.focus()
await page.keyboard.down('Space')
await page.waitForTimeout(450)
await page.keyboard.up('Space')
await page.waitForTimeout(500)
const scrambleB = (await page.locator('.scramble-row code').innerText()).trim()
check('lượt mới có scramble khác', scrambleB !== savedScramble, `${savedScramble} -> ${scrambleB}`)
await page.keyboard.down('Space')
await page.waitForTimeout(50)
await page.keyboard.up('Space')
await page.locator('.result-card').waitFor()
await page.getByRole('button', { name: 'Lưu', exact: true }).click()
await page.getByText('Đã lưu lượt giải.').waitFor()
const twoRuns = await readSolves()
check('đã lưu lượt mới', twoRuns.total === 1 && twoRuns.items[0]?.scramble === scrambleB, JSON.stringify(twoRuns.items?.map((item) => item.scramble)))

// --- Bước 10: 2 tab đồng bộ qua BroadcastChannel ---
const pageB = await context.newPage()
await pageB.goto(BASE + '/')
await pageB.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
const soundA = page.getByRole('button', { name: /Âm thanh/ })
const soundB = pageB.getByRole('button', { name: /Âm thanh/ })
const initialA = await soundA.getAttribute('aria-pressed')
await soundA.click()
await page.waitForTimeout(500)
const afterBroadcast = await soundB.getAttribute('aria-pressed')
check('BroadcastChannel đồng bộ âm thanh 2 tab', afterBroadcast === (initialA === 'true' ? 'false' : 'true'), `${initialA} -> ${afterBroadcast}`)
await soundA.click()
await pageB.close()

// --- Bước 10: bấm liên tiếp cùng 1 khóa -> lần cuối thắng ---
const pressBefore = await soundA.getAttribute('aria-pressed')
await soundA.click()
await soundA.click()
await soundA.click()
await page.waitForTimeout(1200)
const soundState = await readState()
check('localStorage state last-write-wins', typeof soundState.sound_enabled === 'boolean', JSON.stringify(soundState.sound_enabled))
check('UI khớp localStorage sau khi bấm liên tiếp', String(soundState.sound_enabled) === (await soundA.getAttribute('aria-pressed')), `${pressBefore} -> ${soundState.sound_enabled}`)

// --- Client-side storage: namespaced, không sessionStorage, không gọi API ---
const storageAudit = await page.evaluate(() => ({
  localKeys: Array.from({ length: window.localStorage.length }, (_, index) =>
    window.localStorage.key(index) ?? '',
  ),
  sessionCount: window.sessionStorage.length,
}))
check('localStorage chỉ chứa key rubik-trainer-*', storageAudit.localKeys.every((key) => key.startsWith('rubik-trainer-')), JSON.stringify(storageAudit.localKeys))
check('sessionStorage không được dùng', storageAudit.sessionCount === 0, String(storageAudit.sessionCount))
check('không gọi /api/* (client-side)', apiRequests.length === 0, apiRequests.join(', '))

// --- Bước 6/10: localStorage lỗi ghi -> app không treo UI ---
const storageErrPage = await context.newPage()
await storageErrPage.addInitScript(() => {
  Storage.prototype.setItem = function setItem() {
    throw new DOMException('QuotaExceededError', 'QuotaExceededError')
  }
})
await storageErrPage.goto(BASE + '/')
await storageErrPage.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
const errSound = storageErrPage.getByRole('button', { name: /Âm thanh/ })
const errSoundBefore = await errSound.getAttribute('aria-pressed')
await errSound.click()
await storageErrPage.waitForTimeout(400)
check('localStorage lỗi ghi vẫn cập nhật UI', (await errSound.getAttribute('aria-pressed')) !== errSoundBefore)
check('localStorage lỗi ghi vẫn không treo UI', await storageErrPage.getByRole('button', { name: 'Học', exact: true }).isEnabled())
await storageErrPage.close()

// --- Home no-scroll (Plan 1-4 §6.3): khối thấy ngay khi tải `/`, chưa bấm gì ---
for (const [width, height] of [[360, 800], [375, 812], [1280, 800]]) {
  const homePage = await context.newPage()
  await homePage.setViewportSize({ width, height })
  await homePage.goto(BASE + '/')
  await homePage.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
  await homePage.locator('.cube-viewport canvas').waitFor()
  await homePage.waitForTimeout(700)
  const randomVisible = await homePage.getByRole('button', { name: /Ngẫu nhiên/ }).isVisible()
  const cubeHintCount = await homePage.locator('.cube-hint').count()
  const metrics = await homePage.evaluate(() => {
    const rect = document.querySelector('.cube-viewport')?.getBoundingClientRect()
    const shortButtons = [...document.querySelectorAll('button')]
      .filter((button) => {
        const box = button.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && box.height < 44
      })
      .map((button) => (button.textContent ?? '').trim().slice(0, 30))
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      viewportTop: rect?.top ?? -1,
      viewportBottom: rect?.bottom ?? -1,
      viewportHeight: rect?.height ?? 0,
      shortButtons,
    }
  })
  const minCubeHeight = width <= 640 ? 280 : 320
  check(`home ${width}x${height} khối đầy đủ trong màn trước click`, metrics.viewportTop >= 0 && metrics.viewportBottom <= metrics.innerHeight && metrics.viewportHeight >= minCubeHeight, JSON.stringify(metrics))
  check(`home ${width}x${height} không còn cube-hint trên trang chủ`, cubeHintCount === 0, `count=${cubeHintCount}`)
  check(`home ${width}x${height} không tràn ngang`, metrics.scrollWidth <= metrics.innerWidth, JSON.stringify(metrics))
  check(`home ${width}x${height} nút >=44px`, metrics.shortButtons.length === 0, JSON.stringify(metrics.shortButtons))
  check(`home ${width}x${height} nút Ngẫu nhiên hiện trước click`, randomVisible)
  await homePage.close()
}

// --- Bước 9: mobile 360×800 và 375×812 ---
const longSolveSaved = await page.evaluate(() => {
  const key = 'rubik-trainer-solves'
  const store = JSON.parse(window.localStorage.getItem(key) || '{"items":[],"total":0,"lastId":0}')
  const id = (store.lastId ?? 0) + 1
  const timeMs = 34567
  const solve = {
    id,
    timeMs,
    status: 'ok',
    scramble: "R U R' U' F2 D L2 B",
    algorithm: null,
    clientId: 'mobile-card-check',
    createdAt: new Date().toISOString(),
    effectiveMs: timeMs,
  }
  const items = [solve, ...(store.items ?? [])]
  window.localStorage.setItem(key, JSON.stringify({ items, total: items.length, lastId: id }))
  return items.length
})
check('tạo lượt cho kiểm tra card lịch sử', longSolveSaved >= 1, `total=${longSolveSaved}`)

for (const [width, height] of [[360, 800], [375, 812]]) {
  const mobile = await context.newPage()
  await mobile.setViewportSize({ width, height })
  await mobile.goto(BASE + '/')
  await mobile.locator('.app-nav').getByRole('button', { name: 'Bấm giờ', exact: true }).click()
  await mobile.locator('.cube-viewport canvas').waitFor()
  await mobile.waitForTimeout(500)
  const metrics = await mobile.evaluate(() => {
    const rect = document.querySelector('.cube-viewport')?.getBoundingClientRect()
    const nav = document.querySelector('.app-nav')
    const navRect = nav?.getBoundingClientRect()
    const shortButtons = [...document.querySelectorAll('button')]
      .filter((button) => {
        const box = button.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && box.height < 44
      })
      .map((button) => (button.textContent ?? '').trim().slice(0, 30))
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      viewportTop: rect?.top ?? -1,
      viewportHeight: rect?.height ?? 0,
      navBottom: navRect ? Math.round(navRect.bottom) : 0,
      innerHeight: window.innerHeight,
      shortButtons,
    }
  })
  check(`${width}x${height} không tràn ngang`, metrics.scrollWidth <= metrics.innerWidth, JSON.stringify(metrics))
  check(`${width}x${height} nút >=44px`, metrics.shortButtons.length === 0, JSON.stringify(metrics.shortButtons))
  check(`${width}x${height} khối 3D trong màn`, metrics.viewportTop >= 0 && metrics.viewportTop < metrics.innerHeight && metrics.viewportHeight >= 240, JSON.stringify(metrics))
  check(`${width}x${height} bottom nav sát đáy`, Math.abs(metrics.navBottom - metrics.innerHeight) <= 2, JSON.stringify(metrics))

  await mobile.locator('.app-nav').getByRole('button', { name: 'Học', exact: true }).click()
  await mobile.getByRole('button', { name: /📖 Từ điển thuật ngữ/ }).click()
  const glossaryBox = await mobile.getByRole('dialog', { name: 'Từ điển thuật ngữ Rubik' }).boundingBox()
  check(`${width}x${height} glossary không tràn`, !!glossaryBox && glossaryBox.x >= 0 && glossaryBox.y >= 0 && glossaryBox.x + glossaryBox.width <= width + 1 && glossaryBox.y + glossaryBox.height <= height + 1, JSON.stringify(glossaryBox))

  await mobile.locator('.app-nav').getByRole('button', { name: 'Lịch sử', exact: true }).click()
  await mobile.getByRole('heading', { name: 'Các lượt giải của bạn' }).waitFor()
  await mobile.locator('.history-table tbody tr').first().waitFor()
  const card = await mobile.evaluate(() => {
    const row = document.querySelector('.history-table tbody tr')
    const rect = row?.getBoundingClientRect()
    return {
      display: row ? getComputedStyle(row).display : 'none',
      width: rect?.width ?? 0,
      innerWidth: window.innerWidth,
      shortButtons: [...document.querySelectorAll('.history-table button')]
        .filter((b) => b.getBoundingClientRect().height < 44).length,
      scrollWidth: document.documentElement.scrollWidth,
    }
  })
  check(`${width}x${height} lịch sử dạng card`, card.display === 'block' && card.width <= card.innerWidth, JSON.stringify(card))
  check(`${width}x${height} nút lịch sử >=44px`, card.shortButtons === 0, JSON.stringify(card))
  check(`${width}x${height} lịch sử không tràn ngang`, card.scrollWidth <= card.innerWidth, JSON.stringify(card))
  await mobile.close()
}

check('không có console error/pageerror', errors.length === 0, errors.join(' | '))

console.log(results.join('\n'))
await browser.close()
stopPreview()
if (results.some((line) => line.startsWith('FAIL'))) process.exitCode = 1
