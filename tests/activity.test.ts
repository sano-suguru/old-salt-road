import { expect, test } from 'vitest'
import { fight } from '../src/game/combat'
import { candidates, phase } from '../src/game/activity'
import { parse } from '../src/save/check'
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

test('21　地下へ逃げても死者は最後の目撃地点を捜して帰り、途中の保存で探索を繰り返さない', () => {
  const dead = actor('dead-1', 8)
  const g = setup(dead)
  for (let i = 0; i < 3; i++) tick(g)
  expect(dead.combat?.quarry).toBe(g.player.id)
  g.player.floor = -1
  for (let i = 0; i < 90; i++) tick(g)
  expect(dead.combat?.outside).toBe(90)
  const saved = parse(JSON.stringify(g))
  for (const world of [g, saved]) {
    const a = world.actors[0]!
    for (let i = 0; i < 75; i++) tick(world)
    expect(a.x).toBeCloseTo(g.spawn.x, 0)
    expect(a.search).toBeGreaterThan(0)
    for (let i = 0; i < 320; i++) tick(world)
    expect(a.search).toBe(0)
    expect(a.target).toBeUndefined()
    expect(a.combat?.quarry).toBeUndefined()
    expect(a.combat?.returnUntil).toBeUndefined()
    expect(Math.abs(a.home.x - a.x)).toBeLessThan(0.12)
    expect(world.player.hp).toBe(100)
  }
  expect(saved).toEqual(g)
})
test('21B　別階では目撃地点への経路を塞いだ戸を壊さず、新たな生者も追わない', () => {
  const dead = actor('dead-1', 8)
  const g = setup(dead)
  for (let i = 0; i < 3; i++) tick(g)
  g.player.floor = -1
  const door = {
    ...at(514, 1510),
    id: 'barrier',
    kind: 'door' as const,
    name: '板戸',
    hp: 40,
    w: 0.2,
    h: 2,
    items: [],
  }
  g.props.push(door)
  const resident = actor('resident', 6, '炭焼き')
  g.actors.push(resident)
  for (let i = 0; i < 500; i++) tick(g)
  expect(dead.search).toBe(0)
  expect(dead.combat?.returnUntil).toBeUndefined()
  expect(Math.abs(dead.x - dead.home.x)).toBeLessThan(0.12)
  expect(door.hp).toBe(40)
  expect(resident.hp).toBe(60)
})

test('21A・B　近くの音では同じ候補を使い、矩形の外や別階に届く音では必ず拾い直す', () => {
  const local = actor('dead-1', 30),
    edge = actor('dead-2', 80.25)
  const below = actor('dead-3', 1, '歩く死者', -1)
  const g = setup(local, edge, below)
  const initial = candidates(g, [])
  expect(initial.pool).toEqual([local])
  ++g.tick
  const bell = { ...g.spawn, name: '鐘', radius: 32, tick: 0 }
  const same = candidates(g, [bell])
  expect(same).toBe(initial)
  ++g.tick
  const far = candidates(g, [bell, { ...bell, x: edge.x - 32 }])
  expect(far.pool).toEqual([local, edge])
  ++g.tick
  const cellar = candidates(g, [bell, { ...bell, floor: -1 }])
  expect(cellar.pool).toEqual([local, below])
})

test('21A　全員が止まった後も同じ活動範囲で鐘に反応し、復帰の有無で捜索を変えない', () => {
  const a = actor('dead-1', 30)
  const g = setup(a)
  tick(g)
  tick(g)
  sound(g, g.player, '鐘', 32)
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) tick(run)
  expect(a.search).toBe(360)
  expect(a.x).toBeLessThan(a.home.x)
  expect(restored).toEqual(g)
})

test.each([
  ['ワイバーン', 10],
  ['ガーゴイル', 6],
] as const)('21C・23　経路を持たない旧記録の%sは残り距離から降下を続ける', (name, speed) => {
  const wing = actor('wing', 3, name)
  const g = setup(wing)
  g.generatorVersion = 1
  wing.z = 1
  wing.combat = { dash: 3 }
  const loaded = parse(JSON.stringify(g))
  tick(loaded)
  const a = loaded.actors[0]!
  expect(a.combat?.flight?.phase).toBe('dive')
  expect(a.combat?.dash).toBeCloseTo(3 - speed / 30)
  expect(a.x).toBeCloseTo(wing.x - speed / 30)
  expect(parse(JSON.stringify(loaded))).toEqual(loaded)
})

test.each(['首のない軍馬', 'ワイバーン'])(
  '21B・C　%sは確定した進路の地上の相手に一度当たり、遠くで次の狩りを始めない',
  (name) => {
    // 2体とも72 m圏の外。進路に先に触れた相手で止まる。
    const attacker = actor('m2', 71.8, name)
    const front = actor('first', 72.7)
    const back = actor('second', 73.3)
    const g = setup(attacker, back, front)
    attacker.angle = 0
    if (name === 'ワイバーン') {
      attacker.z = 0.2
      attacker.combat = {
        flight: { phase: 'dive', route: 0, progress: 3, hits: [], attack: 0 },
        dash: 0.3,
      }
      attacker.target = at(attacker.x + 0.3, attacker.y)
    } else attacker.combat = { dash: 2 }
    const saved = parse(JSON.stringify(g))
    for (const world of [g, saved]) {
      tick(world)
      const hp = name === 'ワイバーン' ? 26 : 30
      expect(world.actors[2]!.hp).toBe(hp)
      for (let i = 0; i < 150; i++) tick(world)
      expect(world.actors[2]!.hp).toBe(hp)
      expect(world.actors[1]!.hp).toBe(60)
      expect(world.actors[0]!.windup ?? 0).toBe(0)
      expect(world.actors[0]!.cooldown).toBe(0)
    }
    expect(saved).toEqual(g)
  },
)
