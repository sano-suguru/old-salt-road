import { test } from './turn'
import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'

test('リート沼で西から堤と二つの舟小屋をたどる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { blocked } = await import('../src/world/space.ts')
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 360
    const paint = createScene(
      c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const g = start(valley518(), 518, '工兵')
    const pics: { name: string; png: string }[] = []
    for (const [name, x, y, k, angle, low] of [
      ['approach', 2480, 1570, 16, 300, false],
      ['timber', 2498, 1587, 16, 210, false],
      ['gate', 2499, 1604, 16, 30, false],
      ['west', 2512, 1602, 24, 30, false],
      ['ferry', 2526, 1589, 16, 210, false],
      ['levee', 2527, 1607, 20, 30, true],
      ['east', 2554, 1601, 24, 30, false],
      ['repair', 2554, 1599.3, 24, 30, false],
      ['return', 2554, 1599.3, 24, 210, false],
      ['quay', 2540, 1611, 16, 30, false],
      ['baskets', 2554, 1606, 16, 210, false],
    ] as const) {
      Object.assign(g.player, { x, y })
      if (blocked(g, g.player)) throw Error(name + 'の足場がない')
      const camera = { x, y, k, angle, low, alpha: 0, reveal: true }
      paint(g, camera)
      pics.push({ name, png: c.toDataURL().split(',')[1]! })
    }
    const { visitLanding } = await import('../tests/marsh.ts')
    const run = visitLanding(
      start(valley518(), 518, '従士'),
      (game, name, angle, k, low = false) => {
        const { x, y } = game.player
        paint(game, { x, y, k, angle, low, alpha: 0, reveal: true })
        pics.push({ name, png: c.toDataURL().split(',')[1]! })
      },
    )
    return {
      pics,
      hp: run.g.player.hp,
      wet: run.g.player.wet,
      ticks: run.g.tick,
      rope: run.boat.items.some((s) => s.id === run.rope.id),
    }
  })
  const { pics, ...result } = shots
  console.log(result)
  expect(result.rope).toBe(true)
  expect(result.wet).toBe(0)
  expect(pics.length).toBe(17)
  await Promise.all(
    pics.map((pic) =>
      writeFile(info.outputPath(pic.name + '.png'), Buffer.from(pic.png, 'base64')),
    ),
  )
})

test('渡守小屋の内側から横木を抜いて堤に出る', async ({ page }, info) => {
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
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 番小屋の裏口の手前から、操作一覧で横木と戸を選ぶ。
  await page.evaluate(() => Object.assign(window.road.player, { x: 2498, y: 1597.48 }))
  const frame = () => page.clock.fastForward(135)
  await frame()
  await page.keyboard.press('e')
  await page.screenshot({ path: info.outputPath('latch.png') })
  await click(/横木を抜く/)
  await frame()
  await page.keyboard.press('e')
  await click(/開ける/)
  await page.keyboard.down('a')
  await page.keyboard.down('s')
  for (let i = 0; i < 10; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await frame()
  }
  await page.keyboard.up('s')
  await page.keyboard.up('a')
  await page.screenshot({ path: info.outputPath('levee.png') })
  const p = await page.evaluate(() => window.road.player)
  console.log('堤へ', p.x, p.y, p.hp, p.wet)
  expect(p.y).toBeGreaterThan(1599)
  expect(p.hp).toBeGreaterThan(0)
  expect(p.wet).toBe(0)
})
