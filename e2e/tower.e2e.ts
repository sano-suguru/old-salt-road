import { expect, test } from '@playwright/test'
import { startUI, watch } from './play.ts'

test('初夜の塔は三本目で綱が張り、もう一本汲むと鐘が鳴って管が萎む', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => {
    const { game } = window.app.play!
    for (const s of game.site.seats) game.state.spent[s.id] = 1
    game.state.foes = []
    game.active = []
    game.state.time = 19.2
    game.set('tapDrawn', 2)
    // 石柱と墓地の遺体から離れ、汲み口だけに手が届く位置で待つ。
    Object.assign(game.state.hero, { x: 459.77, y: 228.9, z: 11, facing: -2 })
  })
  const pump = page.locator('.prompt .on')
  await expect(pump).toContainText('血を瓶に汲む', { timeout: 30000 })
  const ring = (part: string) =>
    page.waitForFunction(
      (word) => window.app.sound.captions().some((c) => c.text.includes(word)),
      part,
      { timeout: 60000 },
    )
  await page.keyboard.press('KeyE')
  await ring('綱が張り')
  expect(await page.evaluate(() => window.app.play!.game.flag('tapDrawn'))).toBe(3)
  await expect(pump).toContainText('血を瓶に汲む')
  await page.keyboard.press('KeyE')
  await ring('塔の鐘が鳴り響く')
  await expect(pump).toContainText('血を汲む口')
  expect(await page.evaluate(() => window.app.play!.game.flag('tapOpen'))).toBe(0)
  expect(bad).toEqual([])
})
