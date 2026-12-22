import { expect } from '@playwright/test'
import { test } from './turn'

test('09A・10　炉で足元の肉を先に焼き、解体後に肩袋の小刀の残りを読む', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const shoot = (k: string) => page.screenshot({ path: info.outputPath(k + '.png') })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const frame = () => page.clock.fastForward(135)
  const choose = async () => {
    await page.keyboard.down('e')
    for (let i = 0; i < 4; i++) {
      // oxlint-disable-next-line no-await-in-loop
      await frame()
    }
    await page.keyboard.up('e')
  }
  // 作業に至る狩りと運搬だけを省き、火を入れた農家の炉で肉を二か所に分ける。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const { blocked } = await import('../src/world/space.ts')
    const g = window.road,
      p = g.player
    const h = g.props.find((b) => b.kind === 'hearth' && b.house === 'D-h0')!
    const spot = [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ]
      .map(([x, y]) => ({ x: h.x + x! * 1.12, y: h.y + y! * 1.12, floor: 0 }))
      .find((v) => !blocked(g, v))
    if (!spot) throw Error('炉のそばに立てない')
    Object.assign(p, spot)
    h.fuel = g.time + 3600
    p.items.push(stack('fresh', 'raw', 1, g.time), stack('early', 'raw', 1, g.time - 43200 + 300))
    transfer(g, 'early', null)
  })
  await frame()
  await choose()
  const cook = page.getByRole('button', { name: /^焼き肉/ })
  await expect(cook).toBeVisible()
  await shoot('fire')
  await expect(cook).toContainText('足元の生肉')
  await cook.click()
  const wait = async () => {
    // 6秒の待ち時間だけ描画を抜き、通常の入力なしの30 Hzで完了の一歩前まで進める。
    await page.evaluate(async () => {
      const { step } = await import('../src/game/simulation.ts')
      const { work } = await import('../src/game/items.ts')
      const g = window.road
      if (work(g)?.total !== 180) throw Error(g.notice)
      const idle = {
        x: 0,
        y: 0,
        run: false,
        attack: false,
        push: false,
        guard: false,
        aim: { ...g.player },
      }
      for (let i = 0; i < 180 && (work(g)?.left ?? 0) > 1; i++) step(g, idle)
    })
    await frame()
  }
  await wait()
  const kept = await page.evaluate(() =>
    window.road.player.items
      .filter((s) => s.item === 'raw' || s.item === 'roast')
      .map((s) => [s.item, s.id]),
  )
  expect(kept).toEqual([
    ['raw', 'fresh'],
    ['roast', expect.any(String)],
  ])
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road,
      p = g.player
    p.items.push({ ...stack('tool', 'knife'), wear: 6 })
    const hare = g.actors.find((a) => a.name === '兎')!
    Object.assign(hare, { hp: 0, diedAt: g.time, x: p.x + 0.32, y: p.y })
  })
  await frame()
  await choose()
  await page.getByRole('button', { name: /小刀で兎を捌く/ }).click()
  await wait()
  await shoot('knife')
  await expect(page.locator('#notice')).toContainText('小刀　残り5回')
  await expect(page.locator('#prompt')).not.toContainText('兎')
  await choose()
  await expect(page.getByRole('button', { name: /小刀で兎を捌く/ })).toHaveCount(0)
  await expect(cook).toBeVisible()
})
