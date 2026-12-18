// Real-time full round. Run against "npm run preview" after building.
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const url = process.argv[2] || 'http://127.0.0.1:4173/'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const dir = '../assets/christmas-game/'
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'hidden' })
  await page.waitForTimeout(1800)
  const shot = async (s) => page.screenshot({ path: dir + 'screenshots/round-' + s + '.png' })
  await shot('title')
  await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const data = (window.flightData = {
      gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      start: null,
      frames: [],
      events: [],
    })
    const round = (t) => {
      const s = document.body.dataset.state
      if (s === 'play') {
        data.start ??= t
        data.frames.push(t)
        if (data.frames.length % 120 === 1)
          data.events.push({
            ms: Math.round(t - data.start),
            score: document.querySelector('#score').textContent,
            count: document.querySelector('#count').textContent,
            clock: document.querySelector('#clock').textContent,
            width: gl.drawingBufferWidth,
          })
      }
      if (s === 'finish') {
        data.end = t
        return
      }
      requestAnimationFrame(round)
    }
    requestAnimationFrame(round)
  })
  await page.click('#start')
  await page.keyboard.down('Space')
  const wait = (ms) => page.waitForTimeout(ms)
  await wait(3600)
  await shot('magic')
  await page.keyboard.down('ArrowLeft')
  await wait(1150)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.down('Shift')
  await wait(2100)
  await page.keyboard.up('Shift')
  await page.keyboard.down('ArrowDown')
  await wait(680)
  await page.keyboard.up('ArrowDown')
  await wait(1600)
  await shot('village')
  await page.keyboard.down('ArrowUp')
  await wait(900)
  await page.keyboard.up('ArrowUp')
  console.log('Input OK', await page.evaluate(() => window.flightData.events.slice(-2)))
  for (let i = 0; i < 45; i++) {
    const status = await page.evaluate(() => [document.body.dataset.state,document.querySelector('#clock').textContent])
    console.log(status.join(' '))
    if(status[0] === 'finish') break
    assert.equal(status[0], 'play')
    await wait(4800)
  }
  await page.waitForSelector('body[data-state=finish]', {state: 'attached', timeout: 5000})
  await page.keyboard.up('Space')
  await page.waitForFunction(() => performance.now()-window.flightData.end>5550)
  await shot('fireworks')
  await page.waitForSelector('#result', { state: 'visible' })
  await wait(600)
  await shot('result')
  const result = await page.evaluate(() => {
    const { frames, events, start, end, gpu } = window.flightData
    const periods = frames
      .slice(1)
      .map((v, i) => v - frames[i])
      .sort((a, b) => a - b)
    const round = (n) => Math.round(n * 100) / 100
    return {
      gpu,
      viewport: [innerWidth, innerHeight],
      duration: round((end - start) / 1000),
      frames: frames.length,
      averageFPS: round((1000 * frames.length) / (end - start)),
      p95FrameMs: round(periods[Math.floor(0.95 * periods.length)]),
      result: document.querySelector('#result').innerText,
      events,
    }
  })
  result.chrome = browser.version()
  await page.click('#again')
  await wait(400)
  assert.equal(await page.innerText('#score'), '0')
  await page.keyboard.press('Escape')
  await page.click('#paused .home')
  await page.waitForSelector('#cover')
  console.log(JSON.stringify({ ...result, events: result.events.slice(-2) }), errors)
  await writeFile(dir + 'metrics/round.json', JSON.stringify({ ...result, errors }, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.ok(result.duration > 179 && result.duration < 190)
  assert.ok(result.events.some((e) => Number(e.count) > 2))
} finally {
  await browser.close()
}
