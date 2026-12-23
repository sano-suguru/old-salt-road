import { expect, test } from 'vitest'
import { maintenance } from '../src/game/build'
import { advanceItems, stack, swap, work } from '../src/game/items'
import { accessible } from '../src/game/inventory'
import { actions } from '../src/game/life'
import { distance, type Game, pos, type Prop, uid } from '../src/game/model'
import { door, start } from './journey'
import { breakPart } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { addProp, barrier, blocked, invalidate, nearby } from '../src/world/space'
import { valley518 } from './sharedValley'

function engineer() {
  const g = start(valley518(), 518, '工兵')
  swap(g)
  return g
}
function repair(g: Game, b: Prop, label: string) {
  expect(blocked(g, g.player), b.id).toBe(false)
  expect(reach(g).includes(b), b.id).toBe(true)
  maintenance(g, b)
    .find((o) => o.name.includes(label))!
    .start()
  expect(work(g)?.total, b.id + ' ' + g.notice).toBe(120)
  for (let i = 0; i < 120; i++) advanceItems(g, false)
  expect(g.notice, b.id).toContain('できた')
}

function rebuild(g: Game, b: Prop) {
  const id = b.id
  breakPart(g, b, b.hp)
  const salvage = nearby(g, b, 0).find((p) => p.kind === 'bag' && p.items[0]?.item === 'plank')!
  expect(accessible(g, salvage), id).toBe(true)
  const wall = b.kind === 'wall'
  const supply: Prop = {
    ...pos(g.player),
    kind: 'bag',
    name: '置いた荷',
    id: uid(g),
    w: 0.4,
    h: 0.4,
    hp: 1,
    items: [stack(uid(g), 'plank', wall ? 2 : 1)],
  }
  if (wall) supply.items.push(stack(uid(g), 'nail', 4))
  addProp(g, supply)
  repair(g, b, wall ? '木壁を建て直す' : '板戸を新しく付ける')
  expect(b.hp).toBe(wall ? 60 : 40)
  expect(b.id).not.toBe(id)
  expect(g.props.includes(salvage)).toBe(false)
  expect(g.props.includes(supply)).toBe(false)
}

test('教会と農家で外したドアはロード後も再設置でき、破壊したドアは新規に作成する', () => {
  let g = engineer()
  const bar = g.props.find((p) => p.id === 'D-bar')!
  Object.assign(g.player, pos(bar))
  actions(g, bar)[0]!.start()
  for (const id of ['D-hatch', 'D-h0-0']) {
    const b = g.props.find((p) => p.id === id)!
    Object.assign(g.player, pos(b), { y: b.y + 1.1 })
    if (b.open) door(g, b)
    breakPart(g, b, 7)
    repair(g, b, 'を外す')
    expect(b.hp).toBe(0)
    g = parse(JSON.stringify(g))
    const frame = g.props.find((p) => p.id === id)!
    repair(g, frame, '元の枠に戻す')
    expect(frame).toMatchObject({ id, hp: 33, open: false, barred: false })
    expect(nearby(g, frame, 0).some((p) => p.kind === 'bag')).toBe(false)
    rebuild(g, frame)
    door(g, frame)
    expect(frame.open).toBe(true)
  }
})

test('石柱の端、枠にはみ出す石壁、別の戸や途中で置かれた荷物は戸板で埋めない', () => {
  const g = engineer()
  const b = g.props.find((p) => p.id === 'D-hatch')!
  const side = g.props.find((p) => p.id === 'D-hatch-side-601.5')!
  Object.assign(g.player, pos(b), { y: b.y + 1.1 })
  delete b.barred
  repair(g, b, 'を外す')
  const restore = () =>
    maintenance(g, b)
      .find((o) => o.name.includes('元の枠に戻す'))!
      .start()
  side.name = '石柱'
  restore()
  expect(work(g)).toBeUndefined()
  side.name = '石壁'
  side.x += 0.05
  restore()
  expect(work(g)).toBeUndefined()
  side.x = 601.5
  const second = { ...b, id: uid(g), hp: 40, open: true }
  addProp(g, second)
  restore()
  expect(work(g)).toBeUndefined()
  second.hp = 0
  restore()
  expect(work(g)?.total).toBe(120)
  addProp(g, {
    ...pos(b),
    id: uid(g),
    name: '置いた荷',
    kind: 'bag',
    w: 0.4,
    h: 0.4,
    hp: 1,
    items: [stack(uid(g), 'nail')],
  })
  for (let i = 0; i < 120; i++) advanceItems(g, false)
  expect(g.notice).toContain('戸口が塞がっている')
  expect(b.hp).toBe(0)
  expect(nearby(g, b, 0).filter((p) => p.kind === 'bag')).toHaveLength(2)
})

test('内室の仕切りと外壁を両方建て直せる。教会の雨樋と水車小屋の堰もそのまま残る', () => {
  const g = engineer()
  g.actors = []
  g.player.items = g.player.items.filter((s) => s.item !== 'nail')
  const part = (id: string) => g.props.find((p) => p.id === id)!
  for (const zone of ['A', 'E', 'F'])
    for (const s of [-1, 1]) {
      const arm = part(zone + '-resident-' + s + '-0')
      const wall = nearby(g, arm, 0.45).find((p) => p.kind === 'wall' && p.h > p.w)!
      const side = Math.sign(wall.x - arm.x)
      Object.assign(g.player, pos(arm), { x: arm.x - side * 0.25, y: arm.y - s * 0.84 })
      rebuild(g, arm)
      Object.assign(g.player, pos(wall), { x: wall.x + side })
      rebuild(g, wall)
    }
  for (const id of ['D-h3-29', 'D-h3-30']) {
    const b = part(id)
    Object.assign(g.player, pos(b), { y: b.y - 1 })
    rebuild(g, b)
  }
  const weir = part('D-lane-weir')
  // 家具を片付け、壁の向こうの堰だけが残る状態で比べる。
  g.props = g.props.filter((p) => p.house !== 'D-h6' || p.kind !== 'crate')
  invalidate(g)
  const mill = g.props
    .filter((p) => p.house === 'D-h6' && p.kind === 'wall')
    .toSorted((a, b) => distance(a, weir) - distance(b, weir))[0]!
  Object.assign(g.player, pos(mill), { x: mill.x + 1 })
  breakPart(g, mill, mill.hp)
  expect(barrier(g, g.player, mill)).toBe(part('D-lane-weir'))
  const inside = { ...pos(g.player) }
  Object.assign(g.player, { x: mill.x - 1, y: mill.y + 0.75 })
  expect(reach(g).includes(mill)).toBe(false)
  Object.assign(g.player, inside)
  rebuild(g, mill)
  expect(barrier(g, g.player, mill, 'sight')).toBe(mill)
})
