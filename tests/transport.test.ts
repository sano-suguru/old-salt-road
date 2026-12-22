import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { advanceItems, stack, transfer } from '../src/game/items'
import { distance, pos, type Game, type Prop } from '../src/game/model'
import { drive, transport, wreck } from '../src/game/transport'
import { parse } from '../src/save/store'
import { savedVillage } from './saveFixture'

function act(g: Game, b: Prop, part: string) {
  const action = transport(g, b).find((a) => a.name.includes(part))
  expect(action).toBeDefined()
  action!.start()
}
function move(g: Game, ticks: number, x: number, y: number) {
  for (let i = 0; i < ticks; i++) {
    g.tick++
    drive(g, x, y, false)
  }
}

test('石橋村で荷車を直し、狭い隙間から後退する。手を放しても荷が残る', () => {
  const g = { ...savedVillage(), ...valley518() }
  const cart = g.props.find((b) => b.kind === 'cart')!
  Object.assign(g.player, pos(cart), { x: cart.x - 1.25 })
  g.player.items = [{ ...stack('hammer', 'mallet'), slot: 'back' }]
  cart.items = [
    stack('wheel', 'wheel'),
    stack('planks', 'plank', 2),
    stack('nails', 'nail', 4),
    stack('loaf', 'bread'),
  ]
  act(g, cart, '直す')
  for (let i = 0; i < 359; i++) advanceItems(g, false)
  expect(cart.items).toHaveLength(4)
  advanceItems(g, false)
  expect(cart.hp).toBe(60)
  expect(cart.items.map((s) => s.item)).toEqual(['bread'])
  act(g, cart, '握る')
  const origin = pos(cart)
  move(g, 30, 1, 0)
  expect(distance(origin, cart)).toBeCloseTo(1.65)
  const wall = {
    ...pos(cart),
    x: cart.x + 1.2,
    id: 'post',
    kind: 'post' as const,
    name: '支柱',
    hp: 60,
    items: [],
    w: 0.3,
    h: 0.3,
  }
  g.props.push(wall)
  move(g, 30, 1, 0)
  expect(distance(wall, cart)).toBeGreaterThanOrEqual(1.05)
  move(g, 30, -1, 0)
  expect(distance(wall, cart)).toBeGreaterThan(2.5)
  drive(g, 1, 0, true)
  expect(g.player.ride).toBeUndefined()
  expect(cart.items[0]!.id).toBe('loaf')
})

test('町から葦原へ。流木、航行中の再読込、閉じた水門、二艘の接岸と積み降ろし', () => {
  let g = { ...savedVillage(), ...valley518() }
  let boat = g.props.find((b) => b.kind === 'boat')!
  Object.assign(g.player, pos(boat), { y: boat.y - 1 })
  g.player.items.push(stack('tool', 'mallet'))
  boat.items = [stack('planks', 'plank', 2), stack('rope', 'rope'), stack('sack', 'grain', 7)]
  act(g, boat, '直す')
  for (let i = 0; i < 300; i++) advanceItems(g, false)
  expect(boat.hp).toBe(60)
  act(g, boat, '乗る')
  expect(g.player.ride).toBe(boat.id)
  move(g, 35, 0, 1)
  move(g, 3100, 1, 0)
  expect(boat.hp).toBe(50)
  transfer(g, 'sack', boat)
  expect(boat.items).toHaveLength(1)
  act(g, boat, '降りる')
  expect(g.player.ride).toBe(boat.id)
  g = parse(JSON.stringify(g))
  boat = g.props.find((b) => b.id === g.player.ride)!
  move(g, 6500, 1, 0)
  expect(boat.hp).toBe(30)
  const gate = g.props.find((t) => t.name === '堤ハンドル')!
  expect(boat.x).toBeLessThan(gate.x)
  gate.open = true
  const other = g.props.find((b) => b.kind === 'boat' && b !== boat)!
  move(g, Math.round((other.x - boat.x - 2.6) * 10), 1, 0)
  move(g, 35, 0, -1)
  act(g, boat, '降りる')
  expect(g.player.ride).toBeUndefined()
  transfer(g, 'sack', boat)
  expect(g.player.items.find((s) => s.id === 'sack')?.count).toBe(7)
})

test('浸水しても手漕ぎで戻れる。水上死亡時には荷を積んだまま桟橋へ戻る', () => {
  const g = { ...savedVillage(), ...valley518() }
  const boat = g.props.find((b) => b.kind === 'boat')!
  Object.assign(g.player, pos(boat), { y: boat.y - 1 })
  boat.stage = 1
  boat.hp = 0
  boat.items = [stack('fish', 'fish')]
  act(g, boat, '乗る')
  const from = pos(boat)
  move(g, 30, 0, 1)
  expect(distance(from, boat)).toBeCloseTo(0.75)
  move(g, 500, 1, 0)
  const land = wreck(g)
  expect(land.y).toBeLessThan(1614)
  expect(distance(boat, boat.dock!)).toBe(0)
  expect(boat.items).toHaveLength(1)
})

test('離岸した最初の一歩から積み降ろしを止め、水面に荷を置かない', () => {
  const g = { ...savedVillage(), ...valley518() }
  const b = g.props.find((a) => a.kind === 'boat')!
  Object.assign(g.player, pos(b), { y: b.y - 1 })
  b.stage = 1
  b.hp = 60
  b.items = [stack('drift', 'rope')]
  act(g, b, '乗る')
  const id = g.player.items.find((s) => s.item === 'flint')!.id
  const serial = g.serial
  transfer(g, id, null)
  expect(g.notice).toContain('桟橋')
  move(g, 8, 0, 1)
  expect(distance(b, b.dock!)).toBeLessThan(1.5)
  transfer(g, 'drift', b)
  transfer(g, id, b)
  transfer(g, id, null)
  expect(g.serial).toBe(serial)
  expect(g.player.items.some((s) => s.id === id)).toBe(true)
  expect(b.items.map((s) => s.id)).toEqual(['drift'])
  move(g, 8, 0, -1)
  transfer(g, id, b)
  expect(b.items.map((s) => s.id)).toEqual(['drift', id])
})

for (const [name, kind, logs, slots] of [
  ['荷車', 'cart', 12, 16],
  ['川舟', 'boat', 20, 24],
] as const) {
  test('10B　' + name + 'の重量と枠の上限を受け渡し・読込の両方で守る', () => {
    // 丸太は1本5 kg。革袋は軽いので枠数だけを調べる。
    const g = savedVillage()
    const b = g.props[0]!
    Object.assign(b, { kind, name })
    if (kind === 'boat') g.props.push({ ...b, id: 'pier', kind: 'sign', name: '桟橋', items: [] })
    for (const [item, n, message] of [
      ['log', logs, '上限'],
      ['flask', slots, '空きがない'],
    ] as const) {
      b.items = Array.from({ length: n }, (_, i) => stack('load-' + i, item))
      expect(parse(JSON.stringify(g))).toEqual(g)
      transfer(g, 'start-flint', b)
      expect(g.notice).toContain(message)
      expect(b.items).toHaveLength(n)
      expect(g.player.items.some((s) => s.id === 'start-flint')).toBe(true)
      b.items.push(stack('over', 'flint'))
      expect(() => parse(JSON.stringify(g))).toThrow(/積載量/)
    }
  })
}
