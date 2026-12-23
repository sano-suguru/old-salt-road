import { expect, test } from 'vitest'
import { start, step } from '../src/game/simulation'
import { actions } from '../src/game/life'
import { distance, pos, sound, type Actor, type Game, type Prop } from '../src/game/model'
import { load, nodeLimit } from '../src/game/limits'
import { active } from '../src/game/activity'
import { parse } from '../src/save/check'
import { at } from '../src/world/terrain'
import { addProp } from '../src/world/space'

function pursuit(name: string) {
  const home = at(510, 1510)
  const a: Actor = { ...home, home, id: 'm2', name, angle: 0, hp: 60, items: [] }
  if (name === '人狼') a.combat = { beast: true }
  const g = start(
    { spawn: at(515, 1510), props: [], houses: [], actors: [a], roads: [] },
    518,
    '従士',
  )
  g.time = 20 * 3600
  return { g, a }
}
function ticks(g: Game, n: number) {
  for (let i = 0; i < n; i++)
    step(g, { x: 0, y: 0, aim: g.player, attack: false, push: false, guard: false, run: false })
}

test('21　見られた直後に階を変えても、最後の地点の捜索と帰路までを解決する', () => {
  for (const name of [
    '食屍鬼',
    '死んだ猟犬',
    '納骨堂の巨人',
    '黒騎士',
    '人狼',
    'トロール',
    'バジリスク',
    'ガーゴイル',
  ]) {
    const { g, a } = pursuit(name)
    ticks(g, 1)
    expect(a.combat?.quarry, name).toBe('player')
    expect(a.search).toBe(180)
    g.player.floor = -1
    ticks(g, 90)
    expect(a.combat?.outside).toBe(90)
    const saved = parse(JSON.stringify(g))
    for (const world of [g, saved]) {
      const foe = world.actors[0]!
      ticks(world, 89)
      expect(foe.search, name).toBe(1)
      expect(foe.target).toEqual(g.spawn)
      expect(distance(foe, foe.home)).toBeGreaterThan(3)
      ticks(world, 1)
      expect(foe.search).toBe(0)
      expect(foe.target).toBeUndefined()
      expect(foe.combat?.quarry).toBeUndefined()
      expect(foe.combat?.returnUntil).toBeGreaterThan(world.tick)
      ticks(world, 300)
      expect(foe.combat?.returnUntil).toBeUndefined()
      expect(distance(foe, foe.home), name).toBeLessThan(0.12)
      expect(active(foe, world.player, [])).toBe(false)
      expect(world.player.hp).toBe(100)
    }
    expect(saved).toEqual(g)
  }
})

test('21B　遠くで1時間休む。追跡を止めたトロールは、再び餌場へ入った人をまず警告する', () => {
  const { g, a } = pursuit('トロール')
  ticks(g, 1)
  expect(a.windup).toBe(60)
  const bed: Prop = {
    ...at(620, 1510),
    kind: 'bed',
    id: 'mat',
    name: '寝具',
    hp: 20,
    w: 1,
    h: 1,
    items: [],
  }
  addProp(g, bed)
  Object.assign(g.player, pos(bed))
  actions(g, bed)
    .find((o) => o.name === '1時間休む')!
    .start()
  expect(g.player.rest).toBe(4500)
  ticks(g, 4500)
  expect(g.notice).toBe('目が覚めた')
  expect(a.search).toBe(0)
  expect(a.combat?.warned).toBeUndefined()
  expect(distance(a, a.home)).toBeLessThan(0.12)
  Object.assign(g.player, at(511, 1510))
  ticks(g, 1)
  expect(a.combat?.special).toBe('warn')
  expect(a.windup).toBe(60)
})

test('21B　帰路で再び見かければ目標を取り直し、古い帰還期限では止まらない', () => {
  const { g, a } = pursuit('食屍鬼')
  ticks(g, 1)
  g.player.floor = -1
  ticks(g, 190)
  expect(a.combat?.returnUntil).toBeGreaterThan(g.tick)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    const foe = run.actors[0]!
    Object.assign(run.player, at(foe.x - 5, foe.y))
    ticks(run, 1)
    expect(foe.target).toEqual(pos(run.player))
    expect(foe.combat?.quarry).toBe('player')
    expect(foe.combat?.returnUntil).toBeUndefined()
    expect(foe.search).toBe(180)
  }
  expect(saved).toEqual(g)
})

test('21B　視認後に閉じた木戸を遠くで破らず、目の前の住民にも手を出さない', () => {
  const { g, a } = pursuit('納骨堂の巨人')
  ticks(g, 1)
  const door: Prop = {
    ...at(512, 1510),
    kind: 'door',
    id: 'closed',
    name: '板戸',
    hp: 40,
    w: 0.3,
    h: 2,
    items: [],
  }
  addProp(g, door)
  g.player.floor = -1
  const resident: Actor = {
    ...at(511, 1510),
    id: 'prey',
    name: '炭焼き',
    hp: 60,
    home: at(511, 1510),
    angle: 0,
    items: [],
  }
  g.actors.push(resident)
  ticks(g, 600)
  expect(a.search).toBe(0)
  expect(distance(a, a.home)).toBeLessThan(0.12)
  expect(door.hp).toBe(40)
  expect(resident.hp).toBe(60)
  expect(g.noises).toHaveLength(0)
})

test('21B　遠くで行く手を完全に塞がれても、帰路の探索を打ち切り再攻撃しない', () => {
  const { g, a } = pursuit('黒騎士')
  ticks(g, 1)
  g.player.floor = -1
  ticks(g, 120)
  const wall: Prop = {
    ...at(512, 1510),
    kind: 'stone',
    id: 'block',
    name: '石壁',
    hp: 60,
    w: 0.3,
    h: 80,
    items: [],
  }
  addProp(g, wall)
  let peak = 0,
    sight = 0
  for (let i = 0; i < 600; i++) {
    ticks(g, 1)
    peak = Math.max(peak, load(g).nodes)
    sight += load(g).sight
  }
  expect(peak).toBeGreaterThan(0)
  expect(peak).toBeLessThanOrEqual(nodeLimit)
  expect(sight).toBe(0)
  expect(a.x).toBeGreaterThan(512)
  expect(a.combat?.returnUntil).toBeUndefined()
  expect(active(a, g.player, [])).toBe(false)
  const stop = pos(a)
  ticks(g, 240)
  expect(pos(a)).toEqual(stop)
  expect(wall.hp).toBe(60)
})

test('21B　夜の温床は休止した位置と目的を保つ。巨人の鐘は12秒', () => {
  const { g, a } = pursuit('バジリスク')
  a.work = at(520, 1510)
  g.player.x = 539
  addProp(g, {
    ...at(519, 1510),
    id: 'intake',
    name: '取水板',
    kind: 'facility',
    open: true,
    hp: 40,
    w: 0.2,
    h: 0.2,
    items: [],
  })
  ticks(g, 15)
  expect(a.target).toEqual(a.work)
  g.player.floor = -1
  ticks(g, 90)
  const held = structuredClone(a)
  ticks(g, 360)
  expect(a).toEqual(held)
  const { g: crypt, a: giant } = pursuit('納骨堂の巨人')
  crypt.player.floor = -1
  sound(crypt, crypt.spawn, '小鐘', 32)
  ticks(crypt, 360)
  expect(giant.search).toBe(1)
  expect(distance(giant, crypt.spawn)).toBeLessThan(0.12)
  const deadline = giant.combat?.returnUntil
  ticks(crypt, 1)
  expect(giant.search).toBe(0)
  expect(giant.combat?.returnUntil).toBe(deadline)
  ticks(crypt, 299)
  expect(distance(giant, giant.home)).toBeLessThan(0.12)
})

test('21B　陸の溺死者は、帰りかけてもう一度水音を聞けば、新しい調査地点から帰れる', () => {
  const { g, a } = pursuit('溺死者')
  g.player.x = 532
  for (let i = 0; i < 2; i++) {
    g.player.floor = 0
    const splash = at(a.x + 5, a.y)
    sound(g, splash, '石の着水音', 8)
    ticks(g, 1)
    expect(a.target).toEqual(splash)
    expect(a.combat?.quarry).toBeUndefined()
    expect(a.combat?.returnUntil).toBeUndefined()
    expect(a.search).toBe(180)
    g.player.floor = -1
    ticks(g, 195)
    expect(a.search).toBe(0)
    expect(distance(a, a.home)).toBeGreaterThan((i + 1) * 3.5)
    expect(a.combat?.returnUntil).toBeGreaterThan(g.tick)
  }
  ticks(g, 620)
  expect(distance(a, a.home)).toBeLessThan(0.12)
  expect(active(a, g.player, [])).toBe(false)
})

test('21B　プレイヤーが階を変えると、人狼は横木を見ても新たに別の戸を狙わない', () => {
  const { g, a } = pursuit('人狼')
  ticks(g, 1)
  const front: Prop = {
    ...at(513, 1510),
    id: 'front',
    house: 'house',
    kind: 'door',
    name: '戸',
    barred: true,
    w: 0.3,
    h: 2,
    hp: 60,
    items: [],
  }
  addProp(g, front)
  addProp(g, { ...front, id: 'back', x: 516, y: 1513, barred: false })
  g.player.floor = -1
  ticks(g, 1)
  expect(a.target).toEqual(g.spawn)
  expect(a.combat?.entry).toBeUndefined()
  expect(g.noises.some((n) => n.name === '窓の外の息')).toBe(false)
  ticks(g, 480)
  expect(distance(a, a.home)).toBeLessThan(0.12)
})
