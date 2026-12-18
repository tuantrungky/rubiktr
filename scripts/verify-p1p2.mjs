import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { rm } from 'node:fs/promises'

const PORT = 8555
const BASE = `https://127.0.0.1:${PORT}`
const DB_PATH = '/tmp/rubik-verify-p1p2.db'
const server = spawn('npm', ['start'], {
  env: { ...process.env, PORT: String(PORT), DB_PATH },
  stdio: 'ignore',
  detached: true,
})
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const stopServer = () => {
  try {
    process.kill(-server.pid, 'SIGTERM')
  } catch {
    server.kill()
  }
}
await rm(DB_PATH, { force: true })
process.on('exit', stopServer)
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
const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`) })

const apiJson = async (path) => JSON.parse(await (await context.request.get(BASE + path)).text())
const bodyText = () => page.evaluate(() => document.body.innerText)

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const res = await context.request.get(BASE + '/api/health')
      if (res.ok()) return
    } catch { /* chưa xong */ }
    await sleep(200)
  }
  throw new Error('server khong khoi dong tren ' + BASE)
}
await waitForServer()

// Đưa server về trạng thái đầu để kiểm tra lặp lại được.
await context.request.put(BASE + '/api/state', { data: { key: 'guide_dismissed', value: false } })
const existingSolves = JSON.parse(await (await context.request.get(BASE + '/api/solves?limit=100')).text())
for (const solve of existingSolves.items ?? []) {
  await context.request.delete(BASE + '/api/solves/' + solve.id)
}

await page.goto(BASE + '/')
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.waitForTimeout(700)

// --- Bước 6: guide card ẩn qua reload ---
check('guide card hiện lần đầu', await page.getByRole('heading', { name: '3 điều bé cần biết trước khi bắt đầu' }).isVisible())
await page.getByRole('button', { name: 'Tôi hiểu rồi' }).click()
await page.waitForTimeout(350)
const stateAfterDismiss = await apiJson('/api/state')
check('PUT /api/state guide_dismissed=true', stateAfterDismiss.values.guide_dismissed === true)
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.waitForTimeout(700)
check('reload vẫn ẩn hướng dẫn', (await page.getByRole('heading', { name: '3 điều bé cần biết trước khi bắt đầu' }).count()) === 0)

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
await page.locator('.hero-actions').getByRole('button', { name: 'Tự do', exact: true }).click()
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
const activeStepBefore = Number(((await page.locator('.lesson-step-tab.active').innerText()).match(/Bước\s+(\d+)/)?.[1]) ?? '1')
await page.getByRole('button', { name: 'Bước tiếp', exact: true }).click()
await page.waitForTimeout(500)
const expectedStep = activeStepBefore + 1
const progress = await apiJson('/api/progress?lessonId=basic-1-notation')
check(`PUT /api/progress lưu stepIndex=${expectedStep - 1}`, progress.stepIndex === expectedStep - 1, JSON.stringify(progress))
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.getByRole('button', { name: 'Học', exact: true }).click()
await page.locator('.lesson-step-tab.active').waitFor()
check(`reload khôi phục bước ${expectedStep}`, (await page.locator('.lesson-step-tab.active').innerText()).trim().startsWith(`Bước ${expectedStep}`))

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
await page.getByRole('button', { name: 'Lùi bước', exact: true }).click()
await page.waitForTimeout(300)
check('Lùi bước giảm tiến độ', (await summary()) !== pausedSummary, `${pausedSummary} -> ${await summary()}`)

// Nhãn mặt + glossary
const labelToggle = page.getByRole('checkbox', { name: 'Hiện nhãn mặt U D L R F B' })
const beforeLabels = await labelToggle.isChecked()
await labelToggle.click()
await page.waitForTimeout(400)
check('toggle nhãn mặt đổi trạng thái', (await labelToggle.isChecked()) !== beforeLabels)
const stateLabels = await apiJson('/api/state')
check('nhãn mặt lưu server', stateLabels.values.show_face_labels === (await labelToggle.isChecked()))

await page.getByRole('button', { name: '📖 Từ điển thuật ngữ', exact: true }).click()
check('GlossaryPopover mở', await page.getByRole('dialog', { name: 'Từ điển thuật ngữ Rubik' }).isVisible())
await page.keyboard.press('Escape')
check('GlossaryPopover đóng bằng Esc', (await page.getByRole('dialog', { name: 'Từ điển thuật ngữ Rubik' }).count()) === 0)

// --- Resume (Plan 1-4 §6.3): basic-5 đã lưu stepIndex=2 (bước kiểm tra text) -> Bước 2 + 6 chips ---
// last_lesson_id phải trỏ basic-5: đó là điều kiện boot resume đọc bài cuối (như người dùng
// thật đã học bài này), còn việc lọc bước text-only là phần đang kiểm chứng.
await page.waitForTimeout(300)
const resumedProgressPut = await context.request.put(BASE + '/api/progress', {
  data: { lessonId: 'basic-5-yellow-cross', stepIndex: 2, completed: true },
})
check('PUT /api/progress basic-5 stepIndex=2', resumedProgressPut.ok())
await context.request.put(BASE + '/api/state', {
  data: { key: 'last_lesson_id', value: 'basic-5-yellow-cross' },
})
const resumedProgress = await apiJson('/api/progress?lessonId=basic-5-yellow-cross')
check('server giữ basic-5 stepIndex=2', resumedProgress.stepIndex === 2, JSON.stringify(resumedProgress))
await page.reload()
await page.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await page.getByRole('button', { name: 'Học', exact: true }).click()
await page.locator('.lesson-step-tab.active').waitFor()
check('resume basic-5 saved=2 -> Bước 2', (await page.locator('.lesson-step-tab.active').innerText()).trim().startsWith('Bước 2'))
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
const solves = await apiJson('/api/solves?limit=5')
const latest = solves.items[0]
check('lượt bấm giờ lưu scramble 20 token', latest.scramble.trim().split(/\s+/).length === 20, latest.scramble)
check('lượt bấm giờ không lưu công thức', latest.algorithm === null, String(latest.algorithm))

// --- Bước 7: sửa +2 và xóa trên lịch sử, reload giữ trạng thái ---
await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
await page.getByRole('heading', { name: 'Các lượt giải của bạn' }).waitFor()
await page.locator('.history-table tbody tr').first().waitFor()
await page.locator('.history-table tbody tr').first().getByRole('button', { name: '+2', exact: true }).click()
await page.waitForTimeout(500)
check('HistoryPage PATCH +2 cập nhật pill', (await page.locator('.history-table tbody tr').first().locator('.status-pill').innerText()).trim() === '+2 giây')
const afterPatch = await apiJson('/api/solves?limit=1')
check('server nhận status plus2', afterPatch.items[0].status === 'plus2' && afterPatch.items[0].effectiveMs === afterPatch.items[0].timeMs + 2000)
await page.reload()
await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
await page.getByRole('heading', { name: 'Các lượt giải của bạn' }).waitFor()
await page.locator('.history-table tbody tr').first().waitFor()
check('reload lịch sử vẫn +2', (await page.locator('.history-table tbody tr').first().locator('.status-pill').innerText()).trim() === '+2 giây')
await page.locator('.history-table tbody tr').first().getByRole('button', { name: 'Xóa', exact: true }).click()
await page.getByRole('button', { name: 'Xóa luôn', exact: true }).click()
await page.waitForTimeout(500)
const afterDelete = await apiJson('/api/solves?limit=1')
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
const twoRuns = await apiJson('/api/solves?limit=5')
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
const soundState = await apiJson('/api/state')
check('queue PUT /api/state last-write-wins', typeof soundState.values.sound_enabled === 'boolean', JSON.stringify(soundState.values.sound_enabled))
check('UI khớp server sau khi bấm liên tiếp', String(soundState.values.sound_enabled) === (await soundA.getAttribute('aria-pressed')), `${pressBefore} -> ${soundState.values.sound_enabled}`)

// --- Bước 6/10: mock 500 -> banner tiếng Việt, không treo UI ---
const errPage = await context.newPage()
await errPage.goto(BASE + '/')
await errPage.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await errPage.route('**/api/state', async (route) => {
  if (route.request().method() === 'PUT') {
    await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'boom', code: 'SERVER_ERROR' }) })
    return
  }
  await route.fallback()
})
await errPage.getByRole('button', { name: /Âm thanh/ }).click()
await errPage.waitForTimeout(600)
check('PUT 500 hiện banner lỗi tiếng Việt', await errPage.getByText(/Không kết nối được máy chủ lưu điểm/).isVisible())
check('UI vẫn phản hồi sau lỗi 500', await errPage.getByRole('button', { name: 'Học', exact: true }).isEnabled())
await errPage.unroute('**/api/state')

// --- Bước 6: PUT timeout 8s -> báo lỗi, không treo ---
const timeoutPage = await context.newPage()
await timeoutPage.goto(BASE + '/')
await timeoutPage.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
await timeoutPage.route('**/api/state', async (route) => {
  if (route.request().method() === 'PUT') {
    await new Promise((resolve) => setTimeout(resolve, 8600))
    await route.abort('timedout').catch(() => {})
    return
  }
  await route.fallback()
})
const timeoutStart = Date.now()
await timeoutPage.getByRole('button', { name: /Âm thanh/ }).click()
await timeoutPage.getByText(/Không kết nối được máy chủ lưu điểm/).waitFor({ timeout: 15000 })
const timeoutElapsed = Date.now() - timeoutStart
check('PUT timeout báo lỗi trong ~8s', timeoutElapsed >= 7000 && timeoutElapsed < 12000, `${timeoutElapsed}ms`)
check('UI không treo sau timeout', await timeoutPage.getByRole('button', { name: 'Học', exact: true }).isEnabled())
await timeoutPage.close()

// --- Home no-scroll (Plan 1-4 §6.3): khối thấy ngay khi tải `/`, chưa bấm gì ---
for (const [width, height] of [[360, 800], [375, 812], [1280, 800]]) {
  const homePage = await context.newPage()
  await homePage.setViewportSize({ width, height })
  await homePage.goto(BASE + '/')
  await homePage.getByRole('heading', { name: 'Rubik Trainer', level: 1 }).waitFor()
  await homePage.locator('.cube-viewport canvas').waitFor()
  await homePage.waitForTimeout(700)
  const randomVisible = await homePage.getByRole('button', { name: /Ngẫu nhiên/ }).isVisible()
  const cubeHintVisible = await homePage.locator('.cube-hint').isVisible()
  const metrics = await homePage.evaluate(() => {
    const rect = document.querySelector('.cube-viewport')?.getBoundingClientRect()
    const hintRect = document.querySelector('.cube-hint')?.getBoundingClientRect()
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
      hintTop: hintRect?.top ?? -1,
      shortButtons,
    }
  })
  const minCubeHeight = width <= 640 ? 280 : 320
  check(`home ${width}x${height} khối đầy đủ trong màn trước click`, metrics.viewportTop >= 0 && metrics.viewportBottom <= metrics.innerHeight && metrics.viewportHeight >= minCubeHeight, JSON.stringify(metrics))
  check(`home ${width}x${height} gợi ý cube-hint đầu trong màn trước click`, metrics.hintTop >= 0 && metrics.hintTop < metrics.innerHeight, JSON.stringify(metrics))
  check(`home ${width}x${height} không tràn ngang`, metrics.scrollWidth <= metrics.innerWidth, JSON.stringify(metrics))
  check(`home ${width}x${height} nút >=44px`, metrics.shortButtons.length === 0, JSON.stringify(metrics.shortButtons))
  check(`home ${width}x${height} nút Ngẫu nhiên + gợi ý hiện trước click`, randomVisible && cubeHintVisible)
  await homePage.close()
}

// --- Bước 9: mobile 360×800 và 375×812 ---
const longSolve = await context.request.post(BASE + '/api/solves', {
  data: { timeMs: 34567, status: 'ok', scramble: "R U R' U' F2 D L2 B", clientId: 'mobile-card-check' },
})
check('tạo lượt cho kiểm tra card lịch sử', longSolve.status() === 200)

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
stopServer()
await rm(DB_PATH, { force: true })
if (results.some((line) => line.startsWith('FAIL'))) process.exitCode = 1
