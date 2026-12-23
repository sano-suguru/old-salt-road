import { expect } from '@playwright/test'
import { withCaptions, test, seasoned } from './turn'

test('峠の北塔に入る前に胸当ての傷を調べ、塔の下から退く', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await seasoned(page)
  // 北塔南西の道までの移動だけを省略。時刻、天候、個体、地形は生成時のまま。
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 1487.44, y: 363.2 })
  })
  const state = () =>
    page.evaluate(() => {
      const g = window.road
      const wyvern = g.actors.find((a) => a.id === 'm12')!
      return {
        from: Math.hypot(wyvern.home.x - g.player.x, wyvern.home.y - g.player.y),
        phase: wyvern.combat?.flight?.phase,
        hp: g.player.hp,
      }
    })
  const shot = (s: string) => page.screenshot({ path: info.outputPath(s + '.png') })
  const walk = async (key: string, n: number) => {
    await page.keyboard.down(key)
    // oxlint-disable-next-line no-await-in-loop
    for (let j = 0; j < n; j++) await page.clock.fastForward(135)
    await page.keyboard.up(key)
  }
  await page.clock.fastForward(135)
  await shot('road')
  await walk('d', 5)
  await shot('plate')
  const near = await state()
  expect(near.from).toBeGreaterThan(6)
  expect(await page.locator('#prompt').textContent()).toContain('裂けた胸当てを調べる')
  await page.keyboard.press('e')
  await page.clock.fastForward(135)
  await expect(page.locator('#notice')).toContainText('兎の骨')
  await shot('claw')
  await walk('a', 6)
  expect((await state()).from).toBeGreaterThan(near.from)
  expect(await state()).toMatchObject({ phase: 'perch', hp: 100 })
  expect(await page.locator('#prompt').textContent()).not.toContain('胸当て')

  // 同じ道へ戻って晴れた15時の巡回を待つ。開始時刻までの待ちだけを省く。
  await walk('d', 6)
  await page.evaluate(() => {
    window.road.time = 15 * 3600
  })
  const wait = async (n: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let j = 0; j < n; j++) await page.clock.fastForward(135)
  }
  await wait(8)
  expect((await state()).phase).toBe('warn')
  await expect(page.locator('#caption')).toContainText('翼をたたむ')
  await shot('warning')
  await wait(16)
  expect((await state()).hp).toBeLessThan(100)
  await shot('landing')
})
