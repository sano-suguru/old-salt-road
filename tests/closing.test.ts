import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { construct } from '../src/game/build'
import { stack, swap, transfer } from '../src/game/items'
import { distance, pos, type Game } from '../src/game/model'
import { door, start, step } from '../src/game/simulation'
import { transport } from '../src/game/transport'
import { advanceVillage } from '../src/game/village'
import { parse } from '../src/save/check'
import { changed, mapVersion } from '../src/world/district'
import { lodging } from '../src/world/shelter'
import { addProp, blocked, cartRadius, gap } from '../src/world/space'

function walk(g: Game, n: number, y = 0) {
  const input = { x: 0, y, run: false, guard: false, push: false, attack: false, aim: g.spawn }
  for (let i = 0; i < n; i++) step(g, input)
}

// 世界全体を使う画面確認とは別に、周囲12 mと本人だけで通勤と開閉を追う。
const full = valley518()
function around(id: string) {
  const owner = full.actors.find((a) => a.id === id)!
  return start(
    structuredClone({
      ...full,
      actors: [owner],
      props: full.props.filter((b) => distance(b, owner) < 12),
    }),
    518,
    '工兵',
  )
}

function town() {
  const g = around('E-resident')
  g.time = 18 * 3600 + 120
  advanceVillage(g)
  const cart = g.props.find((b) => b.kind === 'cart' && b.x > 1000)!
  const gate = g.props.find((b) => b.house === 'E-h0' && b.name === '板戸')!
  Object.assign(g.player, { x: cart.x - 1.25, y: cart.y })
  return { g, cart, gate }
}

test('10B・11A　車大工と主人公が荷車を挟まず、保存後も荷ごと退いてから閉まる', () => {
  const { g, cart, gate } = town()
  Object.assign(cart, { stage: 1, hp: 60 })
  cart.items.push(stack('tools', 'nail', 2))
  transfer(g, 'start-axe', null)
  transport(g, cart)
    .find((o) => o.name.includes('握る'))!
    .start()
  walk(g, 120, -1)
  door(g, gate)
  walk(g, 6, -1)
  expect(gap(cart, gate)).toBeCloseTo(0.62)
  door(g, gate)
  expect(g.notice).toBe('戸口に荷車がある')
  const rev = mapVersion(g, gate)
  walk(g, 60)
  expect(gate.open).toBe(true)
  expect(mapVersion(g, gate)).toBe(rev)
  expect(blocked(g, cart, cartRadius)).toBe(false)
  // 修正前に閉じ込められた保存でも、勝手に開閉せず、手で開けて退ける。
  for (const open of [true, false]) {
    gate.open = open
    const loaded = parse(JSON.stringify(g))
    const panel = loaded.props.find((b) => b.id === gate.id)!
    const pushed = loaded.props.find((b) => b.id === cart.id)!
    expect(panel.open).toBe(open)
    if (!open) door(loaded, panel)
    walk(loaded, 60, 1)
    expect(pushed.y - cart.y).toBeCloseTo(3.3)
    expect(pushed.items).toEqual(cart.items)
    expect(panel.open).toBe(false)
  }
})

test('11A　歩く死者を倒すまで表戸の閉鎖を繰り返さない', () => {
  const { g, gate } = town()
  const stranger = {
    ...pos(gate),
    id: 'stranger',
    name: '歩く死者',
    hp: 30,
    items: [],
    home: pos(gate),
    angle: 0,
  }
  g.actors.push(stranger)
  gate.open = true
  const close = () => {
    for (let i = 0; i < 6; i++) {
      g.tick += 15
      advanceVillage(g)
    }
    return g.noises.filter((n) => n.name === '戸を閉める' && distance(n, gate) < 0.01)
  }
  expect(close()).toHaveLength(0)
  expect(gate.open).toBe(true)
  stranger.hp = 0
  expect(close()).toHaveLength(1)
  expect(gate.open).toBe(false)
})

function furnished(id: string, house: string, side: number) {
  const g = around(id)
  const h = g.houses.find((b) => b.id === house)!
  const a = g.actors.find((b) => b.id === id)!
  const sign = Math.sign(a.work!.y - h.y)
  const at = { x: h.x + side * 0.5, y: h.y + sign * 1.5, floor: 0 }
  Object.assign(g.player, { x: h.x - side * 0.5, y: at.y })
  swap(g)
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
  construct(g, 'crate', at, 0)
  walk(g, 180)
  expect(g.notice).toBe('木箱を設置した')
  const box = g.props.find((b) => b.kind === 'crate' && distance(b, at) < 0.01)!
  walk(g, 36, -sign)
  g.time = 18 * 3600
  return { g, a, box }
}
for (const [id, house] of lodging) {
  test('11A　' + house + ' 木箱の脇を通り、保存後も施錠して翌朝仕事場へ戻る', () => {
    const { g, a, box } = furnished(id, house, house === 'F-h0' ? -1 : 1)
    for (let t = 0; t < 78; t++) {
      walk(g, 1)
      expect(gap(a, box)).toBeGreaterThanOrEqual(0.3)
    }
    const loaded = parse(JSON.stringify(g))
    const b = loaded.actors.find((p) => p.id === id)!
    walk(loaded, 132)
    expect(distance(b, b.home)).toBeLessThan(0.1)
    expect(loaded.props.find((p) => p.id === id + '-door')).toMatchObject({
      barred: true,
      open: false,
    })
    loaded.time = 86400 + 21600
    walk(loaded, 210)
    expect(distance(b, b.work!)).toBeLessThan(0.1)
  })
}
test('11A　通れない補強戸に向かって足踏みせず、遠方でも通り抜けない', () => {
  const { g, a } = furnished('E-resident', 'E-h0', 1)
  const gate = g.props.find((b) => b.house === 'E-h0' && b.name === '板戸')!
  Object.assign(gate, { reinforced: true, barred: true, open: false })
  changed(g, gate)
  walk(g, 200)
  expect(a.moving).toBe(false)
  Object.assign(g.player, g.spawn)
  walk(g, 1)
  expect(distance(a, a.home)).toBeGreaterThan(1)
  Object.assign(g.player, { x: gate.x - 1, y: gate.y + 1 })
  Object.assign(gate, { reinforced: false, barred: false })
  changed(g, gate)
  walk(g, 210)
  expect(distance(a, a.home)).toBeLessThan(0.1)
})
