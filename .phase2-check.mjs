import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:4173'
const errors = []
const consoleMessages = []

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()

page.on('console', (msg) => {
  const text = `${msg.type()}: ${msg.text()}`
  consoleMessages.push(text)
  if (msg.type() === 'error') errors.push(text)
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.screenshot({ path: '/tmp/opencode/phase2-home.png', fullPage: true })

await page.getByRole('button', { name: 'Luyện tập', exact: true }).click()
await page.waitForSelector('.cube-viewport canvas')
await sleep(700)

const canvasInfo = await page.evaluate(() => {
  const canvas = document.querySelector('.cube-viewport canvas')
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
  return {
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    drawingBuffer: [canvas.width, canvas.height],
    hasWebGL: Boolean(gl),
  }
})
console.log('CANVAS', JSON.stringify(canvasInfo))

await page.screenshot({ path: '/tmp/opencode/phase2-practice.png', fullPage: true })

const before = await page.locator('.cube-viewport').getAttribute('data-cube-state')
await page.getByRole('button', { name: 'Bước tiếp', exact: true }).click()
await sleep(700)
const after = await page.locator('.cube-viewport').getAttribute('data-cube-state')
console.log('STEP_STATE_CHANGED', before !== after)
console.log('BEFORE', before)
console.log('AFTER ', after)

await page.getByRole('button', { name: 'Chơi tự do', exact: true }).click()
await page.waitForSelector('.cube-viewport canvas')
await sleep(400)

// Tốc độ 2x cho scramble nhanh hơn.
await page.getByRole('button', { name: '2x', exact: true }).click()

for (const move of ['R', "U'", 'F']) {
  await page.getByRole('button', { name: move, exact: true }).click()
  await sleep(450)
}

const freeplayState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
const sync = await page.locator('.sync-badge').getAttribute('data-sync')
console.log('FREEPLAY_STATE', freeplayState)
console.log('SYNC', sync)

await page.getByRole('button', { name: 'Tráo khối', exact: true }).click()
await page.waitForFunction(() => {
  const buttons = [...document.querySelectorAll('.control-bar button')]
  const scramble = buttons.find((button) => button.textContent?.trim() === 'Tráo khối')
  return scramble && !scramble.disabled
}, { timeout: 20000 })
const scrambleText = await page.locator('.scramble-row code').textContent()
const scrambleCount = scrambleText ? scrambleText.trim().split(/\s+/).length : 0
const scrambleState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
const scrambleSync = await page.locator('.sync-badge').getAttribute('data-sync')
console.log('SCRAMBLE', scrambleText)
console.log('SCRAMBLE_TOKENS', scrambleCount)
console.log('SCRAMBLE_STATE', scrambleState)
console.log('SCRAMBLE_SYNC', scrambleSync)

await page.screenshot({ path: '/tmp/opencode/phase2-freeplay-scrambled.png', fullPage: true })

await page.getByRole('button', { name: 'Đặt lại', exact: true }).click()
await sleep(300)
const resetState = await page.locator('.cube-viewport').getAttribute('data-cube-state')
const resetSync = await page.locator('.sync-badge').getAttribute('data-sync')
console.log('RESET_STATE', resetState)
console.log('RESET_SYNC', resetSync)

const mismatch = await page.locator('.sync-badge').textContent()
console.log('SYNC_TEXT', mismatch?.trim())

console.log('CONSOLE_ERRORS', JSON.stringify(errors))
const interesting = consoleMessages.filter(
  (message) => message.startsWith('warning') || message.startsWith('error'),
)
console.log('CONSOLE_WARNINGS_ERRORS', JSON.stringify(interesting))

await browser.close()
