import { expect } from '@playwright/test'
import { test } from './turn'

test('クプファー鉱山で白い蒸気を見てから横に退くと、ふいごが噴いてもやけどしない', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  // 予告の直前から始める。帯を出るまでの移動には通常のキー入力を使う。
  await page.evaluate(() => {
    const g = window.road
    const b = g.props.find((p) => p.name === 'ふいご')!
    Object.assign(g.player, { x: b.x, y: b.y + 2 })
    // 炉が動くのは朝八時から夕方四時まで。
    g.time = 14 * 3600
    g.tick = Math.ceil((g.tick + 1) / 180) * 180 - 1
  })
  const read = () =>
    page.evaluate(() => {
      const g = window.road
      const b = g.props.find((p) => p.name === 'ふいご')!
      return { stage: b.stage, offset: g.player.x - b.x, hp: g.player.hp }
    })
  await page.clock.fastForward(135)
  expect(await read()).toEqual({ stage: 1, offset: 0, hp: 100 })
  await page.screenshot({ path: info.outputPath('white.png') })
  await page.keyboard.down('a')
  for (let i = 0; i < 5; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  await page.keyboard.up('a')
  expect((await read()).offset).toBeLessThan(-0.6)
  for (let i = 0; i < 3; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  expect(await read()).toMatchObject({ stage: 2, hp: 100 })
  await page.screenshot({ path: info.outputPath('clear.png') })
})
