import { expect, test } from 'vitest'
import { distance, type House, type Land, type Pos, pos } from '../src/game/model'
import { start, step, night } from './journey'
import { parse } from '../src/save/check'
import { depthOf, lotPoint } from '../src/world/frontage'
import { line } from '../src/world/line'
import { toRoad } from '../src/world/clusters'
import { barrier, cartRadius, inside } from '../src/world/space'
import { valley518 } from './sharedValley'

const people = (g: Land, h: House) => {
  const zone = h.id[0]! + '-dead'
  const near = g.actors.filter((a) => a.id.startsWith(zone) && distance(h, a) <= 9)
  return {
    indoors: near.filter((a) => inside(g, a) === h),
    outdoors: near.filter((a) => !inside(g, a)),
  }
}

test('荒らされた坑夫宅。室内の三体の外に五体いて、戸口から見えるのは一部だけ。陰の者も通りへ出られる', () => {
  const g = valley518()
  const home = g.houses.find((h) => h.id === 'C-h2')!
  expect(home.history).toBe('raid')
  const { indoors, outdoors } = people(g, home)
  expect(indoors).toHaveLength(3)
  expect(outdoors).toHaveLength(5)
  const door = lotPoint(home, 0, depthOf(home) / 2 + 0.7)
  const seen = outdoors.filter((a) => !barrier(g, door, a, 'sight'))
  expect(seen.length).toBeGreaterThan(0)
  expect(seen.length).toBeLessThan(3)
  for (const a of outdoors) expect(toRoad(g, home, a), a.id).toBe(true)
})

test('砦の死者は荷車の通る道を塞がず、衛兵は軒先でも矢を持つ', () => {
  const g = valley518()
  const carts = g.roads.filter((r) => r.cart).map((r) => line(r.points))
  const raids = g.houses.filter((h) => h.id.startsWith('B-') && h.history === 'raid')
  const crowds = raids.map((h) => people(g, h).outdoors).filter((list) => list.length > 3)
  expect(crowds.length).toBeGreaterThan(2)
  for (const list of crowds) {
    for (const a of list)
      expect(
        carts.some((way) => way.near(a, cartRadius)),
        a.id,
      ).toBe(false)
    for (const a of list)
      if (a.name === '元衛兵')
        expect(
          a.items.some((s) => s.item === 'bolt'),
          a.id,
        ).toBe(true)
  }
  expect(crowds.flat().some((a) => a.name === '元衛兵')).toBe(true)
})

// 通りを端から家の前まで進み、盾を構えて引き返す。
function pass(id: string, side: number, run: boolean, late = false) {
  const g = start(valley518(), 518, '従士')
  if (late) night(g, true)
  const h = g.houses.find((b) => b.id === id)!
  const from = lotPoint(h, 12 * side, h.reach!),
    to = lotPoint(h, 3.5 * side, h.reach!)
  Object.assign(g.player, from)
  const chase = new Set<string>()
  const go = (goal: Pos, back: boolean) => {
    for (let i = 0; i < 200 && distance(g.player, goal) > 0.12; i++) {
      step(g, {
        x: goal.x - g.player.x,
        y: goal.y - g.player.y,
        aim: to,
        attack: false,
        guard: back,
        push: false,
        run: !back && run,
      })
      for (const a of g.actors) if (a.combat?.quarry === 'player') chase.add(a.id)
    }
  }
  go(to, false)
  const first = [...chase]
  const again = parse(JSON.stringify(g))
  go(from, true)
  return { g, h, first, chase, again, from }
}

test('鉱山の炉屋の前を歩けば気付かれず、走ると軒先の者に加えて裏の者にも追われる', () => {
  const calm = pass('C-h14', -1, false)
  expect(calm.chase.size).toBe(0)
  expect(calm.g.player.hp).toBe(100)
  expect(distance(calm.g.player, calm.from)).toBeLessThan(0.15)
  const sprint = pass('C-h14', -1, true)
  expect(sprint.first.length).toBeGreaterThan(3)
  const door = lotPoint(sprint.h, 0, depthOf(sprint.h) / 2 + 0.7)
  const land = valley518()
  const hidden = land.actors.filter(
    (a) => sprint.chase.has(a.id) && barrier(land, door, a, 'sight'),
  )
  expect(hidden.length).toBeGreaterThan(0)
})

test('昼は納屋の前まで歩いても追われない。夜に灯りを持つと囲まれ、盾を構えて退いても傷を負う', () => {
  const calm = pass('D-h28', -1, false)
  expect(calm.chase.size).toBe(0)
  expect(calm.g.player.hp).toBe(100)
  const { g, first, again, from } = pass('D-h28', -1, false, true)
  expect(first.length).toBeGreaterThan(1)
  expect(g.player.guard).toBe(true)
  expect(g.player.hp).toBeLessThan(100)
  // 囲まれた所の保存から、同じ操作で同じ結果になる。
  const retreat = structuredClone(again)
  for (const world of [again, retreat])
    for (let n = 0; n < 60; n++)
      step(world, {
        x: from.x - world.player.x,
        y: from.y - world.player.y,
        aim: pos(from),
        attack: false,
        guard: true,
        push: false,
        run: false,
      })
  expect(again.player).toEqual(retreat.player)
  expect(again.actors).toEqual(retreat.actors)
})
