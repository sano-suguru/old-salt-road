import { expect, test } from 'vitest'
import { fight } from '../src/game/combat'
import { phase } from '../src/game/activity'
import { start } from '../src/game/simulation'
import { sound, type Actor, type Game } from '../src/game/model'
import { at } from '../src/world/terrain'

function actor(id: string, d: number, name = '歩く死者', floor = 0): Actor {
  const home = at(510 + d, 1510, floor)
  return { ...home, home, id, hp: 60, name, angle: Math.PI, items: [] }
}
function setup(...actors: Actor[]) {
  return start({ spawn: at(510, 1510), actors, props: [], houses: [], roads: [] }, 518, '従士')
}
function tick(g: Game) {
  ++g.tick
  fight(g, { attack: false, push: false, guard: false, aim: g.spawn })
  g.time = (Math.round(g.time * 5) + 4) / 5
}

test('21B　退出90tick、半径72mと視界14mへの再進入は境界を含む', () => {
  const edge = actor('dead-1', 80),
    outer = actor('dead-2', 80.25)
  const g = setup(edge, outer)
  tick(g)
  expect(edge.combat).toBeUndefined()
  g.player.x += 8
  tick(g)
  expect(edge.combat?.outside).toBe(0)
  expect(outer.combat).toBeUndefined()
  g.player.x += 0.25
  tick(g)
  expect(outer.combat?.outside).toBe(0)
  g.player.floor = -1
  for (let i = 0; i < 120; i++) tick(g)
  expect(edge.combat?.outside).toBe(90)
  expect(outer.combat?.outside).toBe(90)
  g.player.floor = 0
  g.player.x = edge.x - 14
  for (let i = 0; i < 3; i++) tick(g)
  expect(edge.combat?.outside).toBe(0)
  expect(edge.combat?.quarry).toBe(g.player.id)
  expect(outer.combat?.quarry).toBeUndefined()
})

test('21B　待機・住民の帰宅・別階の鐘と帰還・接近中の復帰は、毎tickの候補再構築と一致', () => {
  const local = actor('dead-1', 30),
    distant = actor('dead-2', 120, '元衛兵', -1)
  const resident = actor('work', 110, '車大工')
  const g = setup(local, distant, resident, actor('moving', 90, '兎'))
  const reference = structuredClone(g)
  for (let i = 0; i < 680; i++) {
    // 再開時と同じく活動範囲を持ち越さない対照群。
    reference.actors = reference.actors.slice()
    for (const world of [g, reference]) {
      if (i === 8) world.actors[2]!.x = local.home.x - 9
      if (i === 30) world.actors[2]!.x = resident.home.x
      if (i === 50) sound(world, at(distant.home.x - 2, 1510, -1), '鐘', 32)
      if (i === 110) world.player.x += 11
      if (i === 180) world.player.floor = -1
      if (i === 275) world.player.floor = 0
      tick(world)
    }
    expect(JSON.stringify(g)).toBe(JSON.stringify(reference))
    // 30m先の死者は15tickごと。ID末尾が1なので復帰直後の最初の思考は14tick目。
    if (i === 12) expect(local.combat?.quarry).toBeUndefined()
    if (i === 13) expect(local.combat?.quarry).toBe(resident.id)
    if (i === 51) {
      expect(distant.search).toBeGreaterThan(0)
      expect(distant.x).toBeLessThan(distant.home.x)
    }
  }
  expect(distant.combat?.returnUntil).toBeUndefined()
  expect(distant.x).toBeCloseTo(distant.home.x, 0)
})

test('21B　数字のない旧個体だけは活動順の変化に従って位相を再計算する', () => {
  const fixed = actor('B-dead123', 20),
    old = actor('old', 20)
  for (const index of [3, 17]) {
    expect(phase(fixed, index)).toBe(123)
    expect(phase(old, index)).toBe(index)
  }
})
