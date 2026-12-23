import { mkdir, writeFile } from 'node:fs/promises'
import { expect, chromium, type Page } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'
import { viewport } from '../src/view/pixels'

async function edges(page: Page) {
  const { width, height, cssWidth, cssHeight, ratio } = await page
    .locator('#world')
    .evaluate((canvas: HTMLCanvasElement) => {
      const box = canvas.getBoundingClientRect()
      return {
        width: canvas.width,
        height: canvas.height,
        cssWidth: box.width,
        cssHeight: box.height,
        ratio: devicePixelRatio,
      }
    })
  const v = viewport(width, height)!
  const sx = cssWidth / width,
    sy = cssHeight / height
  const left = Math.ceil(v.x * sx),
    top = Math.ceil(v.y * sy)
  const right = Math.ceil((v.x + v.w) * sx),
    bottom = Math.ceil((v.y + v.h) * sy)
  expect(Math.min(left, top, cssWidth - right, cssHeight - bottom)).toBeGreaterThan(3)
  const pr = projection(30, 24)
  async function strike(x: number, y: number, hit: boolean) {
    const start = await page.evaluate(() => {
      const p = window.road.player
      p.cooldown = 0
      p.windup = 0
      p.stamina = 100
      if (p.combat) delete p.combat.swing
      return { x: p.x, y: p.y }
    })
    await page.mouse.click(x, y)
    await page.clock.fastForward(36)
    const { angle, stamina } = await page.evaluate(() => ({
      angle: window.road.player.angle,
      stamina: window.road.player.stamina,
    }))
    if (!hit) {
      expect(stamina).toBe(100)
      return
    }
    expect(stamina).toBeLessThan(100)
    const center = pr.project(start.x, start.y, 0)
    // 指した先が土か敷石かで、地面の高さが0.075 m違う。
    const errors = [0, 0.075].map((z) => {
      const offset = pr.unproject(
        (x / sx - v.x) / v.scale - 320 + Math.round(center.x) - center.x,
        (y / sy - v.y) / v.scale - 180 + Math.round(center.y) - center.y,
        z,
      )
      return Math.abs(angle - Math.atan2(offset.y, offset.x))
    })
    expect(Math.min(...errors)).toBeLessThan(5e-5)
  }
  await strike(left - 2, top + 30, false)
  await strike(right + 1, top + 30, false)
  await strike(left + 30, top - 2, false)
  await strike(left + 30, bottom + 1, false)
  await strike(left + 1, top + 1, true)
  await strike(right - 2, top + 1, true)
  await strike(left + 1, bottom - 2, true)
  await strike(right - 2, bottom - 2, true)
  return { width, height, cssWidth, cssHeight, ratio }
}

test('Chromiumのページ倍率を変更して四隅と余白を実際にクリックする', async ({ baseURL }, info) => {
  // Chromiumのタブ倍率は1段で1.2倍。検査専用の空のプロファイルだけに指定する。
  const profile = info.outputPath('browser')
  await mkdir(profile + '/Default', { recursive: true })
  await writeFile(
    profile + '/Default/Preferences',
    JSON.stringify({
      partition: { default_zoom_level: { x: Math.log(1.25) / Math.log(1.2) } },
    }),
  )
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    viewport: null,
    ...(executablePath ? { executablePath } : {}),
    args: ['--window-size=1450,966', '--force-device-scale-factor=1'],
  })
  try {
    const page = context.pages()[0]!
    await page.clock.install()
    await page.goto(baseURL!)
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
    await click('世界を選ぶ')
    await click('新しい世界を作る')
    await page.getByLabel('シード').fill('518')
    await click('アルブルック村へ')
    await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(new Date(now + 60000))
    expect(await page.evaluate(() => devicePixelRatio)).toBeCloseTo(1.25, 3)
    const album = await page.evaluateHandle(async () => {
      const path = '/e2e/frames.ts'
      const frames: typeof import('./frames') = await import(path)
      const canvas = document.querySelector<HTMLCanvasElement>('#world')!
      const gl = canvas.getContext('webgl2')!
      const images = frames.album()
      const transfer = gl.blitFramebuffer.bind(gl)
      gl.blitFramebuffer = (...args) => {
        transfer(...args)
        if (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)) return
        gl.blitFramebuffer = transfer
        const inner = frames.readPixels(gl, 640, 360)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
        images.record('P02-125', gl, inner)
      }
      return images.pairs
    })
    await page.clock.fastForward(40)
    const pair = await album.evaluate((entries) => entries[0]!)
    await writeFile(info.outputPath('P02-125-in.png'), Buffer.from(pair.inner, 'base64'))
    await writeFile(info.outputPath('P02-125-out.png'), Buffer.from(pair.outer, 'base64'))
    console.log('P02', await edges(page))
  } finally {
    await context.close()
  }
})
