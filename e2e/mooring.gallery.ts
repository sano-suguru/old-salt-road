import { expect } from '@playwright/test'
import { test } from './turn'

test('隣の舟の荷物を見たまま自分の舟が離岸、再接岸する', async ({ page }, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const click = (name: string) => button(name).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 北岸の桟橋に隣り合わせで係留した舟から荷を取る。乗員の乗降、操船、収納は通常入力。
  await page.evaluate(async () => {
    const { relocate } = await import('../src/world/space.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const boats = g.props.filter((p) => p.kind === 'boat')
    const own = boats[0]!,
      other = boats[1]!
    Object.assign(own, { stage: 1, hp: 60 })
    Object.assign(other, { stage: 1, hp: 60, items: [stack('twine', 'rope')] })
    relocate(g, other, { x: own.x + 2.5, y: own.y, floor: 0 })
    Object.assign(g.player, { x: own.x, y: own.y - 1 })
  })
  const frame = () => page.clock.fastForward(135)
  const move = async (a: string, b: string) => {
    // 全パネルの定期更新より後に離岸し、次の更新の手前で止める。
    // 動く前の待ち時間が違っても同じ位置で判定する。
    const phase = () => page.evaluate(() => window.road.tick % 10)
    for (let n = 0; n < 22; n++) {
      // oxlint-disable-next-line no-await-in-loop
      if ((await phase()) === 6) break
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(34)
    }
    expect(await phase()).toBe(6)
    await page.keyboard.down(a)
    await page.keyboard.down(b)
    await frame()
    await frame()
    await page.keyboard.up(b)
    await page.keyboard.up(a)
    const now = await phase()
    expect(now).toBeGreaterThanOrEqual(3)
    expect(now).toBeLessThanOrEqual(5)
  }
  const e = () => page.keyboard.press('e')
  await frame()
  await e()
  await click('舟に乗る')
  await frame()
  await e()
  await button('中身を見る').nth(1).click()
  await page.locator('[data-id="twine"]').click()
  await expect(button('取る')).toBeEnabled()
  await move('a', 's')
  await page.screenshot({ path: info.outputPath('offshore.png') })
  expect(await page.evaluate(() => window.road.player.y)).toBeGreaterThan(1615)
  await expect(button('取る')).toBeDisabled()
  await expect(page.locator('.bag-controls')).toContainText('荷物は接岸してから')
  await move('d', 'w')
  await expect(button('取る')).toBeEnabled()
  await expect(page.locator('.bag-controls')).not.toContainText('接岸')
  await click('取る')
  await page.keyboard.press('Escape')
  await e()
  await click('桟橋に降りる')
  expect(await page.evaluate(() => window.road.player.items.some((s) => s.id === 'twine'))).toBe(
    true,
  )
})
