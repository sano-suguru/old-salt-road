import { expect } from '@playwright/test'
import { test } from './turn'

test('舟で制動を保ち、荷車を回して握り直す', async ({ page }, info) => {
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click({ timeout: 8000 })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('修道騎士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 二か所の操縦だけを続けて撮影。補修自体と現地調達は berths と ports で確認。
  const prepare = (kind: 'boat' | 'cart') =>
    page.evaluate((type) => {
      const { player, props } = window.road
      const b = props.find((vehicle) => vehicle.kind === type)!
      Object.assign(b, { stage: 1, hp: 60 })
      Object.assign(player, {
        x: b.x - (type === 'cart' ? 1.25 : 0),
        y: b.y - (type === 'boat' ? 1 : 0),
      })
      return { x: b.x, y: b.y }
    }, kind)
  const state = () =>
    page.evaluate(() => {
      const { player, props } = window.road
      const vehicle = props.find((b) => b.id === player.ride)!
      return { x: vehicle.x, y: vehicle.y, angle: vehicle.angle }
    })
  const pier = await prepare('boat')
  await frames(2)
  await page.keyboard.press('e')
  await click('舟に乗る')
  await page.keyboard.down('s')
  await page.keyboard.down('a')
  await page.keyboard.down('Space')
  await frames(4)
  const stop = await state()
  await photo('brake')
  expect(stop).toMatchObject(pier)
  // 操作一覧の表示と閉鎖は、押し続けているブレーキを解除しない。
  await page.keyboard.press('e')
  await click('中身を見る')
  await frames(2)
  await page.keyboard.press('Escape')
  await frames(1)
  expect(await state()).toMatchObject(pier)
  await page.keyboard.up('Space')
  await frames(3)
  const sailing = await state()
  expect(sailing.y).toBeGreaterThan(stop.y + 0.8)
  await page.keyboard.up('s')
  await page.keyboard.up('a')
  await page.keyboard.down('d')
  await page.keyboard.down('w')
  await frames(3)
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await page.keyboard.press('e')
  await click('桟橋に降りる')
  await frames(1)
  expect(await page.evaluate(() => window.road.player.ride)).toBeUndefined()
  const cart = await prepare('cart')
  await page.keyboard.press('r')
  await frames(2)
  await page.keyboard.down('e')
  await frames(4)
  await page.keyboard.up('e')
  await click('荷車を回す')
  await frames(1)
  await photo('turn')
  await page.keyboard.press('e')
  await click('荷車を握る')
  await frames(1)
  await photo('grip')
  const held = await state()
  expect(held).toMatchObject(cart)
  expect(held.angle).toBeCloseTo(Math.PI / 2)
  await page.keyboard.press('Space')
  await frames(1)
  expect(await page.evaluate(() => window.road.player.ride)).toBeUndefined()
})
