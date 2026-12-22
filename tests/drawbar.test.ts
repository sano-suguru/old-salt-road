import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { type Game, type Prop, pos, distance } from '../src/game/model'
import { stack, swap, transfer } from '../src/game/items'
import { transferPlan } from '../src/game/inventory'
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

test('10B　荷車を引いても徒歩と同じ間隔で止まり、押し返されても離れられる', () => {
  const { g, b } = prepare('cart')
  const p = g.player
  const horse = g.actors.find((a) => a.name === '渡守の馬')!
  Object.assign(horse, { x: p.x - 0.82, y: p.y })
  const origin = pos(b)
  const foot = structuredClone(g)
  for (let i = 0; i < 15; i++) walk(foot, -1, 0)
  expect(distance(foot.player, horse)).toBeGreaterThanOrEqual(0.55)
  act(g, b, '荷車を握る')
  for (let i = 0; i < 15; i++) walk(g, -1, 0)
  expect(distance(horse, p)).toBeCloseTo(0.6)
  expect(distance(b, origin)).toBeCloseTo(0.22)
  expect(g.notice).toContain('誰か')
  expect(p.moving).toBe(false)
  expect(g.noises.some((n) => n.name === '車輪の軋み')).toBe(false)
  const paused = pos(b)
  // 別の体が間合いに踏み込む。近づけないが、離れる入力まで止めない。
  horse.x = p.x - 0.35
  walk(g, -1, 0)
  expect(pos(b)).toEqual(paused)
  walk(g, 1, 0)
  expect(distance(p, horse)).toBeCloseTo(0.405)
  expect(distance(b, p)).toBeCloseTo(1.25)
  walk(g, 1, 0, true)
  expect(p.ride).toBeUndefined()
  transfer(g, 'cargo', b)
  expect(parse(JSON.stringify(g)).player.items.find((i) => i.id === 'cargo')?.count).toBe(3)
})

test('10B　押し手が斜めに人をかすめた後、進路が空けば走行を再開する', () => {
  const { g, b } = prepare('cart')
  const p = g.player
  const walker = g.actors.find((a) => a.name === '歩く死者')!
  Object.assign(walker, { x: p.x - 0.46, y: p.y - 0.46, stun: 20 })
  act(g, b, '荷車を握る')
  for (let i = 0; i < 4; i++) walk(g, -1, -1)
  expect(distance(p, walker)).toBeGreaterThanOrEqual(0.55)
  const held = pos(b)
  walker.y -= 1
  walk(g, -1, -1)
  expect(distance(b, held)).toBeCloseTo(0.055)
  expect(distance(b, p)).toBeCloseTo(1.25)
})

test('10B　近づく死者にぶつかる前に後退を止め、手を放せば押し返せる', () => {
  const { g, b } = prepare('cart')
  const p = g.player
  const walker = g.actors.find((a) => a.name === '歩く死者')!
  const from = { ...pos(p), x: p.x - 1.75 }
  Object.assign(walker, from, {
    home: from,
    angle: 0,
    combat: { quarry: p.id },
    target: pos(p),
    search: 150,
  })
  g.actors = [walker]
  act(g, b, '荷車を握る')
  for (let i = 0; i < 24; i++) walk(g, -1, 0)
  expect(walker.x).toBeGreaterThan(from.x)
  const spacing = distance(p, walker)
  expect(spacing).toBeGreaterThanOrEqual(0.55)
  expect(spacing).toBeLessThan(0.61)
  const end = pos(b)
  walk(g, 0, 0, true)
  expect(p.ride).toBeUndefined()
  step(g, { aim: pos(walker), x: 0, y: 0, attack: false, guard: false, run: false, push: true })
  expect(distance(p, walker)).toBeGreaterThan(spacing)
  expect(pos(b)).toEqual(end)
})

test('10B　桟橋から離れても、岸に置いた荷は1.5 mの範囲で手持ちにだけ戻せる', () => {
  const { g, b } = prepare('boat')
  const dock = landing(g, b)!
  const p = g.player
  Object.assign(p, { ...dock, x: dock.x + 4 })
  expect(blocked(g, p)).toBe(false)
  transfer(g, 'start-bread', null)
  const bag = g.props.find((t) => t.items.some((s) => s.id === 'start-bread'))!
  for (let i = 0; i < 54; i++) walk(g, -1, 0)
  act(g, b, '舟に乗る')
  for (let i = 0; i < 40; i++) walk(g, 1, 0)
  expect(landing(g, b)).toBeUndefined()
  expect(reach(g)).toContain(bag)
  expect(transferPlan(g, 'cargo', b).error).toContain('接岸')
  expect(transferPlan(g, 'start-bread', bag).error).toBe('')
  for (let i = 0; i < 9; i++) walk(g, 0, 1)
  expect(gap(p, bag)).toBeGreaterThan(1.5)
  expect(reach(g)).not.toContain(bag)
  transfer(g, 'start-bread', bag)
  expect(bag.items[0]?.id).toBe('start-bread')
  for (let i = 0; i < 9; i++) walk(g, 0, -1)
  transfer(g, 'start-bread', bag)
  expect(p.items.some((s) => s.id === 'start-bread')).toBe(true)
  transfer(g, 'start-bread', b)
  expect(g.notice).toContain('接岸')
  expect(transferPlan(g, 'start-bread', null).error).toContain('桟橋')
  for (let i = 0; i < 40; i++) walk(g, -1, 0)
  expect(landing(g, b)).toBeDefined()
  transfer(g, 'start-bread', b)
  expect(b.items.map((s) => s.id)).toEqual(['cargo', 'start-bread'])
  act(g, b, '桟橋に降りる')
  transfer(g, 'start-bread', b)
  expect(p.items.filter((s) => s.id === 'start-bread')).toHaveLength(1)
})

test('10B　離岸中は荷車の荷にも触れず、接岸して積み替えたら車輪で運べる', () => {
  const { g, b } = prepare('boat')
  const dock = landing(g, b)!
  const cart = g.props.find((t) => t.kind === 'cart')!
  Object.assign(cart, { stage: 1, hp: 60, items: [stack('twine', 'rope')] })
  const shore = { ...dock, x: dock.x + 1.25, y: dock.y - 0.3 }
  relocate(g, cart, shore)
  act(g, b, '舟に乗る')
  for (let i = 0; i < 8; i++) walk(g, 0, 1)
  expect(landing(g, b)).toBeUndefined()
  expect(reach(g)).toContain(cart)
  expect(transferPlan(g, 'twine', cart).error).toContain('接岸')
  transfer(g, 'twine', cart)
  transfer(g, 'start-bread', cart)
  expect(cart.items.map((s) => s.id)).toEqual(['twine'])
  for (let i = 0; i < 8; i++) walk(g, 0, -1)
  expect(landing(g, b)).toBeDefined()
  transfer(g, 'twine', cart)
  transfer(g, 'twine', b)
  transfer(g, 'cargo', b)
  transfer(g, 'cargo', cart)
  expect(b.items.map((s) => s.id)).toEqual(['twine'])
  expect(cart.items.map((s) => s.id)).toEqual(['cargo'])
  act(g, b, '桟橋に降りる')
  act(g, cart, '荷車を握る')
  for (let i = 0; i < 60; i++) walk(g, 0, -1)
  expect(distance(shore, cart)).toBeCloseTo(3.3)
  for (let i = 0; i < 60; i++) walk(g, 0, 1)
  expect(distance(shore, cart)).toBeCloseTo(0)
  walk(g, 0, 0, true)
  transfer(g, 'cargo', cart)
  expect(g.player.items.find((s) => s.id === 'cargo')?.count).toBe(3)
  expect(cart.items).toHaveLength(0)
})
