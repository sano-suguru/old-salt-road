import { expect, test } from 'vitest'
import { stack, transfer, mass, use, registerQuick, useQuick, quickItem } from '../src/game/items'
import { supplyNote } from '../src/ui/supplies'
import { transferPlan } from '../src/game/inventory'
import type { Game } from '../src/game/model'
import { step, respawn } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { savedVillage } from './saveFixture'

const read = (g: Game) => parse(JSON.stringify(g))
function provisions() {
  const g = savedVillage()
  g.quick = ['flask', 'bread', 'clean', 'bandage']
  const b = g.props[0]!
  b.items = [
    { ...stack('mixed', 'bread', 3), expires: [g.time - 1, g.time + 300, g.time + 500] },
    { ...stack('spent', 'knife'), wear: 7 },
    { ...stack('sharp', 'knife'), wear: 36 },
    { ...stack('stream', 'flask'), dirty: true, water: 2 },
    { ...stack('spring', 'flask'), water: 4 },
    ...Array.from({ length: 120 }, (_, i) => stack('salt-' + i, 'meat', 3, g.time - i * 10)),
  ]
  return g
}
const all = (g: Game) => [g.player, ...g.props].flatMap((o) => o.items)
const deadlines = (g: Game) =>
  all(g)
    .flatMap((s) => s.expires ?? [])
    .toSorted((a, b) => a - b)
test('09A・23　傷んだ食べ物を残して一食ずつ分け、往復・読込後も最古の一食だけを使う', () => {
  const g = provisions()
  const before = deadlines(g)
  const b = g.props[0]!
  const weight = mass(g.player.items)
  const state = structuredClone(g)
  const plan = transferPlan(g, 'mixed', b, 1, true)
  expect(g).toEqual(state)
  expect(plan.carrying!.find((s) => s.item === 'bread')!.expires).toEqual([
    g.time + 300,
    g.time + 48 * 3600,
  ])
  transfer(g, 'mixed', b, 1, true)
  expect(mass(g.player.items)).toBe(weight + 300)
  expect(b.items[0]!.expires).toEqual([g.time - 1, g.time + 500])
  expect(deadlines(read(g))).toEqual(before)
  transfer(g, 'start-bread', b, 1, true)
  expect(mass(g.player.items)).toBe(weight)
  expect(b.items[0]!.expires).toEqual([g.time - 1, g.time + 300, g.time + 500])
  transfer(g, 'mixed', b, 2, true)
  const next = read(g)
  expect(deadlines(next)).toEqual(before)
  use(next, 'start-bread')
  expect(next.player.items.find((s) => s.id === 'start-bread')!.expires).toEqual([
    g.time + 500,
    g.time + 48 * 3600,
  ])
  expect(next.props[0]!.items[0]!.expires).toEqual([g.time - 1])
  expect(next.player.food).toBe(85)
})
test('06A　分割する直前に期限が切れたら傷んだ分を勝手に動かさない', () => {
  const g = provisions()
  const b = g.props[0]!
  expect(transferPlan(g, 'mixed', b, 2, true).error).toBe('')
  g.time += 300
  const old = structuredClone(g)
  transfer(g, 'mixed', b, 2, true)
  expect(g.props).toEqual(old.props)
  expect(g.player).toEqual(old.player)
  expect(g.serial).toBe(old.serial)
  expect(g.notice).toContain('期限')
  // Shift移動は、従来通り傷んだ分も全て運べる。
  transfer(g, 'mixed', b)
  expect(
    read(g)
      .player.items.filter((s) => s.item === 'bread')
      .map((s) => s.count),
  ).toEqual([3, 1])
})
test('10　空き枠・重量の境界を1食で往復し、満杯なら整理した分だけ移す', () => {
  const g = provisions()
  const b = g.props[0]!
  // 従士の初期荷物10.50 kgに鎖帷子2、鍋、枝1本を足す。
  const held = g.player.items
  const load = 26000 - mass(held) - 300
  expect(load).toBe(15200)
  held.push(
    stack('mail1', 'mail'),
    stack('mail2', 'mail'),
    stack('full', 'pot'),
    stack('half', 'branch'),
  )
  expect(mass(held)).toBe(25700)
  expect(transferPlan(g, 'mixed', b, 2, true).error).toContain('26 kg')
  transfer(g, 'mixed', b, 1, true)
  expect(mass(g.player.items)).toBe(26000)
  const copy = read(g)
  transfer(g, 'spent', b)
  expect(g.player.items).toEqual(copy.player.items)
  transfer(g, 'mail1', b)
  transfer(g, 'spent', b)
  expect(transferPlan(g, 'sharp', b).error).toContain('袋に空きがない')
  expect(read(g).props[0]!.items.some((s) => s.id === 'sharp')).toBe(true)
})
test('06・11・23　同じ道具の二本目を登録。保存と四度の死亡袋統合の後も別の一本を抜かない', () => {
  const g = provisions()
  const b = g.props[0]!
  for (const id of ['spent', 'sharp', 'stream', 'spring']) transfer(g, id, b)
  useQuick(g, 0)
  useQuick(g, 0)
  expect(g.player.items.find((s) => s.id === 'spring')!.water).toBe(3)
  expect(g.player.items.find((s) => s.id === 'stream')!.water).toBe(2)
  registerQuick(g, 3, 'sharp')
  const next = read(g)
  useQuick(next, 3)
  expect(next.player.items.find((s) => s.slot === 'hand')!.id).toBe('sharp')
  const before = deadlines(next)
  for (let i = 0; i < 4; i++) {
    Object.assign(next.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    step(next, { aim: g.spawn, x: 0, y: 0, run: false, attack: false, guard: false, push: false })
    respawn(next, '工兵')
    expect(next.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  }
  const replay = read(next)
  const bags = replay.props.filter((p) => p.name === '死亡袋' && p.hp)
  expect(bags).toHaveLength(3)
  const loot = bags.find((a) => a.items.some((s) => s.id === 'sharp'))!
  Object.assign(replay.player, { x: loot.x, y: loot.y })
  transfer(replay, 'spent', loot)
  useQuick(replay, 3)
  expect(replay.player.items.some((s) => s.slot === 'hand')).toBe(false)
  transfer(replay, 'sharp', loot)
  useQuick(replay, 3)
  expect(replay.player.items.find((s) => s.slot === 'hand')!.id).toBe('sharp')
  expect(deadlines(read(replay))).toEqual(before)
  expect(new Set(all(replay).map((s) => s.id)).size).toBe(all(replay).length)
})

test('11B　12枠の木箱は同じ束に収まる分だけ預けられる。拒否しても品と通番を保つ', () => {
  const g = provisions()
  const b = g.props[0]!
  b.kind = 'crate'
  b.items.length = 12
  const expired = deadlines(g)
  transfer(g, 'mixed', b, 1, true)
  const before = read(g)
  transfer(g, 'start-clean', b)
  expect(g.notice).toContain('木箱に空きがない')
  expect(g.serial).toBe(before.serial)
  expect(g.player.items).toEqual(before.player.items)
  expect(b.items).toEqual(before.props[0]!.items)
  transfer(g, 'start-bread', b, 1, true)
  expect(b.items).toHaveLength(12)
  expect(b.items[0]!.count).toBe(3)
  expect(deadlines(read(g))).toEqual(expired)
})

test('23　旧版の品目登録と選んだ革袋の現物登録を分け、登録を上書きするときに参照を外す', () => {
  const g = read(provisions())
  const b = g.props[0]!
  transfer(g, 'spring', b)
  registerQuick(g, 0, 'spring')
  const next = read(g)
  useQuick(next, 0)
  expect(next.player.items.find((s) => s.id === 'start-flask')!.water).toBe(1)
  expect(next.player.items.find((s) => s.id === 'spring')!.water).toBe(3)
  registerQuick(next, 0, 'start-bread')
  expect(read(next).quickRefs?.[0]).toBeNull()
  useQuick(next, 0)
  expect(next.player.food).toBe(85)
  expect(() => parse(JSON.stringify({ ...g, quickRefs: ['spring'] }))).toThrow()
  expect(() => parse(JSON.stringify({ ...g, quickRefs: [5, null, null, null] }))).toThrow()
})

test('02・06 使える分を登録欄で数え、予備の水と選んだ革袋を取り違えない', () => {
  const g = provisions()
  const b = g.props[0]!
  const show = (i: number) => supplyNote(g, quickItem(g, i))
  expect(g.quick.map((_, i) => show(i))).toEqual(['1口', '1食', '1枚', '未携行'])
  const mixed = b.items[0]!
  g.player.items.push(mixed)
  b.items.shift()
  expect(show(1)).toBe('3食')
  g.time += 300
  expect(show(1)).toBe('2食')
  useQuick(g, 1)
  expect(show(1)).toBe('1食')
  g.time += 48 * 3600
  expect(show(1)).toBe('傷み')
  const before = g.player.food
  useQuick(g, 1)
  expect(g.player.food).toBe(before)
  const s = g.player.items.find((row) => row.item === 'flask')!
  s.water = 0
  expect(show(0)).toBe('空')
  transfer(g, 'stream', b)
  transfer(g, 'spring', b)
  expect(show(0)).toBe('4口')
  registerQuick(g, 0, 'stream')
  expect(show(0)).toBe('汚水')
  useQuick(g, 0)
  expect(g.notice).toContain('汚水')
  transfer(g, 'stream', b)
  expect(show(0)).toBe('未携行')
  useQuick(g, 0)
  expect(g.notice).toContain('登録した革袋')
})
