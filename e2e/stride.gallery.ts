import { test } from './turn'
import { expect } from '@playwright/test'

test('搬入口の内角へ走り込み、止まっている間は走行分の渇きがない', async ({ page }, info) => {
  await page.setViewportSize({ width: 960, height: 540 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 教会の搬入口の階段から。横木や壁は生成のまま。
  await page.evaluate(() => {
    const g = window.road
    const b = g.props.find((s) => s.id === 'D-yard')!
    Object.assign(g.player, { x: b.x, y: b.y, floor: b.floor })
  })
  const frames = async (n: number) => {
    // 固定更新は1フレームあたり4 tickまで。時計を順に進める。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  await frames(1)
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('d')
  await frames(6)
  const start = await page.evaluate(() => {
    const g = window.road,
      p = g.player
    p.water = 20.1
    return { x: p.x, y: p.y, tick: g.tick, moving: p.moving }
  })
  expect(start.moving).toBe(false)
  await frames(23)
  await page.screenshot({ path: info.outputPath('corner.png') })
  const end = await page.evaluate(() => {
    const g = window.road,
      p = g.player
    return { x: p.x, y: p.y, tick: g.tick, water: p.water, running: p.running, notice: g.notice }
  })
  expect(end.x).toBe(start.x)
  expect(end.y).toBe(start.y)
  expect(end.tick - start.tick).toBe(92)
  expect.soft(end.water).toBeCloseTo(20.1 - (92 * 4) / 4500, 8)
  expect.soft(end.running).toBe(false)
  expect.soft(end.notice).not.toContain('喉が渇いた')
  await page.keyboard.up('d')
  await page.keyboard.down('a')
  await frames(1)
  expect(await page.evaluate(() => window.road.player.running)).toBe(true)
  await page.keyboard.up('a')
  await page.keyboard.up('ShiftLeft')
})
