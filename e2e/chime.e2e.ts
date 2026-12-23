import { expect } from '@playwright/test'
import { test } from './turn'

test('納骨堂の小鐘を引き、巨人が格子に寄る途中から読み直す', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = async (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click()
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  // 戦闘と操作に絞るため開始位置だけを鐘の前へ移す。鐘と死者は生成時のまま。
  await page.evaluate(() => {
    const g = window.road,
      bell = g.props.find((b) => b.kind === 'bell' && b.floor === -1)!
    Object.assign(g.player, { x: bell.x, y: bell.y + 1.4, floor: bell.floor })
  })
  await page.clock.fastForward(135)
  await page.keyboard.press('q')
  await page.clock.fastForward(135)
  await page.screenshot({ path: info.outputPath('chime-before.png') })
  await page.keyboard.press('e')
  await click('鐘を鳴らす')
  await page.clock.fastForward(135)
  const read = () =>
    page.evaluate(() => {
      const g = window.road,
        a = g.actors.find((b) => b.name === '納骨堂の巨人')!,
        road = g.actors.find((b) => b.id === 'D-dead1')!
      return {
        x: a.x,
        search: a.search,
        y: road.y,
        gate: g.props.find((b) => b.name === '教会の正門')!.hp,
        ready: g.props.find((b) => b.id === 'D-chime')!.ready,
        hp: g.player.hp,
      }
    })
  await page.keyboard.press('Escape')
  const before = await read()
  expect(before.x).toBeLessThan(593)
  expect(before.y).toBeLessThan(1513)
  expect(before.search).toBeGreaterThan(340)
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 15000 })
  await page.reload()
  await click('続きから')
  await page.waitForFunction(() => window.road?.player.floor === -1)
  await page.keyboard.press('q')
  // 格子到着・帰路の全行程は crypt.test.ts で確認。ここでは復帰後の両階の移動を確認する。
  await expect.poll(async () => (await read()).x, { timeout: 25000 }).toBeLessThan(before.x - 0.7)
  await page.screenshot({ path: info.outputPath('chime-after.png') })
  const after = await read()
  expect(after.x).toBeGreaterThan(587.9)
  expect(after.hp).toBe(100)
  expect(after.ready).toBe(before.ready)
  expect(after.y).toBeLessThan(before.y - 0.5)
  expect(after.gate).toBe(40)
  expect(errors).toEqual([])
})
