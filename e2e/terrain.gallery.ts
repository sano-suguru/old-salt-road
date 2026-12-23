import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('谷と岸の標高、斜面と切通し', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const views = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const g = start(valley518(), 518, '従士')
    const photos = []
    const angles = [30, 120, 210, 300]
    for (const [name, x, y, k, around] of [
      ['woods', 420, 888, 20, [30]],
      ['bark', 436, 468, 16, [30]],
      ['pass', 1094, 585, 20, [30]],
      ['gate', 1480, 504, 20, [300]],
      ['mine', 1852, 318, 16, [30, 210]],
      ['cut', 2186, 405, 20, [120]],
      ['ore', 2499, 516, 16, [30]],
      ['rust', 2376, 960, 20, [120]],
      ['hill', 571, 1510, 20, [120]],
      ['tower', 589, 1491, 16, angles],
      ['crest', 581, 1499, 24, [30, 120]],
      ['face', 2499, 510.5, 24, [30, 210]],
      ['slope', 580, 1510, 24, [30, 210]],
      ['high', 1372, 205, 20, [30]],
      ['south', 1135, 1812, 20, [30]],
      ['road', 966, 1400, 16, [30]],
      ['canal', 2113, 1606, 20, [210]],
    ] as const) {
      Object.assign(g.player, { x, y })
      for (const angle of around) {
        draw(g, { x, y, k, angle, low: false, alpha: 0, reveal: true })
        const pixels = readPixels(gl, 640, 360)
        photos.push({
          name: name + '-' + angle,
          colors: new Set(pixels).size,
          png: canvas.toDataURL().split(',')[1]!,
        })
      }
    }
    return photos
  })
  expect(views).toHaveLength(24)
  await Promise.all(
    views.map(({ name, colors, png }) => {
      expect(colors).toBeGreaterThan(100)
      return writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64'))
    }),
  )
})

test('石橋を渡ってきた弓兵が坂を上がり、段丘へ矢を放つ', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  const place = await page.evaluate(() => {
    Object.assign(window.road.player, { x: 579, y: 1510.5 })
    return window.road.player.x
  })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(134)
  }
  await frames(2)
  await page.keyboard.down('d')
  await frames(5)
  await page.keyboard.up('d')
  const after = await page.evaluate(() => window.road.player.x)
  expect(after).toBeGreaterThan(place + 1)
  await page.mouse.move(758, 385)
  await page.mouse.down({ button: 'right' })
  await frames(5)
  await page.screenshot({ path: info.outputPath('uphill.png') })
  await page.mouse.down()
  await page.mouse.up()
  await page.clock.fastForward(35)
  const shot = await page.evaluate(() => window.road.shots[0])
  expect(shot?.dz).toBeGreaterThan(0.02)
  await frames(8)
  expect(await page.evaluate(() => window.road.shots)).toEqual([])
})
