import { expect } from '@playwright/test'
import { test, seasoned } from './turn'
import { writeFile } from 'node:fs/promises'

test('集落の正面と脇にいる死者を通りから見る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const frames = await page.evaluate(async () => {
    const { generateWithSurvey } = await import('../src/world/land.ts')
    const { start } = await import('../tests/journey.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { blocked } = await import('../src/world/space.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const { land } = generateWithSurvey(518)
    const g = start(land, 518, '従士')
    const photos = []
    // 戸口と角が見比べられるように、注視点をプレイヤーと扉の間に置く。
    for (const [x, y, sign, name] of [
      [578, 490, -1, 'hut'],
      [1396, 380, 1, 'tower'],
      [1564, 363, 1, 'crew'],
      [2518, 530, -1, 'forge'],
      [468, 1510, 1, 'barn'],
      [1536, 1530, 1, 'shop'],
      [2624, 1587, -1, 'shore'],
    ] as const) {
      Object.assign(g.player, { x: x + 8, y, angle: Math.PI })
      if (blocked(g, g.player)) throw Error(name)
      for (const view of [30, 300]) {
        const angle = (view + (sign < 0 ? 180 : 0)) % 360
        draw(g, { x: x + 1, y: y - sign * 1.75, k: 24, angle, low: false, alpha: 0, reveal: true })
        photos.push({ name: name + angle, image: canvas.toDataURL().split(',')[1]! })
      }
    }
    return photos
  })
  expect(frames).toHaveLength(14)
  await Promise.all(
    frames.map(({ name, image }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(image, 'base64')),
    ),
  )
})

test('西の納屋へ寄り、盾を構えて身を引く', async ({ page }, info) => {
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
  // 西の通りへ入るまでを省き、残る道はWASDで進む。配置と敵はそのまま。
  await page.evaluate(() => Object.assign(window.road.player, { x: 475.6, y: 1512.6 }))
  async function pace(toward: boolean) {
    const first = toward ? 'a' : 'd',
      second = toward ? 'w' : 's'
    await page.keyboard.down(first)
    for (let i = 0; i < 5; i++) {
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(134)
      // oxlint-disable-next-line no-await-in-loop
      await page.keyboard.down(second)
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
        hp: g.player.hp,
        tick: g.tick,
        guard: !!g.player.guard,
        foes: g.actors
          .filter(
            (a) => a.id.includes('-dead') && Math.hypot(a.x - g.player.x, a.y - g.player.y) < 14,
          )
          .map((a) => [a.id, a.x, a.y, a.combat?.quarry, a.windup]),
      }
    })
    await page.screenshot({ path: info.outputPath(toward ? 'approach.png' : 'guard.png') })
    console.log(JSON.stringify(walk))
    return walk
  }
  const arrival = await pace(true)
  expect(arrival.x).toBeLessThan(478)
  await page.mouse.move(392, 313)
  await page.mouse.down({ button: 'right' })
  const guard = await pace(false)
  await page.mouse.up({ button: 'right' })
  expect(guard.x).toBeGreaterThan(arrival.x)
  expect(guard.hp).toBeGreaterThan(0)
  expect(guard.guard).toBe(true)
  expect(guard.foes.some(([, , , target]) => target === 'player')).toBe(true)
})
