import { expect } from '@playwright/test'
import { test } from './turn'

test('町で、車大工の手前で止まり、荷ごと引き返す', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frames = async (n: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  await page.clock.install()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('修道騎士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 補修と町までの旅を省き、対面する二人だけを残す。荷車も車大工も元の位置。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/items.ts')
    const g = window.road
    g.actors = g.actors.filter((a) => a.name === 'ベルタ')
    const cart = g.props.find((b) => b.kind === 'cart' && b.x > 1000)!
    Object.assign(cart, { hp: 60, stage: 1, items: [stack('cargo', 'grain', 4)] })
    Object.assign(g.player, { x: cart.x - 1.25, y: cart.y })
  })
  const state = () =>
    page.evaluate(() => {
      const g = window.road,
        p = g.player
      const cart = g.props.find((b) => b.kind === 'cart' && b.x > 1000)!
      const a = g.actors[0]!
      return {
        x: cart.x,
        y: cart.y,
        gap: Math.hypot(a.x - cart.x, a.y - cart.y),
        hand: Math.hypot(p.x - cart.x, p.y - cart.y),
        moving: p.moving,
        notice: document.getElementById('notice')?.textContent,
        ride: p.ride,
        count: cart.items[0]?.count,
      }
    })
  await page.mouse.wheel(0, -100)
  await frames(1)
  await page.keyboard.press('r')
  await frames(1)
  await page.keyboard.press('e')
  await click('荷車を握る')
  await page.keyboard.down('w')
  await page.keyboard.down('d')
  await frames(23)
  const stopped = await state()
  await page.screenshot({ path: info.outputPath('stop.png') })
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.keyboard.down('a')
  await frames(6)
  await page.keyboard.up('s')
  await page.keyboard.up('a')
  await page.keyboard.press('Space')
  await frames(1)
  const back = await state()
  await page.screenshot({ path: info.outputPath('back.png') })
  console.log(stopped, back)
  expect(stopped.gap).toBeGreaterThanOrEqual(1)
  expect(stopped.gap).toBeLessThan(1.055)
  expect(stopped.hand).toBeCloseTo(1.25)
  expect(stopped.moving).toBe(false)
  expect(stopped.notice).toContain('誰か')
  expect(back.gap).toBeGreaterThan(stopped.gap + 1)
  expect(back.ride).toBeUndefined()
  expect(back.moving).toBe(false)
  expect(back.notice).toContain('放した')
  expect(back.count).toBe(4)
})
