import { expect, test } from 'vitest'
import { fight } from '../src/game/combat'
import { load } from '../src/game/limits'
import { distance, pos, type Actor, type Game, type Prop } from '../src/game/model'
import { start, night } from './journey'
import { parse } from '../src/save/check'
import { at } from '../src/world/terrain'

function enemy(id: string, x: number, y = 1510, name = '歩く死者'): Actor {
  const home = at(x, y)
  return { id, ...home, home, name, angle: Math.PI, hp: 60, items: [] }
}
function field(actors: Actor[], props: Prop[] = []) {
  return night(
    start({ spawn: at(510, 1510), houses: [], roads: [], actors, props }, 518, '従士'),
    true,
  )
}
function wall(x: number): Prop {
  return {
    ...at(x, 1510),
    kind: 'stone',
    id: 'obstacle',
    name: '石壁',
    w: 0.2,
    h: 80,
    hp: 1,
    items: [],
  }
}
function tick(g: Game) {
  ++g.tick
  fight(g, { aim: g.spawn, push: false, guard: false, attack: false })
  g.time = (Math.round(g.time * 5) + 4) / 5
  return load(g)
}
// 同じ思考の組に合わせ、音源なしの巡回照会だけで上限を越える。
function circle(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const angle = (2 * Math.PI * i) / n
    const r = 7 + (i % 4) * 1.4
    const a = enemy('dead-' + (3 * i + 2), 510 + r * Math.cos(angle), 1510 + r * Math.sin(angle))
    a.angle = angle + Math.PI
    return a
  })
}

test('150体が同時に巡回先を調べても48本ずつ。待っていた個体から進み、保存後も同じ', () => {
  const g = field(circle(150))
  expect(tick(g)).toMatchObject({ sight: 48, sightDeferred: 102 })
  expect(g.actors.filter((a) => a.combat?.quarry)).toHaveLength(48)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    for (const left of [54, 6, 0]) {
      const report = tick(run)
      expect(report.sight).toBe(left ? 48 : 6)
      expect(report.sightDeferred).toBe(left)
      expect(run.actors.filter((a) => a.combat?.quarry)).toHaveLength(150 - left)
    }
    expect(run.actors.some((a) => a.combat?.lookSince !== undefined)).toBe(false)
  }
  expect(saved).toEqual(g)
})
test('食屍鬼は石壁で遮られた死体の続きを調べ、後ろの一体にも到達できる', () => {
  const ghoul = enemy('ghoul-2', 530, 1510, '食屍鬼')
  const meals = Array.from({ length: 61 }, (_, i) => {
    const b = enemy('meal-' + i, i === 60 ? 526 : 534, 1509 + (i % 3))
    b.hp = 0
    b.combat = { death: 50000 - i }
    return b
  })
  const g = field([ghoul, ...meals], [wall(532)])
  g.time = 14 * 3600
  expect(tick(g)).toMatchObject({ sight: 48, sightDeferred: 1 })
  expect(ghoul.combat?.lookAfter).toBe(48)
  expect(ghoul.target).toBeUndefined()
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    expect(tick(run)).toMatchObject({ sight: 13, sightDeferred: 0 })
    expect(run.actors[0]?.combat?.snack).toBe('meal-60')
    expect(run.actors[0]?.target).toEqual(meals[60]!.home)
  }
  expect(saved).toEqual(g)
})
test('枠が尽きた後も接触、被弾、攻撃の最終遮蔽、硬直判定は同じtickに実行する', () => {
  const contact = enemy('touch-2', 511)
  const hit = enemy('hit-1', 520)
  hit.hit = 6
  const swing = enemy('swing-1', 511)
  swing.windup = 1
  swing.combat = { victim: 'player' }
  const gaze = enemy('eye-1', 515, 1510, 'バジリスク')
  gaze.combat = { stare: 1 }
  const g = field([...circle(49), contact, hit, swing, gaze])
  Object.assign(g.player, { angle: 0, combat: { exposed: 17 } })
  expect(tick(g)).toMatchObject({ sight: 48, sightDeferred: 1 })
  expect(contact.windup).toBeGreaterThan(0)
  expect(hit.combat?.quarry).toBe(g.player.id)
  expect(g.player.hp).toBeLessThan(100)
  expect(g.player.slow).toBe(true)
  expect(gaze.combat?.stare).toBe(0)
})

test('長い壁の反対側へ14体。計1500ノードで止め、遠い要求から翌tickに再開', () => {
  const crowd = Array.from({ length: 14 }, (_, i) => {
    const y = 1510 + 13 - i
    const a = enemy('dead-' + i, 530, y)
    a.target = at(536, y)
    a.search = 180
    return a
  })
  const g = field(crowd, [wall(532)])
  expect(tick(g)).toMatchObject({ nodes: 1500, pathsDeferred: 8 })
  for (const a of crowd.slice(0, 8)) {
    expect(pos(a)).toEqual(a.home)
    expect(a.combat?.routeSince).toBe(1)
    expect(a.combat?.replan).toBeUndefined()
  }
  expect(crowd.slice(8).every((a) => a.combat?.waypoint)).toBe(true)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    expect(tick(run)).toMatchObject({ nodes: 1500, pathsDeferred: 2 })
    expect(tick(run)).toMatchObject({ nodes: 480, pathsDeferred: 0 })
    for (const a of run.actors) {
      expect(a.combat?.routeSince).toBeUndefined()
      expect(a.x).toBeGreaterThan(a.home.x)
      expect(a.x).toBeLessThan(532)
    }
  }
  expect(saved).toEqual(g)
})

test('72mの外で休止し、戻りの64mで同じ猟師が変身を予告。見えない間は動かない', () => {
  const hunter = enemy('wolf-1', 590, 1510, '人狼')
  hunter.combat = { outside: 89 }
  hunter.home = at(592, 1510)
  const g = field([hunter])
  tick(g)
  expect(hunter.combat?.outside).toBe(90)
  const rest = pos(hunter)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    run.time = 20 * 3600
    const a = run.actors[0]!
    run.player.x = 525
    for (let i = 0; i < 150; i++) tick(run)
    expect(pos(a)).toEqual(rest)
    expect(a.windup).toBeUndefined()
    run.player.x = 526
    tick(run)
    expect(a.windup).toBe(90)
    for (let i = 0; i < 90; i++) tick(run)
    expect(pos(a)).toEqual(rest)
    expect(a.combat?.beast).toBe(true)
    expect(run.noises.filter((n) => n.name === '鎖を引く')).toHaveLength(1)
    tick(run)
    expect(distance(a, rest)).toBeLessThan(0.12)
    expect(a.hp).toBe(60)
  }
  expect(saved).toEqual(g)
})
