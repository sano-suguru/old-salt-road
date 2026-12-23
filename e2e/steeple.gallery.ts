import { expect } from '@playwright/test'
import { test } from './turn'

test('石橋で見た丘の塔を旅の地図に残し、鐘楼下の階段は記さない', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 559.75, y: 1511.73 })
  })
  await page.keyboard.press('f')
  await page.keyboard.down('s')
  // 30 Hzの発見判定を一度はまたぐ。120度の画面下へ約1.5 m。
  for (let i = 0; i < 5; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  await page.keyboard.up('s')
  await page.screenshot({ path: info.outputPath('bridge.png') })
  await page.keyboard.press('m')
  const sheet = page.locator('.map canvas')
  await expect(sheet).toBeVisible()
  await page.screenshot({ path: info.outputPath('map.png') })
  const saved = await page.evaluate(() => {
    const g = window.road
    const house = g.houses.find((h) => h.name === '教会')!
    const ctx = document.querySelector<HTMLCanvasElement>('.map canvas')!.getContext('2d')!
    const pixel = ctx.getImageData(
      Math.round(780 + (house.x - g.player.x) * 16),
      Math.round(440 + (house.y - g.player.y) * 16),
      1,
      1,
    )
    return {
      id: house.id,
      known: g.discoveries ?? [],
      x: g.player.x,
      y: g.player.y,
      pixel: Array.from(pixel.data),
    }
  })
  console.log(saved)
  expect(saved.x).toBeCloseTo(561, 0)
  expect(saved.y).toBeCloseTo(1511, 0)
  expect(saved.known).toContain(saved.id)
  for (const id of ['D-tower', 'D-chime', 'D-bell', 'D-grille'])
    expect(saved.known).not.toContain(id)
  expect(saved.pixel).toEqual([38, 50, 47, 255])

  // 教会東の路地。両側の窓を通して施療棟と教会の作業場所は記さない。
  await page.keyboard.press('m')
  const arrival = await page.evaluate(() => {
    Object.assign(window.road.player, { x: 596.5, y: 1500 })
    return window.road.tick
  })
  // 静止中は60 tickごとに発見判定。
  for (let i = 0; i < 18; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  expect((await page.evaluate(() => window.road.tick)) - arrival).toBeGreaterThanOrEqual(60)
  await page.screenshot({ path: info.outputPath('alley.png') })
  await page.keyboard.press('m')
  await expect(sheet).toBeVisible()
  await page.screenshot({ path: info.outputPath('alley-map.png') })
  const alley = await page.evaluate(() => window.road.discoveries)
  expect(alley).toContain(saved.id)
  for (const id of ['D-tower', 'D-bell', 'D-grille', 'D-basin', 'D-jug'])
    expect(alley).not.toContain(id)
})
