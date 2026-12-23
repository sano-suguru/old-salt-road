import { expect } from '@playwright/test'
import { test } from './turn'

test('馬を背に荷車を引き、止まってから押し戻す', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('修道騎士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // A の方向に取っ手を置き、四度の更新で重なる間隔に馬をつなぐ。
  await page.evaluate(() => {
    const { player, props, actors } = window.road
    const cart = props.find((b) => b.kind === 'cart')!
    Object.assign(cart, { stage: 1, hp: 60 })
    const west = Math.cos(Math.PI / 6)
    Object.assign(player, { x: cart.x - west * 1.25, y: cart.y + 0.625 })
    const horse = actors.find((a) => a.name === 'マティスの馬')!
    Object.assign(horse, { x: player.x - west * 0.88, y: player.y + 0.44, angle: Math.PI / 2 })
  })
  const frame = () => page.clock.fastForward(135)
  const where = () =>
    page.evaluate(() => {
      const { player: p, props, actors } = window.road
      const cart = props.find((b) => b.kind === 'cart')!
      const horse = actors.find((a) => a.name === 'マティスの馬')!
      return { range: Math.hypot(p.x - horse.x, p.y - horse.y), x: cart.x, y: cart.y, ride: p.ride }
    })
  await page.keyboard.press('r')
  await frame()
  await page.keyboard.press('e')
  await click('荷車を握る')
  await frame()
  const start = await where()
  expect(start.ride).toBeDefined()
  await page.mouse.move(320, 300)
  await page.mouse.wheel(0, -100)
  await frame()
  await page.keyboard.down('a')
  for (let i = 0; i < 4; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await frame()
  }
  await page.keyboard.up('a')
  await frame()
  const stopped = await where()
  await page.screenshot({ path: info.outputPath('horse.png') })
  await page.screenshot({
    path: info.outputPath('handle.png'),
    clip: { x: 456, y: 192, width: 392, height: 264 },
  })
  console.log('荷車と馬', start, stopped)
  expect(stopped.range).toBeGreaterThanOrEqual(0.55)
  expect(stopped.range).toBeLessThan(0.606)
  await page.keyboard.down('d')
  await frame()
  await page.keyboard.up('d')
  const apart = await where()
  await page.keyboard.press('Space')
  await frame()
  expect((await where()).ride).toBeUndefined()
  expect(apart.range).toBeGreaterThan(stopped.range)
  expect(stopped.x).toBeLessThan(start.x)
})
