import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { type Game, type Prop, pos, distance } from '../src/game/model'
import { stack, swap, transfer } from '../src/game/items'
import { addProp, blocked, gap, relocate } from '../src/world/space'
import { start, step } from '../src/game/simulation'
import { transport } from '../src/game/transport'
import { landing } from '../src/game/dock'
import { reach, choices } from '../src/ui/interact'
import { parse } from '../src/save/check'

function prepare(kind: 'cart' | 'boat') {
  const g = start(valley518(), 518, '修道騎士')
  const b = g.props.find((t) => t.kind === kind)!
  Object.assign(g.player, {
    x: b.x - (kind === 'cart' ? 1.25 : 0),
    y: b.y - (kind === 'boat' ? 1 : 0),
  })
  swap(g)
  b.stage = 1
  b.hp = 60
  b.items.push(stack('cargo', 'grain', 3))
  return { g, b }
}
function act(g: Game, b: Prop, name: string) {
  expect(reach(g)).toContain(b)
  const action = choices(g, b, () => {}).find((o) => o.name === name)
  expect(action, name).toBeDefined()
  action!.start()
}
function walk(g: Game, x: number, y: number, push = false) {
  step(g, { x, y, push, attack: false, guard: false, run: false, aim: g.player })
}

test('手放した荷車を支点に90度回して保存。握ると向きが戻らず、後退してSpaceで放せる', () => {
  const { g, b } = prepare('cart')
  const center = pos(b)
  act(g, b, '荷車を回す')
  expect(pos(b)).toEqual(center)
  expect(g.player.ride).toBeUndefined()
  expect(b.angle).toBeCloseTo(Math.PI / 2)
  const restored = parse(JSON.stringify(g))
  const cart = restored.props.find((c) => c.id === b.id)!
  const hand = pos(restored.player)
  act(restored, cart, '荷車を握る')
  expect(cart.angle).toBeCloseTo(Math.PI / 2)
  expect(pos(restored.player)).toEqual(hand)
  expect(restored.player.ride).toBe(cart.id)
  for (let i = 0; i < 30; i++) walk(restored, 0, -1)
  expect(cart.y).toBeCloseTo(center.y - 1.65)
  const final = pos(cart)
  walk(restored, 0, -1, true)
  expect(pos(cart)).toEqual(final)
  expect(restored.player.ride).toBeUndefined()
  expect(cart.items).toEqual(b.items)
})

test('回転の途中を塞ぐ柱と、握れない車輪。確定まで持ち手や車体を動かさない', () => {
  const { g, b } = prepare('cart')
  const p = pos(g.player)
  const post: Prop = {
    ...pos(b),
    x: b.x - 0.89,
    y: b.y - 0.89,
    id: 'pole',
    name: '柱',
    w: 0.18,
    h: 0.18,
    hp: 60,
    items: [],
    kind: 'post',
  }
  addProp(g, post)
  const angle = b.angle
  act(g, b, '荷車を回す')
  expect(g.notice).toContain('空間')
  expect(b.angle).toBe(angle)
  expect(pos(g.player)).toEqual(p)
  post.hp = 0
  act(g, b, '荷車を握る')
  act(g, b, '荷車を回す')
  expect(g.player.ride).toBe(b.id)
  b.hp = 0
  const here = pos(g.player)
  walk(g, 1, 0)
  expect(g.player.ride).toBeUndefined()
  expect(pos(g.player)).toEqual(here)
  expect(blocked(g, g.player)).toBe(false)
  transfer(g, 'cargo', b)
  expect(g.player.items.filter((s) => s.id === 'cargo')).toHaveLength(1)
})

test('傍らの舟が接岸していても、水上から桟橋の荷を引き寄せたり置いたりできない', () => {
  const { g, b } = prepare('boat')
  const other = g.props.find((t) => t.kind === 'boat' && t !== b)!
  other.stage = 1
  other.items.push(stack('salvage', 'rope'))
  act(g, b, '舟に乗る')
  const initial = pos(b)
  for (let i = 0; i < 12; i++) walk(g, 0, 1)
  relocate(g, other, initial)
  expect(landing(g, b)).toBeUndefined()
  expect(landing(g, other)).toBeDefined()
  expect(gap(g.player, other)).toBeLessThan(1.5)
  expect(reach(g)).toContain(other)
  transfer(g, 'salvage', other)
  expect(g.notice).toContain('接岸')
  transfer(g, 'start-flint', other)
  expect(other.items.map((s) => s.id)).toEqual(['salvage'])
  expect(g.player.items.some((s) => s.id === 'start-flint')).toBe(true)
  expect(g.player.items.some((s) => s.id === 'salvage')).toBe(false)
  expect(b.items.map((s) => s.id)).toEqual(['cargo'])
  // 桟橋に二艘を横付けする。乗員が自分の持ち物を介して渡せる。
  relocate(g, other, { ...initial, x: initial.x + 2.5 })
  for (let i = 0; i < 12; i++) walk(g, 0, -1)
  expect(landing(g, b)).toBeDefined()
  expect(landing(g, other)).toBeDefined()
  expect(reach(g)).toContain(other)
  transfer(g, 'salvage', other)
  expect(g.player.items.some((s) => s.id === 'salvage')).toBe(true)
  transfer(g, 'salvage', b)
  expect(other.items).toHaveLength(0)
  expect(b.items.map((s) => s.id)).toEqual(['cargo', 'salvage'])
})

test('桟橋の降り場が占有されているときは船内に留まり、空けば荷を保って上陸できる', () => {
  const { g, b } = prepare('boat')
  const land = landing(g, b)!
  act(g, b, '舟に乗る')
  const actor = g.actors.find((a) => a.name === '渡守')!
  Object.assign(actor, land)
  act(g, b, '桟橋に降りる')
  expect(g.player.ride).toBe(b.id)
  expect(distance(g.player, b)).toBe(0)
  actor.x += 1
  act(g, b, '桟橋に降りる')
  expect(g.player.ride).toBeUndefined()
  expect(pos(g.player)).toEqual(land)
  expect(blocked(g, g.player)).toBe(false)
  transfer(g, 'cargo', b)
  expect(g.player.items.some((s) => s.id === 'cargo')).toBe(true)
})

test('操作候補を選んでから1.5mを超えたら回転しない', () => {
  const { g, b } = prepare('cart')
  const turn = transport(g, b).find((a) => a.name === '荷車を回す')!
  g.player.x = b.x - b.w / 2 - 1.51
  const angle = b.angle
  turn.start()
  expect(b.angle).toBe(angle)
  expect(g.notice).toContain('離れている')
})
