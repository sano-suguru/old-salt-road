import { expect } from '@playwright/test'
import { test } from './turn'

test('幹に刺さった矢が見え、手前からEで一度だけ引き抜ける', async ({ page }, info) => {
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
  await page.evaluate(() => {
    const g = window.road,
      p = g.player
    // 初期位置の東側へ幹を置き、発射直後から始める。
    const { x, y, floor } = p
    g.props = [
      ...g.props,
      {
        x: x + 1.55,
        y,
        floor,
        id: 'target-tree',
        name: '樅',
        kind: 'tree',
        w: 0.5,
        h: 0.5,
        hp: 100,
        items: [],
      },
    ]
    g.shots = [{ x, y, floor, dx: 1, dy: 0, range: 18, item: 'bow' }]
  })
  const read = () =>
    page.evaluate(() => ({
      arrows: window.road.player.items
        .filter((s) => s.item === 'arrow')
        .reduce((n, s) => n + s.count, 0),
      stuck: window.road.props.filter((b) => b.shaft !== undefined).length,
    }))
  await page.clock.fastForward(135)
  expect(await read()).toEqual({ arrows: 0, stuck: 1 })
  await page.screenshot({ path: info.outputPath('shaft.png') })
  await page.keyboard.press('e')
  await page.clock.fastForward(135)
  expect(await read()).toEqual({ arrows: 1, stuck: 0 })
  await page.screenshot({ path: info.outputPath('taken.png') })
})
