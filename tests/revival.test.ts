import { expect, test } from 'vitest'
import { preview, type Part } from '../src/game/build'
import { stack, swap, transfer } from '../src/game/items'
import { actions } from '../src/game/life'
import { pos, uid, type Game } from '../src/game/model'
import { respawn, start, step, stairs } from './journey'
import { transport } from '../src/game/transport'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { addProp, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './sharedValley'

function walk(g: Game, x = 0, y = 0) {
  step(g, { attack: false, run: false, guard: false, push: false, aim: g.spawn, x, y })
}
function bleed(g: Game) {
  Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  walk(g)
  expect(g.player.hp).toBe(0)
}
const site = (x: number, y: number) => at(2494.5 + x, 516.5 + y)
const bags = (g: Game) => g.props.filter((b) => b.name === '遺された荷' && b.hp > 0)

test('クプファー鉱山の支柱の隙間は、人が抜けられる退路に数えない', () => {
  const g = start(valley518(), 518, '工兵')
  g.actors = []
  swap(g)
  function build(part: Part, x: number, y: number, turn = 0) {
    if (part !== 'bed') Object.assign(g.player, site(x, y))
    const { b, error } = preview(g, part, site(x, y), turn)
    expect(error, part).toBe('')
    b.id = uid(g)
    addProp(g, b)
    return b
  }
  // 東側の2mは高さ45cmの隙間と支柱。西側の1mを残す。
  for (let x = -3; x < 0; x++) {
    for (let y = -1; y < 3; y++) if (x !== -1 || y === -1 || y === 2) build('floor', x, y)
    build('wall', x, -1)
    build('wall', x, 2, 2)
  }
  build('post', -1, -1, 2)
  build('wall', -1, -1, 1)
  build('wall', -1, 2, 1)
  for (const y of [-1, 1, 2]) build('wall', -3, y, 3)
  const west = site(-3, 0)
  Object.assign(g.player, west)
  const bed = build('bed', -2, 0)
  actions(g, bed)
    .find((a) => a.name.includes('帰還先'))!
    .start()
  for (let i = 0; i < 14; i++) walk(g, -1)
  expect(g.player.x).toBeLessThan(2491)
  expect(preview(g, 'door', west, 3).error).toBe('')
  const wall = preview(g, 'wall', west, 3)
  expect(wall.error).toContain('退路')
  // 以前の版で通ってしまった閉じ方を再現する。開始地点で立て直せる。
  addProp(g, { ...wall.b, id: uid(g) })
  bleed(g)
  respawn(g, '従士')
  expect(pos(g.player)).toEqual(g.spawn)
  expect(g.player.bed).toBe(bed.id)
})

test.each([
  {
    direction: '鐘楼の階段を上がる',
    origin: 'D-tower',
    down: true,
    other: 'A-cellar-4',
    otherBelow: false,
  },
  {
    direction: '別の地下室を残して教会へ上がる',
    origin: 'D-tower',
    down: true,
    other: 'A-cellar-4',
    otherBelow: true,
  },
  {
    direction: '酒蔵から地図上で近い搬入口よりも先に直結する酒場へ戻る',
    origin: 'E-cellar-4',
    down: true,
    other: 'E-cellar-6',
    otherBelow: false,
  },
  {
    direction: '酒場から酒蔵へ下りる',
    origin: 'E-cellar-4',
    down: false,
    other: 'E-cellar-6',
    otherBelow: true,
  },
])('$direction。踊り場の遺された荷から剣を取り戻す', ({ origin, down, other, otherBelow }) => {
  let g = start(valley518(), 518, '従士')
  const sword = g.player.items.find((s) => s.item === 'sword')!
  for (const [id, descend] of [
    [origin, down],
    ['F-cellar-6', !down],
    [other, otherBelow],
    [origin, !down],
  ] as const) {
    const entry = g.props.find((b) => b.id === id)!
    Object.assign(g.player, pos(entry))
    if (descend) stairs(g, entry)
    expect(g.player.floor).toBe(descend ? -1 : 0)
    expect(blocked(g, g.player)).toBe(false)
    bleed(g)
    respawn(g, '工兵')
  }
  if (origin === 'D-tower' && !otherBelow) g = parse(JSON.stringify(g))
  const all = bags(g)
  expect(all).toHaveLength(3)
  expect(all.flatMap((b) => b.items).filter((s) => s.id === sword.id)).toHaveLength(1)
  const near = all.at(-1)!
  expect(near.items).toHaveLength(12)
  Object.assign(g.player, pos(near))
  expect(reach(g)).toContain(near)
  transfer(g, sword.id, near)
  expect(g.player.items.some((s) => s.id === sword.id)).toBe(true)
})

test('空荷で水上死した時も舟と積み荷を引き戻し、既存の三袋はその場に残す', () => {
  let g = start(valley518(), 518, '従士')
  for (let i = 0; i < 3; i++) {
    bleed(g)
    respawn(g, '工兵')
  }
  const ids = bags(g).map((b) => b.id)
  for (const s of g.player.items) transfer(g, s.id, null)
  expect(g.player.items).toHaveLength(0)
  const boat = g.props.find((b) => b.kind === 'boat')!
  Object.assign(boat, { stage: 1, hp: 60, items: [stack(uid(g), 'rope')] })
  Object.assign(g.player, pos(boat), { y: boat.y - 1 })
  transport(g, boat)
    .find((a) => a.name.includes('乗る'))!
    .start()
  for (let i = 0; i < 30; i++) walk(g, 0, 1)
  expect(g.player.ride).toBe(boat.id)
  expect(boat.y).toBeGreaterThan(boat.dock!.y + 1.5)
  bleed(g)
  g = parse(JSON.stringify(g))
  const back = g.props.find((b) => b.id === boat.id)!
  expect(pos(back)).toEqual(boat.dock)
  expect(back.items).toEqual(boat.items)
  expect(bags(g).map((b) => b.id)).toEqual(ids)
  // 旧記録でまだ見えない空袋が一つ残る場合も、次の荷で取り除く。
  const empty = bags(g)[2]!
  empty.items = []
  respawn(g, '工兵')
  bleed(g)
  expect(bags(g)).toHaveLength(3)
  expect(
    bags(g)
      .slice(0, 2)
      .map((b) => b.id),
  ).toEqual(ids.slice(0, 2))
  expect(g.props).not.toContain(empty)
})

test.each(['boat', 'cart'] as const)(
  '%sの荷台と遺された荷から元の装備を別々に取り出せる',
  (kind) => {
    const g = start(valley518(), 518, '従士')
    const carrier = g.props.find((b) => b.kind === kind)!
    const boat = kind === 'boat'
    Object.assign(carrier, { stage: 1, hp: 60 })
    const pickup = boat ? at(carrier.x, carrier.y - 1) : at(carrier.x - 1.25, carrier.y)
    Object.assign(g.player, pickup)
    const sword = g.player.items.find((s) => s.item === 'sword')!.id
    const flint = g.player.items.find((s) => s.item === 'flint')!.id
    for (const item of g.player.items)
      if (item.slot === 'hand' || item.slot === 'off') transfer(g, item.id, carrier)
    transport(g, carrier)
      .find((a) => a.name.includes(boat ? '乗る' : '握る'))!
      .start()
    expect(g.player.ride).toBe(carrier.id)
    for (let i = 0; i < 30; i++) walk(g, boat ? 0 : 1, boat ? 1 : 0)
    const death = pos(g.player)
    bleed(g)
    expect(g.player.ride).toBeUndefined()
    const bag = bags(g)[0]!
    expect(pos(bag)).toEqual(boat ? pickup : death)
    respawn(g, '工兵')
    Object.assign(g.player, pos(bag))
    expect(blocked(g, g.player)).toBe(false)
    expect(reach(g)).toContain(bag)
    expect(reach(g)).toContain(carrier)
    transfer(g, flint, bag)
    transfer(g, sword, carrier)
    expect(g.player.items.map((s) => s.id)).toEqual(expect.arrayContaining([sword, flint]))
  },
)
