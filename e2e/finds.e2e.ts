import { expect, test } from '@playwright/test'
import { hero, pass, startUI, watch } from './play.ts'

test('弓を構え損ねたり殴ったりしても、矢を放つまで射撃の案内を残す', async ({ page }) => {
  const bad = watch(page)
  await startUI(page, 'hunter')
  const shot = () => page.evaluate(() => window.app.play!.game.state.hints.includes('shoot'))
  await page.evaluate(() => {
    const h = window.app.play!.game.state.hero
    h.right = { id: 'bow', n: 1, wear: 1 }
    h.bag = []
  })
  await page.mouse.down()
  await pass(page, 5)
  await page.mouse.up()
  expect(await shot()).toBe(false)
  await page.evaluate(() => {
    window.app.play!.game.state.hero.bag = [{ id: 'arrow', n: 1 }]
  })
  await page.keyboard.press('KeyV')
  await pass(page, 36)
  expect(await shot()).toBe(false)
  await page.mouse.down()
  await pass(page, 23)
  expect(await shot()).toBe(false)
  await page.mouse.up()
  await expect.poll(shot).toBe(true)
  expect((await hero(page)).bag).toEqual([])
  expect(bad).toEqual([])
})

test('軍の釜の前で、選べる行動と追われてできない行動を区別する', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => {
    const { game } = window.app.play!,
      { state } = game,
      { x, y, z, layer } = game.site.stores.find((s) => s.id === 'store/road/kitchen')!
    for (const s of game.site.seats) state.spent[s.id] = 1
    state.foes = []
    game.active = []
    Object.assign(state.hero, { layer, x, y, z })
    state.drops.push({
      id: game.nextId(),
      layer,
      x,
      y,
      z,
      stack: { id: 'cloth', n: 1 },
      since: state.time,
    })
    window.app.hud.reset(game)
  })
  const hint = page.locator('.hint.on'),
    prompt = page.locator('.prompt'),
    says = page.locator('.says')
  await expect(prompt).toContainText('軍の釜を調べる')
  await expect(hint).toContainText('ホイール')
  await page.evaluate(() => {
    window.app.play!.game.state.drops = []
  })
  await expect(prompt.locator('p')).toHaveCount(1)
  await expect(hint.filter({ hasText: 'ホイール' })).toHaveCount(0)
  await page.evaluate(async (file) => {
    const { spawn }: typeof import('../src/sim/foes/spawn.ts') = await import(file)
    const { game } = window.app.play!,
      { x, y, z, layer } = game.state.hero
    spawn(game, 'rat', { layer, x: x + 3, y, z }, { mind: 'chase', target: 'hero', stagger: 1000 })
  }, '/src/sim/foes/spawn.ts')
  await expect(prompt).toBeHidden()
  await expect(says).not.toContainText('今は漁れない')
  await page.keyboard.press('KeyE')
  await expect(says).toContainText('今は漁れない')
  await pass(page, 4)
  expect(
    await page.evaluate(() => window.app.play!.game.state.stores['store/road/kitchen']),
  ).toBeUndefined()
  expect(bad).toEqual([])
})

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
