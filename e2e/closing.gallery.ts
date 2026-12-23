import { expect } from '@playwright/test'
import { test, seasoned } from './turn'
import { projection } from '../src/view/projection'
import { screen } from '../src/view/pixels'

test.beforeEach(async ({ page }) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ toggle: true, hints: false })),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await seasoned(page)
})
test('車大工の表戸に荷車を寄せ、戸締まりの前に引き返す', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  // 到着と修理だけを省き、実際にある荷車を町の初期位置から押す。
  await page.evaluate(async () => {
    const { advanceVillage } = await import('../src/game/village.ts')
    const { transfer } = await import('../src/game/items.ts')
    const g = window.road
    g.time = 18 * 3600 + 120
    advanceVillage(g)
    const cart = g.props.find((b) => b.kind === 'cart' && b.x > 1000)!
    Object.assign(g.player, { x: cart.x - 1.25, y: cart.y })
    Object.assign(cart, { stage: 1, hp: 60 })
    transfer(g, 'start-axe', null)
  })
  const inspect = () => page.keyboard.press('e')
  const drive = async (ticks: number, y: number) =>
    page.evaluate(
      async ({ n, dy }) => {
        const { step } = await import('../src/game/simulation.ts')
        const g = window.road
        const input = {
          x: 0,
          y: dy,
          run: false,
          guard: false,
          push: false,
          attack: false,
          aim: g.spawn,
        }
        for (let i = 0; i < n; i++) step(g, input)
        const cart = g.props.find((b) => b.id === g.player.ride)!
        const front = g.props.find(
          (b) => b.kind === 'door' && b.house === 'E-h0' && b.name === '板戸',
        )!
        return { y: cart.y, open: front.open }
      },
      { n: ticks, dy: y },
    )
  const frame = () => page.clock.fastForward(40)
  const shot = async (name: string) => {
    await frame()
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await frame()
  await page.mouse.move(320, 270)
  await page.mouse.wheel(0, -100)
  await frame()
  await inspect()
  await click('荷車を握る')
  const tick = await page.evaluate(() => window.road.tick)
  await drive(120 + ((15 - (tick % 15)) % 15), -1)
  await frame()
  await inspect()
  await click('戸を開ける')
  // 戸が開き切るまで荷車を戸板の前で止め、続けて敷居へ進む。
  await drive(27, -1)
  const stopped = await drive(6, -1)
  expect(stopped.open).toBe(true)
  await shot('approach')
  const waited = await drive(60, 0)
  await shot('threshold')
  const back = await drive(60, 1)
  await shot('reverse')
  expect(waited.open).toBe(true)
  expect(back.y - stopped.y).toBeCloseTo(3.3)
  expect(back.open).toBe(false)
})

test('室内の木箱の脇を通って鍵をかける', async ({ page }, info) => {
  await page.evaluate(async () => {
    const { construct } = await import('../src/game/build.ts')
    const { swap, stack } = await import('../src/game/items.ts')
    const { pos } = await import('../src/game/model.ts')
    const { addProp } = await import('../src/world/space.ts')
    const g = window.road
    const h = g.houses.find((b) => b.id === 'E-h0')!
    swap(g)
    Object.assign(g.player, { x: h.x - 0.5, y: h.y + 1.5 })
    addProp(g, {
      kind: 'bag',
      hp: 1,
      items: [stack('boards', 'plank', 2)],
      id: 'pool',
      name: '置いた荷',
      ...pos(g.player),
      w: 0.35,
      h: 0.35,
    })
    construct(g, 'crate', { x: h.x + 0.5, y: h.y + 1.5, floor: 0 }, 0)
  })
  const walk = async (ticks: number, y = 0) =>
    page.evaluate(
      async ({ n, dy }) => {
        const { step } = await import('../src/game/simulation.ts')
        const { distance } = await import('../src/game/model.ts')
        const g = window.road
        const input = {
          x: 0,
          y: dy,
          run: false,
          guard: false,
          push: false,
          attack: false,
          aim: g.spawn,
        }
        for (let i = 0; i < n; i++) step(g, input)
        const a = g.actors.find((b) => b.id === 'E-resident')!
        return {
          notice: g.notice,
          dist: distance(a, a.home),
          locked: g.props.find((b) => b.id === 'E-resident-door')!.barred,
        }
      },
      { n: ticks, dy: y },
    )
  expect((await walk(180)).notice).toBe('木箱を設置した')
  await walk(36, -1)
  await page.evaluate(() => (window.road.time = 18 * 3600))
  await page.mouse.move(320, 270)
  await page.mouse.wheel(0, -100)
  await walk(78)
  await page.clock.fastForward(40)
  await page.screenshot({ path: info.outputPath('pass.png') })
  const home = await walk(132)
  await page.clock.fastForward(40)
  await page.screenshot({ path: info.outputPath('home.png') })
  expect(home.dist).toBeLessThan(0.1)
  expect(home.locked).toBe(true)
})

test('窓越しには寝具を使わず、部屋に入ってから帰還先にする', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const inspect = async () => {
    await page.clock.fastForward(100)
    await page.keyboard.down('e')
    await page.clock.fastForward(510)
    await page.keyboard.up('e')
    await page.clock.fastForward(50)
  }
  const outside = await page.evaluate(async () => {
    const { construct } = await import('../src/game/build.ts')
    const { stack } = await import('../src/game/items.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { uid } = await import('../src/game/model.ts')
    const { blocked } = await import('../src/world/space.ts')
    const g = window.road
    const h = g.houses.find((b) => b.id === 'A-h3')!
    // 外から窓に寄れ、窓の内側に寝具一つ分の空きがある窓を選ぶ。
    const room = [-0.5, 0, 0.5]
      .flatMap((d) =>
        g.props
          .filter((b) => b.kind === 'window' && b.house === h.id && b.hp > 0)
          .map((b) => {
            const side = Math.abs(b.x - h.x) / h.w > Math.abs(b.y - h.y) / h.h
            const u = side ? Math.sign(h.x - b.x) : 0,
              v = side ? 0 : Math.sign(h.y - b.y)
            const spot = (n: number) => ({
              x: b.x + u * n + (side ? 0 : d),
              y: b.y + v * n + (side ? d : 0),
              floor: 0,
            })
            return {
              win: b,
              turn: side ? 0 : 1,
              at: spot(1.25),
              side: spot(2.4),
              out: { x: b.x - u * 0.45, y: b.y - v * 0.45, floor: 0 },
            }
          }),
      )
      .find((q) => !blocked(g, q.at, 0.92) && !blocked(g, q.side) && !blocked(g, q.out))!
    const { at, side, out, turn } = room
    delete room.win.barred
    Object.assign(g.player, side)
    g.player.items.push(stack(uid(g), 'cloth', 2), stack(uid(g), 'straw'))
    construct(g, 'bed', at, turn)
    const input = { x: 0, y: 0, run: false, guard: false, push: false, attack: false, aim: g.spawn }
    for (let i = 0; i < 180; i++) step(g, input)
    Object.assign(g.player, out)
    return {
      notice: g.notice,
      id: g.props.findLast((b) => b.kind === 'bed' && Math.hypot(b.x - at.x, b.y - at.y) < 0.8)?.id,
      side,
    }
  })
  expect(outside.notice).toBe('寝具を設置した')
  expect(outside.id).toBeDefined()
  await page.mouse.move(280, 190)
  await page.mouse.wheel(0, -100)
  await inspect()
  await page.screenshot({ path: info.outputPath('window.png') })
  await expect(page.getByRole('button', { name: /うたた寝|眠る|帰還先にする/ })).toHaveCount(0)
  await click('窓越しには使えない')
  expect(await page.evaluate(() => !!(window.road.player.rest || window.road.player.bed))).toBe(
    false,
  )
  await page.evaluate((side) => {
    Object.assign(window.road.player, side)
  }, outside.side)
  await inspect()
  await page.screenshot({ path: info.outputPath('inside.png') })
  await click('ここを帰還先にする')
  expect(await page.evaluate(() => window.road.player.bed)).toBe(outside.id)
  await inspect()
  await click('うたた寝する')
  expect(await page.evaluate(() => window.road.player.rest)).toBeGreaterThan(0)
})

test('荷車の脇に木製ドアを建てる前に車輪の余白を確かめる', async ({ page }, info) => {
  const eye = await page.evaluate(async () => {
    const { parkCart } = await import('../tests/parking.ts')
    const { pos } = await import('../src/game/model.ts')
    const { g } = parkCart(window.road)
    return { ...pos(g.player), notice: g.notice }
  })
  expect(eye.notice).toBe('床を設置した')
  await page.mouse.move(560, 360)
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(135)
  await page.keyboard.press('b')
  await page.getByRole('button', { name: /^板戸/ }).click()
  const pr = projection(210, 24)
  const origin = pr.project(eye.x, eye.y, 0)
  const target = pr.project(-0.9, 0, 0)
  const x = Math.round(2 * screen(target.x, origin.x, 320))
  const y = Math.round(2 * screen(target.y, origin.y, 180))
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(135)
  await page.screenshot({ path: info.outputPath('width.png') })
  await expect(page.locator('#prompt')).toContainText('荷車')
  await page.mouse.click(x, y)
  await page.clock.fastForward(135)
  expect(await page.evaluate(() => window.road.notice)).toContain('荷車')
})
