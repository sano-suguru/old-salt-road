import { expect, test } from '@playwright/test'
import { startUI, watch } from './play.ts'

test('初夜の塔は二本目で金具が鳴り、三本目で綱が張り、四本目で鐘が鳴って管が萎む', async ({
  page,
}) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => {
    const { game } = window.app.play!
    for (const s of game.site.seats) game.state.spent[s.id] = 1
    game.state.foes = []
    game.active = []
    game.state.time = 19.2
    window.app.settings.captions = true
    game.set('tapDrawn', 1)
    // 石柱と墓地の遺体から離れ、汲み口だけに手が届く位置で待つ。
    Object.assign(game.state.hero, { x: 459.77, y: 228.9, z: 11, facing: -2 })
  })
  const pump = page.locator('.prompt .on')
  await expect(pump).toContainText('血を瓶に汲む', { timeout: 30000 })
  const draw = async (n: number, sound: string) => {
    await page.keyboard.press('KeyE')
    await expect(page.locator('.captions p').filter({ hasText: sound })).toHaveText(sound, {
      timeout: 60000,
    })
    expect(await page.evaluate(() => window.app.play!.game.flag('tapDrawn'))).toBe(n)
  }
  await draw(2, '金具が擦れ、鐘が小さく鳴る音')
  await expect(pump).toContainText('血を瓶に汲む')
  await draw(3, '綱が張り、鐘が低く唸る音')
  await expect(pump).toContainText('血を瓶に汲む')
  await draw(4, '塔の鐘が鳴り響く音')
  await expect(pump).toContainText('血を汲む口')
  expect(await page.evaluate(() => window.app.play!.game.flag('tapOpen'))).toBe(0)
  expect(bad).toEqual([])
})
