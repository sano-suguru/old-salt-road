import { expect } from '@playwright/test'
import { test } from './turn'

test('09A　町の荷揚げ場から魚籠を調べる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('石橋村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  const shot = async (name: string) => {
    await page.clock.fastForward(40)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road,
      p = g.player
    Object.assign(p, { x: 1556, y: 1612.2, angle: 0 })
    p.items.push(stack('grain', 'grain', 1, g.time))
    for (let i = 0; i < 29; i++)
      step(g, { x: 1, y: 0, aim: p, run: false, guard: false, push: false, attack: false })
  })
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(65)
  await shot('empty')
  await page.keyboard.press('e')
  await click('魚籠に穀物を一粒入れる')
  await shot('bait')
  const stats = await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road,
      p = g.player,
      b = g.props.find((item) => item.kind === 'fish')!
    if (!b.ready) throw Error(g.notice)
    const left = b.ready - g.time
    const idle = { x: 0, y: 0, aim: p, run: false, guard: false, push: false, attack: false }
    for (let i = 0; i < 18000 && g.time < b.ready; i++) step(g, idle)
    if (!p.hp || b.ready !== g.time) throw Error([g.tick, p.hp, g.notice, g.time, b.ready].join())
    return [p.x, p.y, g.tick, left, b.ready]
  })
  await page.clock.fastForward(90)
  await shot('catch')
  console.log(stats)
  await page.keyboard.press('e')
  await click('小魚を二尾取る')
  await shot('taken')
  expect(
    await page.evaluate(() => window.road.player.items.find((s) => s.item === 'fish')?.count),
  ).toBe(2)
})
