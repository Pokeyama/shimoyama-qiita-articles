import { chromium } from 'playwright-core'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const [tag = 'test', url = 'http://127.0.0.1:5173/'] = process.argv.slice(2)
const dest = '../assets/christmas-game/screenshots/'
await mkdir(dest, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const errors = []
  for (const phone of [false, true]) {
    const variant = phone ? 'mobile' : 'desktop'
    const page = await browser.newPage({
      viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: phone,
      hasTouch: phone,
      deviceScaleFactor: 1,
    })
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text().slice(0, 600))
        errors.push(m.text())
      }
    })
    page.setDefaultTimeout(15000)
    await page.goto(url)
    await page.waitForSelector('#loading', { state: 'hidden' })
    const shot = async (name) => {
      await page.screenshot({ path: dest + tag + '-' + variant + '-' + name + '.png', timeout: 20000 })
      console.log(name, variant)
    }
    await page.waitForTimeout(1300)
    await shot('cover')
    await page.click('#help')
    await page.click('#close')
    await page.click('#music')
    assert.equal(await page.locator('#music').getAttribute('aria-pressed'), 'false')
    await page.click('#music')
    await page.click('#start')
    await page.waitForTimeout(700)
    await shot('flight')
    if (!phone) await page.keyboard.down('Space')
    else {
      const rect = await page.locator('#fire').boundingBox()
      await page.mouse.move(rect.x + 30, rect.y + 30)
      await page.mouse.down()
    }
    await page.waitForTimeout(2600)
    await page.mouse.up()
    await page.keyboard.up('Space')
    console.log(
      await page.evaluate(() => [
        document.querySelector('#count').textContent,
        document.querySelector('#score').textContent,
        document.querySelector('#clock').textContent,
      ]),
    )
    assert.ok(Number(await page.innerText('#count')) >= 1)
    await page.click('#pause')
    const stamp = await page.innerText('#clock')
    await page.waitForTimeout(1200)
    assert.equal(await page.innerText('#clock'), stamp)
    await page.click('#resume')
    if (phone) {
      const stick = await page.locator('#stick').boundingBox()
      await page.touchscreen.tap(stick.x + 10, stick.y + 20)
      await page.touchscreen.tap(
        (await page.locator('#boost').boundingBox()).x + 21,
        (await page.locator('#boost').boundingBox()).y + 21,
      )
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForTimeout(550)
      await shot('landscape')
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
