import { expect, test } from '@playwright/test'
import { hero, startUI, watch } from './play.ts'

test('焼けた家と古戦場で、手がかりを最後まで調べると初めて中身が分かる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => {
    const { game } = window.app.play!
    for (const s of game.site.seats) game.state.spent[s.id] = 1
    game.state.foes = []
    game.active = []
    game.state.time = 36
  })
  const prompt = page.locator('.prompt .on')
  const search = async (pos: { x: number; y: number; z: number }, action: string, item: string) => {
    const before = (await hero(page)).bag
    await page.evaluate((p) => {
      Object.assign(window.app.play!.game.state.hero, p)
    }, pos)
    await expect(prompt).toHaveText('E' + action, { timeout: 30000 })
    await page.keyboard.press('KeyE')
    await expect(page.locator('.doing')).toBeVisible()
    await expect
      .poll(async () => (await hero(page)).bag, { timeout: 30000 })
      .toEqual([...before, item + '*1'])
    await expect(page.locator('.prompt p').filter({ hasText: action })).toHaveCount(0)
  }
  await search({ x: 463.38, y: 255.32, z: 11.08 }, '浮いた床板を剥がす', 'ring')
  await search({ x: 543.41, y: 690.26, z: 2.43 }, '土から布の端を引き出す', 'tonic')
  expect(bad).toEqual([])
})
