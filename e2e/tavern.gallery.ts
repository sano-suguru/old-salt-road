import { test } from './turn'
import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import type { Capture } from '../tests/hands'

test('酒場を市場裏と荷揚げ口から訪れる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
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
      paint(g, { x, y, k, angle, low, alpha: 0, reveal: true })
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
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 町への移動だけを省く。土間の死者も地下の死者も残す。
  await page.evaluate(() => Object.assign(window.road.player, { x: 1536, y: 1570.5 }))
  const frame = () => page.clock.fastForward(135)
  const inspect = () => page.keyboard.press('e')
  await frame()
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /酒場/)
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
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /酒場/)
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
  await expect(page.locator('#world')).not.toHaveAttribute('aria-label', /酒場/)
  expect(player.y).toBeLessThan(1567)
  expect(player.hp).toBeGreaterThan(0)
})

test('車大工の案内で市場から南へ車を押し、道と地図を比べる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  // 町までの遠征と荷車の補修を省く。車と押し手の移動、通りの幅と地図だけを比べる。
  const before = await page.evaluate(async () => {
    const { at, centre } = await import('../src/world/terrain.ts')
    const { region } = await import('../src/game/model.ts')
    const { relocate } = await import('../src/world/space.ts')
    const { transport } = await import('../src/game/transport.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road,
      q = centre('E')
    g.actors = []
    for (const s of g.player.items) if (s.slot === 'hand' || s.slot === 'off') delete s.slot
    const b = g.props.find((v) => v.kind === 'cart' && region(v) === 'E')!
    relocate(g, b, q)
    Object.assign(b, {
      hp: 60,
      stage: 1,
      angle: Math.PI / 2,
      items: Array.from({ length: 15 }, (_, i) => stack('load-' + i, 'plank', 2)),
    })
    Object.assign(g.player, at(q.x, q.y - 1.25))
    transport(g, b)
      .find((a) => a.name === '荷車を握る')!
      .start()
    return { ride: g.player.ride === b.id, version: g.generatorVersion }
  })
  expect(before.ride).toBe(true)
  const go = async (y: number, name: string) => {
    const arrived = await page.evaluate(async (target) => {
      const { step } = await import('../src/game/simulation.ts')
      const g = window.road
      for (let t = 0; t < 900 && g.player.y < target; t++)
        step(g, {
          x: 0,
          y: 1,
          run: false,
          attack: false,
          push: false,
          guard: false,
          aim: { x: 1550, y: 1611, floor: 0 },
        })
      return { y: g.player.y, tick: g.tick, ride: g.player.ride }
    }, y)
    expect(arrived.ride).toBeTruthy()
    expect(arrived.y).toBeCloseTo(y, 0)
    await page.clock.fastForward(120)
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return arrived
  }
  await go(1538, 'market')
  const stopped = await go(1572, 'south')
  await page.keyboard.press('m')
  await expect(page.locator('.map canvas')).toBeVisible()
  await page.screenshot({ path: info.outputPath('chart.png') })
  const ink = await page.locator('.map canvas').evaluate((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d')!
    const row = ctx.getImageData(755, 319, 50, 1).data
    const dark = Array.from({ length: 50 }, (_, i) => row[i * 4]! < 100)
    return {
      edge: dark.filter(Boolean).length,
      bed: dark.lastIndexOf(true) - dark.indexOf(true),
      light: Array.from({ length: 50 }, (_, i) => row[i * 4]!).filter((v) => v > 128 && v < 140)
        .length,
    }
  })
  // 街路を横切る一列。二本の濃い縁と、その間の明るい路面が紙目を除いても見える。
  console.log(before, stopped, ink)
  expect(ink.edge).toBeGreaterThanOrEqual(6)
  expect(ink.bed).toBeGreaterThan(20)
  expect(ink.light).toBeGreaterThanOrEqual(12)
  await page.keyboard.press('Escape')
  await go(1607, 'landing')
  const turn = async (angle: number) => {
    await page.keyboard.press('f')
    await page.clock.fastForward(400)
    await page.screenshot({ path: info.outputPath('landing-' + angle + '.png') })
  }
  await turn(120)
  await turn(210)
  await turn(300)
  await turn(30)
})
