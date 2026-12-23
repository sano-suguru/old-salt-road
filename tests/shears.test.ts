import { expect, test } from 'vitest'
import { savedVillage } from './saveFixture'
import type { Game } from '../src/game/model'
import {
  advanceItems,
  equip,
  recipes,
  stack,
  swap,
  transfer,
  validLoadout,
  work,
} from '../src/game/items'
import { kit } from './journey'
import { actions } from '../src/game/life'
import { transport } from '../src/game/transport'
import { construct, maintenance } from '../src/game/build'

function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) {
    g.tick++
    g.time = Math.round(g.time * 5 + 4) / 5
    advanceItems(g, false)
  }
}
function wear(g: Game, id: string) {
  return g.player.items.find((s) => s.id === id)?.wear
}
function kitchen() {
  const g = savedVillage()
  const p = g.player
  p.items.find((s) => s.item === 'sword')!.wear = 1
  p.items.push(stack('blade', 'knife'), stack('shirt', 'linen'))
  return g
}
function cloth(g: Game) {
  return recipes(g).find((r) => r.name.startsWith('布×3'))!
}

test('主手で選んだ小刀を使い、背の片手剣の最後の一振りを残す', () => {
  const g = kitchen()
  equip(g, 'blade')
  expect(validLoadout(g.player.items)).toBe(true)
  const recipe = cloth(g)
  recipe.start()
  advance(g, 90)
  expect(wear(g, 'start-sword')).toBe(1)
  expect(wear(g, 'blade')).toBe(39)
  expect(g.player.items.find((s) => s.item === 'cloth')?.count).toBe(3)
  expect(recipe.name).toContain('小刀（主手 40→39）')
})

test('袋の専用工具と残り回数を優先。壊れた小刀は候補にしない', () => {
  const g = kitchen()
  swap(g)
  g.player.items.find((s) => s.id === 'blade')!.wear = 1
  g.player.items.push(
    { ...stack('broken', 'knife'), wear: 0 },
    { ...stack('spare', 'knife'), wear: 4 },
  )
  expect(validLoadout(g.player.items)).toBe(true)
  cloth(g).start()
  advance(g, 90)
  expect(wear(g, 'spare')).toBe(3)
  expect(wear(g, 'start-sword')).toBe(1)
  expect(wear(g, 'broken')).toBe(0)
  expect(wear(g, 'blade')).toBe(1)
})

test('一覧の後と作業の途中で持ち替えても別の刃物は減らさない', () => {
  const g = kitchen()
  const old = cloth(g)
  equip(g, 'blade')
  old.start()
  expect(work(g)).toBeUndefined()
  cloth(g).start()
  advance(g, 89)
  swap(g)
  advance(g, 1)
  expect(wear(g, 'start-sword')).toBe(1)
  expect(wear(g, 'blade')).toBe(40)
  expect(g.player.items.some((s) => s.id === 'shirt')).toBe(true)
  expect(g.player.items.some((s) => s.item === 'cloth')).toBe(false)
})

test('車輪は金槌があれば先に作った木の金槌を壊さず作れる', () => {
  const g = savedVillage()
  g.player.items = [
    ...kit('工兵', true),
    { ...stack('old', 'crudeMallet'), wear: 1 },
    stack('hammer', 'mallet'),
    { ...stack('boards', 'plank', 2), slot: 'hand' },
    stack('scrap', 'iron'),
  ]
  expect(validLoadout(g.player.items)).toBe(true)
  recipes(g)
    .find((r) => r.name.startsWith('車輪'))!
    .start()
  advance(g, 300)
  expect(wear(g, 'old')).toBe(1)
  expect(g.player.items.some((s) => s.item === 'wheel')).toBe(true)
})

for (const cart of [false, true]) {
  test(
    (cart ? '荷車' : '水車') +
      'の修理中に選択した金槌を手放すと、予備の工具と材料を消費せずに作業を中断する',
    () => {
      const g = savedVillage()
      const b = g.props[0]!
      b.name = cart ? '荷車' : '水車'
      b.kind = cart ? 'cart' : 'facility'
      b.items = cart ? [stack('wheel', 'wheel')] : []
      g.player.items = [
        ...kit('工兵', true),
        stack('iron', 'mallet'),
        stack('wood', 'crudeMallet'),
        { ...stack('boards', 'plank', cart ? 2 : 1), slot: 'hand' },
        stack('n', 'nail', cart ? 4 : 2),
      ]
      const choice = () => (cart ? transport(g, b)[0]! : actions(g, b)[0]!)
      const ticks = cart ? 360 : 240
      choice().start()
      expect(work(g)?.total).toBe(ticks)
      advance(g, ticks - 1)
      transfer(g, 'iron', null)
      advance(g, 1)
      expect(b.stage).toBeFalsy()
      expect(wear(g, 'wood')).toBe(5)
      expect(g.player.items.some((s) => s.id === 'boards')).toBe(true)
      expect(b.items.length).toBe(cart ? 1 : 0)
      choice().start()
      advance(g, ticks)
      expect(b.stage).toBe(1)
      expect(wear(g, 'wood')).toBe(4)
    },
  )
}

test('解体の最終 tick に選んだ小刀がなければ兎も予備も残る', () => {
  const g = kitchen()
  const hare = g.actors[0]!
  g.props = []
  hare.name = '兎'
  hare.diedAt = g.time
  g.player.items.push(stack('spare', 'knife'))
  equip(g, 'blade')
  actions(g, hare)[0]!.start()
  expect(work(g)?.total).toBe(180)
  advance(g, 179)
  transfer(g, 'blade', null)
  advance(g, 1)
  expect(hare.harvestedAt).toBeUndefined()
  expect(wear(g, 'spare')).toBe(40)
  expect(g.player.items.some((s) => s.item === 'raw')).toBe(false)
})

test('木壁解体の最後に手斧を持ち替えると、壁も手斧もそのまま', () => {
  const g = savedVillage()
  g.player.items = [
    ...kit('工兵', true),
    { ...stack('first', 'axe'), slot: 'hand' },
    { ...stack('second', 'axe'), slot: 'back' },
  ]
  const b = g.props[0]!
  Object.assign(b, {
    kind: 'wall',
    name: '木壁',
    y: g.player.y + 1,
    w: 1,
    h: 0.15,
    hp: 40,
    items: [],
  })
  maintenance(g, b)
    .find((a) => a.name.includes('手斧'))!
    .start()
  expect(work(g)?.total).toBe(120)
  advance(g, 119)
  swap(g)
  advance(g, 1)
  expect(b.hp).toBe(40)
  expect(wear(g, 'second')).toBe(50)
})

test('最後の一回を使うときは破損を示し、中断や読み直しでは一切消耗しない', () => {
  const g = kitchen()
  const job = cloth(g)
  expect(job.name).toContain('片手剣（主手 1→破損）')
  job.start()
  advance(g, 89)
  const resumed = structuredClone(g)
  advance(resumed, 1)
  expect(wear(resumed, 'start-sword')).toBe(1)
  expect(resumed.player.items.some((s) => s.id === 'shirt')).toBe(true)
  advanceItems(g, true)
  expect(wear(g, 'start-sword')).toBe(1)
  cloth(g).start()
  advance(g, 90)
  expect(wear(g, 'start-sword')).toBe(0)
  expect(g.notice).toContain('片手剣　破損')
  expect(wear(g, 'blade')).toBe(40)
})

test('床を張る最終 tick だけ別の金槌にすり替えても板は残る', () => {
  const g = savedVillage()
  g.player.items = [
    ...kit('工兵', true),
    { ...stack('first', 'crudeMallet'), slot: 'hand' },
    { ...stack('second', 'crudeMallet'), slot: 'back' },
  ]
  const b = g.props[0]!
  Object.assign(b, {
    kind: 'bag',
    x: g.player.x - 0.5,
    y: g.player.y + 0.5,
    w: 0.3,
    h: 0.3,
    items: [stack('floor', 'plank', 2)],
  })
  construct(g, 'floor', g.spawn, 0)
  expect(work(g)?.total, g.notice).toBe(120)
  advance(g, 119)
  swap(g)
  advance(g, 1)
  expect(wear(g, 'second')).toBe(5)
  expect(b.items[0]?.count).toBe(2)
  expect(g.props.some((p) => p.kind === 'floor')).toBe(false)
})

test('鐘の吊り木を断つ手斧を別の一本に替えた場合は落下しない', () => {
  const g = savedVillage()
  g.player.items = [
    ...kit('工兵', true),
    { ...stack('first', 'axe'), slot: 'hand' },
    { ...stack('second', 'axe'), slot: 'back' },
  ]
  const b = g.props[0]!
  b.kind = 'bell'
  const cut = () => actions(g, b).find((a) => a.name.includes('吊り木'))!
  const first = cut()
  swap(g)
  first.start()
  expect(work(g)).toBeUndefined()
  cut().start()
  expect(work(g)?.total).toBe(120)
  advance(g, 119)
  swap(g)
  advance(g, 1)
  expect(b.hp).toBe(20)
  expect(wear(g, 'first')).toBe(50)
  expect(wear(g, 'second')).toBe(50)
})
