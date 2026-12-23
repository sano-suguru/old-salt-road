import { expect } from '@playwright/test'
import { test, seasoned, front, walk } from './turn'
import { writeFile, readFile } from 'node:fs/promises'
import type { Land } from '../src/game/model'

for (const seed of [518, 0])
  test('仕事場の跡と死者　種' + seed, async ({ page }, info) => {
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
        // 仕事場は種ごとに変わる。跡のある所を、通りの側から見る。
        const traces = g.props.filter((b) => b.id.startsWith('yard-') && b.id.endsWith('-trace'))
        for (const trace of traces) {
          const { x, y } = trace
          const id = trace.id.slice(5, -6)
          const south = Math.sign(centre(trace.house![0]!).y - y) || 1
          const spots = [-7, 7, -5, 5, -9, 9].flatMap((dx) =>
            [8, 6, 4, 2].map((dy) => ({ x: x + dx, y: y + south * dy })),
          )
          const spot = spots.find((p) => !blocked(g, { ...p, floor: 0 }))
          if (!spot) throw Error(id)
          Object.assign(g.player, spot, { angle: Math.atan2(y - spot.y, x - spot.x) })
          for (const a of [30, 300]) {
            const angle = (a + (south < 0 ? 180 : 0)) % 360
            draw(g, {
              x: x - 0.65,
              y: y + south * 1.4,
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

test('市の荷捌き場を調べ、盾を構えて引き返す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page, 22)

  // 町の通りまでは省き、ここから荷捌き場までを歩く。
  const yard = await page.evaluate(async () => {
    const { stand } = await import('../tests/stroll.ts')
    const g = window.road
    const b = g.props.find((q) => q.name === '荷捌き場の木枠')!
    Object.assign(g.player, stand(g, b, 4.4))
    return b.id
  })
  const start = await page.evaluate(() => ({ x: window.road.player.x, y: window.road.player.y }))
  async function pace(toward: boolean) {
    if (toward) await walk(page, await front(page, yard), { near: 0.15 })
    else {
      const keys = await page.evaluate(async (to) => {
        const { heading } = await import('../e2e/keys.ts')
        const g = window.road,
          p = g.player
        return heading(g, p, to.x - p.x, to.y - p.y)
      }, start)
      await Promise.all(keys.map((k) => page.keyboard.down(k)))
      // oxlint-disable-next-line no-await-in-loop
      for (let i = 0; i < 8; i++) await page.clock.fastForward(134)
      await Promise.all(keys.map((k) => page.keyboard.up(k)))
    }
    const state = await page.evaluate(() => {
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
    console.log(JSON.stringify(state))
    return state
  }
  const arrival = await pace(true)
  await expect(page.locator('#prompt')).toHaveText('E　荷捌き場の木枠')
  await page.keyboard.press('e')
  await page.clock.fastForward(60)
  await page.screenshot({ path: info.outputPath('read.png') })
  await expect(page.locator('#notice')).not.toBeEmpty()
  await page.mouse.move(511, 490)
  await page.mouse.down({ button: 'right' })
  const guard = await pace(false)
  await page.screenshot({ path: info.outputPath('guard.png') })
  await page.mouse.up({ button: 'right' })
  expect(Math.hypot(guard.x - arrival.x, guard.y - arrival.y)).toBeGreaterThan(0.5)
  expect(guard.hp).toBeGreaterThan(0)
  expect(guard.guard).toBe(true)
  expect(guard.foes.some(([, target]) => target === 'player')).toBe(true)
})
