import { expect } from '@playwright/test'
import { test, seasoned } from './turn'
import { writeFile, readFile } from 'node:fs/promises'
import type { Land } from '../src/game/model'

for (const seed of [518, 0])
  test('仕事場と露店の死者　種' + seed, async ({ page }, info) => {
    test.slow()
    await page.goto('/e2e/frames.ts')
    const initial = process.env.OSR_PRIOR
      ? await readFile(process.env.OSR_PRIOR + '/initial-' + seed + '.json', 'utf-8')
      : ''
    const frames = await page.evaluate(
      async ({ seed: worldSeed, initial: source }) => {
        const { generate } = await import('../src/world/land.ts')
        const { start } = await import('../tests/journey.ts')
        const { centre } = await import('../src/world/terrain.ts')
        const { createScene } = await import('../src/view/scene.ts')
        const { blocked } = await import('../src/world/space.ts')
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 360
        const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
        const draw = createScene(gl)
        const land: Land = source ? JSON.parse(source) : generate(worldSeed)
        const g = start(land, worldSeed, '従士')
        const shots = []
        const straw = g.props.find((p) => p.name === '脱穀場の莚')
        const sites: [string, number, number][] =
          worldSeed === 518
            ? [
                ['B-post', 1438, 355],
                ['B-drill', 1522, 355],
                ['B-crate', 1452, 321],
                ['D-husk', straw?.x ?? 454, straw?.y ?? 1535],
                ['E-dye', 1606, 1505],
                ['E-cargo', 1522, 1589],
                ['E-booth', 1522, 1555],
              ]
            : [
                ['C-ore', 2560, 555],
                ['F-net', 2638, 1545],
              ]
        for (const [id, x, y] of sites) {
          const front = Math.sign(centre(id[0]!).y - y)
          const narrow = id === 'B-post' || id === 'F-net'
          Object.assign(g.player, { x: x - 7, y: y + front * 8, angle: 0 })
          if (blocked(g, g.player)) throw Error(id)
          for (const a of [30, 300]) {
            const angle = (a + (front < 0 ? 180 : 0)) % 360
            draw(g, {
              x: x - 0.65,
              y: y + front * (narrow ? 5.15 : 1.4),
              k: 28,
              angle,
              low: false,
              alpha: 0,
              reveal: true,
            })
            shots.push({ name: id + '-' + angle, image: canvas.toDataURL().split(',')[1]! })
          }
        }
        return shots
      },
      { seed, initial },
    )
    await Promise.all(
      frames.map(({ name, image }) =>
        writeFile(info.outputPath(name + '.png'), Buffer.from(image, 'base64')),
      ),
    )
  })

test('市の染物を調べ、盾を構えて引き返す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page, 22)

  // 市の裏道までは省き、ここから露店までを歩く。
  await page.evaluate(() => Object.assign(window.road.player, { x: 1521.51, y: 1551.9 }))
  async function pace(toward: boolean) {
    const first = toward ? 's' : 'w',
      second = toward ? 'a' : 'd'
    await page.keyboard.down(first)
    for (let i = 0; i < 2; i++) {
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(134)
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.down(second)
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(134)
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(134)
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.up(second)
    }
    await page.keyboard.up(first)
    const walk = await page.evaluate(() => {
      const g = window.road
      return {
        x: g.player.x,
        y: g.player.y,
        hp: g.player.hp,
        tick: g.tick,
        guard: !!g.player.guard,
        foes: g.actors
          .filter(
            (a) => a.id.includes('-dead') && Math.hypot(a.x - g.player.x, a.y - g.player.y) < 14,
          )
          .map((a) => [a.id, a.combat?.quarry]),
      }
    })
    console.log(JSON.stringify(walk))
    return walk
  }
  const arrival = await pace(true)
  await expect(page.locator('#prompt')).toHaveText('E　市の染物')
  await page.keyboard.press('e')
  await page.clock.fastForward(60)
  await page.screenshot({ path: info.outputPath('read.png') })
  await expect(page.locator('#notice')).toContainText('金糸')
  await page.mouse.move(511, 490)
  await page.mouse.down({ button: 'right' })
  const guard = await pace(false)
  await page.screenshot({ path: info.outputPath('guard.png') })
  await page.mouse.up({ button: 'right' })
  expect(guard.y).toBeLessThan(arrival.y)
  expect(guard.hp).toBeGreaterThan(0)
  expect(guard.guard).toBe(true)
  expect(guard.foes.some(([, target]) => target === 'player')).toBe(true)
})
