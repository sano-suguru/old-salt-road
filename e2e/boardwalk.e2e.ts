import { expect, test } from '@playwright/test'
import { hero, startUI } from './play.ts'

test('葦の原で板道を直し、濡れずに向こう側へ歩く', async ({ page }) => {
  await startUI(page)
  await page.evaluate(() => {
    const { game } = window.app.play!
    game.state.foes = []
    game.active = []
    for (const seat of game.site.seats) game.state.spent[seat.id] = 1
    game.state.weather = { ...game.state.weather, kind: 'clear', until: 1e6, since: 0 }
    Object.assign(game.state.hero, {
      layer: 0,
      x: 758.6,
      y: 611.55,
      z: 5,
      wet: 0,
      facing: 0,
      bag: [
        { id: 'hammer', n: 1 },
        { id: 'plank', n: 4 },
        { id: 'nails', n: 8 },
      ],
    })
  })
  const prompt = page.locator('.prompt .on')
  await expect(prompt).toContainText('板道を直す（板4枚・釘8本）', { timeout: 30000 })
  await page.keyboard.press('KeyE')
  await expect(page.locator('.doing')).toBeVisible()
  await page.waitForFunction(() => window.app.play!.game.flag('marshWalk'), undefined, {
    timeout: 60000,
  })
  expect((await hero(page)).bag).toEqual(['hammer*1'])
  await page.keyboard.down('KeyD')
  await page.waitForFunction(() => window.app.play!.game.state.hero.x > 762.4)
  await page.keyboard.up('KeyD')
  expect(await page.evaluate(() => window.app.play!.game.state.hero.wet)).toBe(0)
})
