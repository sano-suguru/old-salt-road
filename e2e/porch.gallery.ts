import { expect } from '@playwright/test'
import { test, seasoned, swing } from './turn'

test('前庭を抜けて正門を閉める', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await seasoned(page)
  async function walk(n: number, ...keys: string[]) {
    await Promise.all(keys.map((k) => page.keyboard.down(k)))
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
    await Promise.all(keys.map((k) => page.keyboard.up(k)))
  }
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 560.7, y: 1511 })
  })
  await walk(1, 'd')
  await page.keyboard.press('f')
  await walk(1)
  await shot('bridge')
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 602, y: 1518.2 })
  })
  await page.keyboard.press('f')
  await walk(1)
  await shot('east')
  await page.keyboard.press('q')
  await page.keyboard.press('q')
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 587.94, y: 1508.4 })
  })
  await walk(5, 'w', 'd')
  await shot('gate')
  await expect(page.locator('#prompt')).toContainText('教会の正門')
  await page.keyboard.press('e')
  await swing(page)
  await walk(7, 'w', 'd')
  await page.keyboard.press('e')
  await walk(1)
  await shot('indoors')
  expect(await page.evaluate(() => window.road.player.y)).toBeLessThan(1505.7)
  expect(
    await page.evaluate(() => window.road.props.find((b) => b.name === '教会の正門')!.open),
  ).toBe(false)
})
