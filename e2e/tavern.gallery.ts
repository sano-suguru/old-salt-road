import { test } from './turn'
import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import type { Capture } from '../tests/tavern'

test('酒場を市場裏と荷揚げ口から訪れる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { openTavern, carry } = await import('../tests/tavern.ts')
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 360
    const paint = createScene(
      c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const pics: { name: string; png: string }[] = []
    const show: Capture = (g, name, angle, k, low = false) => {
      const { x, y } = g.player
      paint(g, { x, y, k, angle, low, alpha: 0 })
      pics.push({ name, png: c.toDataURL().split(',')[1]! })
    }
    const saved = openTavern(start(valley518(), 518, '従士'), show)
    const back = carry(saved, true, show)
    const road = carry(saved, false)
    return { pics, tunnel: back.ticks, street: road.ticks, drier: back.wet < road.wet }
  })
  expect(result.tunnel).toBeLessThan(result.street)
  expect(result.drier).toBe(true)
  await Promise.all(
    result.pics.map((pic) =>
      writeFile(info.outputPath(pic.name + '.png'), Buffer.from(pic.png, 'base64')),
    ),
  )
})

test('市の酒場で階段を往復し、追いつかれる前に表戸を抜ける', async ({ page }, info) => {
  const click = (name: string | RegExp) => page.getByRole('button', { name }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ low: true, hints: false, toggle: true }),
    ),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 町への移動だけを省く。土間の死者も地下の死者も残す。
  await page.evaluate(() => Object.assign(window.road.player, { x: 1536, y: 1570.5 }))
  const frame = () => page.clock.fastForward(135)
  const inspect = () => page.keyboard.press('e')
  await frame()
  await expect(page.locator('#place')).toContainText('酒場')
  await page.screenshot({ path: info.outputPath('taproom.png') })
  await inspect()
  await page.screenshot({ path: info.outputPath('choices.png') })
  await click('通り抜ける')
  await frame()
  expect(await page.evaluate(() => window.road.player.floor)).toBe(-1)
  await inspect()
  await click('通り抜ける')
  await frame()
  expect(await page.evaluate(() => window.road.player.floor)).toBe(0)
  await expect(page.locator('#place')).toContainText('酒場')
  const run = async (times: number) => {
    await page.keyboard.down('ShiftLeft')
    await page.keyboard.down('d')
    await page.keyboard.down('w')
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < times; i++) await frame()
    await page.keyboard.up('w')
    await page.keyboard.up('d')
    await page.keyboard.up('ShiftLeft')
  }
  await run(2)
  await inspect()
  await page.screenshot({ path: info.outputPath('door.png') })
  await click(/開ける/)
  await run(9)
  await page.screenshot({ path: info.outputPath('escape.png') })
  const player = await page.evaluate(() => window.road.player)
  await expect(page.locator('#place')).not.toContainText('酒場')
  expect(player.y).toBeLessThan(1567)
  expect(player.hp).toBeGreaterThan(0)
})
