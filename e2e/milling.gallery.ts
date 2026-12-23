import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('調べている間に水車が止まり、薪が燃え尽きる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true, toggle: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await seasoned(page)
  // 水車周辺の死者を除く。戦闘しながらの粉挽きは tests/flour.ts。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((t) => t.name === '水車')!
    g.actors = []
    b.stage = 1
    Object.assign(g.player, { x: b.x - 1.12, y: b.y + 0.87 })
    g.player.items.push(stack('feed', 'grain', 2))
  })
  const steps = async (n: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  const inspect = () => page.keyboard.press('e')
  await steps(1)
  await inspect()
  await click('穀物2を粉2に挽く · 10分')
  const advance = (ticks: number) =>
    page.evaluate(async (n) => {
      const { step } = await import('../src/game/simulation.ts')
      const g = window.road
      const mill = g.props.find((b) => b.name === '水車')!
      if (!mill.ready) throw Error(g.notice)
      const idle = { x: 0, y: 0, aim: mill, attack: false, push: false, guard: false, run: false }
      for (let i = 0; i < n; i++) step(g, idle)
    }, ticks)
  // 仕上がりの2分弱前まで製品と同じ30 Hzで進める。以降は画面を開いたまま。
  await advance(666)
  await steps(1)
  await inspect()
  const milling = page.getByRole('button', { name: /水車 · あと約/ })
  await expect(milling).toContainText('2分')
  await photo('waiting')
  await steps(4)
  await photo('almost')
  await expect(milling).toContainText('1分')
  // 完成前の12フレームは描画を省く。次の描画に入る前はまだ1分待ち。
  await advance(48)
  await steps(6)
  await photo('finished')
  const take = page.getByRole('button', { name: '粉2を取り出す' })
  await expect(take).toBeVisible()
  await take.click()
  expect(
    await page.evaluate(() => window.road.props.at(-1)?.items.map((s) => [s.item, s.count])),
  ).toEqual([['flour', 2]])
  // 農家の炉の火を使い切る直前に薪を持っている工兵。干し肉も同じ tick に仕上がる。
  await page.evaluate(async () => {
    const { blocked } = await import('../src/world/space.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const oven = g.props.find((t) => t.kind === 'hearth' && t.house === 'D-h0')!
    const from = [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ]
      .map(([x, y]) => ({ x: oven.x + x! * 1.12, y: oven.y + y! * 1.12, floor: 0 }))
      .find((p) => !blocked(g, p))
    if (!from) throw Error('炉のそばに立てない')
    Object.assign(g.player, from)
    g.player.items.push(stack('split', 'wood', 1))
    oven.stage = 8
    oven.ready = g.time
    oven.fuel = g.time + 8
  })
  await steps(1)
  await inspect()
  const stoke = page.getByRole('button', { name: /^薪を足す/ })
  await expect(stoke).toBeVisible()
  await photo('burning')
  const wall = await page
    .getByRole('button', { name: /^木壁を外す/ })
    .first()
    .elementHandle()
  const rect = await stoke.boundingBox()
  if (!rect) throw Error('火を選べない')
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2)
  await page.mouse.down()
  await steps(4)
  await photo('ash')
  await page.mouse.up()
  expect(await wall.evaluate((el) => el.isConnected)).toBe(true)
  await expect(page.getByRole('group', { name: '炉', exact: true })).toBeVisible()
  const outcome = await page.evaluate(async () => {
    const { work } = await import('../src/game/items.ts')
    const g = window.road
    return {
      fuel: g.props.find((t) => t.kind === 'hearth' && t.house === 'D-h0')?.fuel,
      wood: g.player.items.find((s) => s.id === 'split')?.count,
      work: work(g)?.name ?? null,
      menu: document.querySelector('#menu h2')?.textContent,
    }
  })
  console.log(outcome)
  expect(outcome).toEqual({ fuel: 0, wood: 1, work: null, menu: '調べる' })
  await expect(stoke).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^炉に火を起こす/ })).toBeVisible()
  await click('干し肉を取る')
  expect(
    await page.evaluate(() => window.road.player.items.find((t) => t.item === 'meat')?.count),
  ).toBe(1)

  // 消えた最初の tick に確定する。表示の定期更新を待たず、古い操作を拒否する。
  await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    const idle = { x: 0, y: 0, aim: g.player, attack: false, push: false, guard: false, run: false }
    for (let i = 0; i < 10 && g.tick % 10; i++) step(g, idle)
    if (g.tick % 10) throw Error(g.notice)
    const oven = g.props.find((t) => t.kind === 'hearth' && t.house === 'D-h0')!
    oven.fuel = (Math.round(g.time * 5) + 4) / 5
  })
  await inspect()
  await page.clock.fastForward(34)
  await expect(stoke).toBeVisible()
  await stoke.click()
  const early = await page.evaluate(async () => {
    const { work } = await import('../src/game/items.ts')
    const g = window.road
    return {
      step: g.tick % 10,
      fire: g.props.find((t) => t.kind === 'hearth' && t.house === 'D-h0')!.fuel,
      wood: g.player.items.find((s) => s.id === 'split')?.count,
      task: work(g)?.name ?? null,
      notice: g.notice,
    }
  })
  console.log(early)
  expect(early).toMatchObject({
    fire: 0,
    wood: 1,
    task: null,
    notice: expect.stringContaining('選び直'),
  })
  expect(early.step).toBeGreaterThan(0)
  await expect(stoke).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^炉に火を起こす/ })).toBeVisible()
})
