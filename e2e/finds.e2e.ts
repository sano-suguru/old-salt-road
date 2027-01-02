import { expect, test } from '@playwright/test'
import { hero, pass, playing, pressIn, screen, startUI, watch } from './play.ts'

test.describe.configure({ mode: 'parallel' })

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

test('手当ての案内を読んでいる間にキーを変えると、案内と手元の表示も切り替わる', async ({
  page,
}) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => {
    const { game, seconds } = window.app.play!,
      { hero: h, time } = game.state
    h.wounds = [{ kind: 'cut', part: 'arm', grade: 0.5, rot: 0, since: time }]
    h.bag = [{ id: 'bandage', n: 1 }]
    h.quick[1] = 'bandage'
    window.app.hud.reset(game)
    window.app.hud.ask(game, 'bleed')
    window.app.hud.showQuick(seconds)
  })
  const key = page.locator('.hint.on kbd'),
    slot = page.locator('.quick.on small').nth(1)
  await expect(key).toHaveText('2')
  await expect(slot).toHaveText('2')
  await expect(slot).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => {
    const { app } = window
    app.settings.keys.quick1 = 'NumpadEnter'
    app.settings.keys.quick3 = 'NumpadAdd'
    app.hud.keysChanged()
  })
  const labels = page.locator('.quick.on small')
  await expect(labels.first()).toHaveText('テンキーEnter')
  const separate = await labels.evaluateAll((keys) =>
    keys.every(
      (k, i) =>
        i === 0 || k.getBoundingClientRect().left > keys[i - 1]!.getBoundingClientRect().right,
    ),
  )
  expect(separate).toBe(true)
  await expect(key).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await pressIn(page, '設定')
  await pressIn(page, '操作')
  await screen(page, 'options')
    .getByRole('button', { name: /^ショートカット2/ })
    .click()
  await page.keyboard.press('Digit7')
  await pressIn(page, '閉じる')
  await pressIn(page, '続ける')
  await playing(page)
  await expect(key).toHaveText('7')
  await page.keyboard.press('Digit7')
  await expect(slot).toHaveText('7')
  await expect(page.locator('.prompt')).toContainText('包帯を巻いている')
  expect(bad).toEqual([])
})

test('傷から手を離した後、包帯を巻き始めると中断の知らせだけが消える', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => {
    const { hero: h, time } = window.app.play!.game.state
    h.wounds = [{ kind: 'cut', part: 'arm', grade: 0.5, rot: 0, since: time }]
    h.bag = []
    h.quick[1] = 'bandage'
  })
  const prompt = page.locator('.prompt'),
    says = page.locator('.says')
  await page.keyboard.press('Digit2')
  await expect(prompt).toContainText('傷を押さえている')
  await page.keyboard.down('KeyW')
  await expect(says).toContainText('手が離れた')
  await page.keyboard.up('KeyW')
  await page.evaluate(() => {
    const p = window.app.play!
    p.game.state.hero.bag.push({ id: 'bandage', n: 1 })
    window.app.hud.say('別の知らせ', p.seconds)
  })
  await page.keyboard.press('Digit2')
  await expect(prompt).toContainText('包帯を巻いている')
  await expect(says).not.toContainText('手が離れた')
  await expect(says).toContainText('別の知らせ')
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
  const bounds = await prompt.boundingBox()
  expect(bounds!.width).toBeGreaterThan(80)
  const item = prompt.locator('p.on')
  await expect(item).toBeInViewport({ ratio: 1 })
  const before = await item.innerText()
  await page.mouse.wheel(0, 100)
  await expect(item).not.toHaveText(before)
  await expect(item.locator('kbd')).toHaveText('E')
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
