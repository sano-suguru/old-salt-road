import { expect } from '@playwright/test'
import { test } from './turn'

test('雨の夜、屋根の外から寝具を使い、荷車を放して休む', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frames = () => page.clock.fastForward(135)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 建材と設置の手間を省き、屋根が1枚だけある寝床と、東側に荷車を用意する。
  await page.evaluate(async () => {
    const { swap } = await import('../src/game/items.ts')
    const { kit } = await import('../tests/journey.ts')
    const { preview } = await import('../src/game/build.ts')
    const { addProp } = await import('../src/world/space.ts')
    const { pos, uid } = await import('../src/game/model.ts')
    const g = window.road,
      p = g.player
    g.time = 19 * 3600
    g.weather = '雨'
    // 夜の死者に起こされない静かな晩で、寝具と荷車だけを調べる。
    g.actors = []
    Object.assign(p, { x: 510.5, y: 1509.5, wet: 50 })
    swap(g)
    for (const kind of ['floor', 'post', 'roof', 'bed'] as const) {
      const { b, error } = preview(g, kind, { ...pos(p), x: 509.5 }, kind === 'post' ? 1 : 0)
      if (error) throw Error(error)
      b.id = uid(g)
      addProp(g, b)
    }
    p.items = kit('工兵', true)
    addProp(g, {
      ...pos(p),
      x: p.x + 1.25,
      id: uid(g),
      name: '荷車',
      kind: 'cart',
      w: 1.4,
      h: 1.4,
      hp: 60,
      items: [],
      stage: 1,
    })
  })
  await page.mouse.wheel(0, -100)
  await frames()
  await frames()
  await page.keyboard.press('e')
  await click('荷車を握る')
  await frames()
  await page.keyboard.press('e')
  await shot('cart')
  const blocked = page.getByRole('button', { name: '休む', exact: true })
  await expect(blocked).toBeDisabled()
  await expect(blocked).toContainText('先に荷車を放す')
  await click('荷車を放す')
  await frames()
  await page.keyboard.press('e')
  await click('うたた寝する')
  await frames()
  await expect(page.locator('#progress')).toContainText('眠っている')
  // 中盤の描画待ちを省き、時刻・天候・消耗はゲームの通常の更新に従う。
  await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    const input = { x: 0, y: 0, run: false, guard: false, push: false, attack: false, aim: g.spawn }
    for (let i = 0; i < 4500 && g.player.rest > 80; i++) step(g, input)
  })
  await frames()
  await expect(page.locator('#progress')).toContainText('眠っている')
  await shot('rest')
  await frames()
  await frames()
  await expect(page.locator('#progress')).toBeEmpty()
  await page.keyboard.press('Tab')
  await frames()
  await shot('wake')
  const { wet, cold, x } = await page.evaluate(() => window.road.player)
  expect(x).toBe(510.5)
  expect(wet).toBeCloseTo(30, 0)
  expect(cold).toBe(0)
  // 雨宿りの途中に、腰袋の松明を数字キーで使う。消したときの煙を足元で確かめる。
  await page.keyboard.press('Tab')
  await page.evaluate(async () => {
    const { registerQuick, stack } = await import('../src/game/items.ts')
    const { uid } = await import('../src/game/model.ts')
    const g = window.road
    const torch = stack(uid(g), 'torch')
    g.player.items.push(torch)
    registerQuick(g, 0, torch.id)
  })
  await page.keyboard.press('e')
  await click('うたた寝する')
  await frames()
  await page.keyboard.press('1')
  await frames()
  await shot('flame')
  await expect(page.locator('#notice')).toHaveText('松明に火を点けた')
  await page.keyboard.press('1')
  // 最初の tick で休息が止まる。起き上がってからも煙は松明を立てた場所にとどまる。
  await frames()
  await frames()
  await shot('smoke')
  const source = await page.evaluate(async () => {
    const { contacts } = await import('../src/game/contacts.ts')
    const g = window.road
    return contacts(g).findLast((t) => t.material === 'smoke')
  })
  expect(source).toMatchObject({ x: 509.94, y: 1509.95, z: 1.26 })
  await expect(page.locator('#progress')).toBeEmpty()
  await expect(page.locator('#autosave')).toHaveText('保存しました', { timeout: 20000 })
  await expect(page.locator('#notice')).toHaveText('松明の火が消えて目が覚めた')
})
