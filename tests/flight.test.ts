import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { valley518 } from './sharedValley'
import { start, step, type Controls } from './journey'
import { distance, pos, type Game, type Job, type Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { wound, breakPart, projectiles } from '../src/game/strikes'
import { openGround, raycast } from '../src/game/airspace'
import { at } from '../src/world/terrain'
import { addProp } from '../src/world/space'

const world = valley518()
function setup(x = 1480, y = 380, hour = 15, job: Job = '従士') {
  const g = start(structuredClone(world), 518, job)
  Object.assign(g.player, { x, y })
  g.time = 3600 * hour
  return g
}
const actor = (g: Game, id = 'm12') => g.actors.find((a) => a.id === id)!
function advance(g: Game, n: number, input?: Partial<Controls>) {
  for (let i = 0; i < n; i++) {
    step(g, {
      x: 0,
      y: 0,
      aim: pos(g.player),
      attack: false,
      guard: false,
      push: false,
      run: false,
      ...input,
    })
  }
}
function until(g: Game, condition: () => boolean, limit = 450) {
  const end = g.tick + limit
  while (g.tick < end && g.player.hp > 0 && !condition()) advance(g, 1)
  if (!condition())
    throw new Error(
      JSON.stringify([g.tick, g.player.hp, actor(g), actor(g, 'm13'), actor(g, 'm14')]),
    )
}
// 何もせずに立っていた時に、翼が当たる tick。
function contact(g: Game) {
  const copy = structuredClone(g)
  const from = copy.tick
  while (copy.player.hp === 100 && copy.tick < from + 300) advance(copy, 1)
  return copy.tick - from
}
function roof(g: Game, x: number, y: number) {
  const b: Prop = {
    ...at(x, y),
    id: 'shelter',
    name: '庇',
    kind: 'roof',
    w: 2,
    h: 2,
    hp: 50,
    items: [],
  }
  addProp(g, b)
  return b
}
test('北塔を離れた翼は中庭の予告中に足元を追い、48tick後に固定した進路を横切っても曲がらない', () => {
  const g = setup()
  const a = actor(g)
  advance(g, 6)
  expect(a.y).toBeGreaterThan(a.home.y)
  until(g, () => a.combat?.flight?.phase === 'warn')
  expect(a.windup).toBe(48)
  expect(a.target).toEqual(pos(g.player))
  expect(g.noises.some((n) => n.name === '翼をたたむ')).toBe(true)
  advance(g, 24)
  const save = parse(JSON.stringify(g))
  for (const run of [g, save]) {
    const w = actor(run)
    Object.assign(run.player, at(1481, 380))
    advance(run, 23)
    expect(distance(w.target!, run.player)).toBeLessThan(1e-6)
    expect(w.windup).toBe(1)
    const aim = at(1481.1, 380)
    Object.assign(run.player, aim)
    advance(run, 1)
    expect(w.combat!.flight!.phase).toBe('dive')
    expect(distance(w.target!, aim)).toBeLessThan(1e-6)
    Object.assign(run.player, at(1485, 380))
    until(run, () => w.z === 0, 42)
    expect(distance(w, aim)).toBeLessThan(1e-6)
    expect(w.cooldown).toBe(90)
    expect(w.combat!.flight!.hits).not.toContain(g.player.id)
  }
  expect(save.actors).toEqual(g.actors)
}, 15000)
test('14mを42tickで降下。着地前の保存からも一撃で止まり90tick後に離陸', () => {
  const g = setup(1480.5, 363.5)
  const a = actor(g)
  g.actors = [a]
  until(g, () => !!a.windup)
  expect(a.combat?.dash).toBeCloseTo(14)
  advance(g, 48 + 41)
  expect(a.z).toBeGreaterThan(0)
  expect(g.player.hp).toBeLessThan(70)
  expect(a.combat!.flight!.hits).toEqual(['player'])
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    const w = actor(run)
    advance(run, 1)
    expect(w.z).toBe(0)
    expect(w.cooldown).toBe(90)
    advance(run, 90)
    expect(w.z).toBe(0)
    expect(run.player.hp).toBeGreaterThan(67)
    advance(run, 1)
    expect(w.z).toBeGreaterThan(0)
  }
})
test('真上にいる相手へも、途中の姿が見える速さで降りる', () => {
  const g = setup(1480.5, 363.5)
  const a = actor(g)
  g.actors = [a]
  until(g, () => !!a.windup)
  Object.assign(g.player, pos(a))
  a.target = pos(g.player)
  a.combat!.dash = 0.2
  advance(g, 48)
  const heights = [a.z!]
  while (a.z! > 0 && heights.length < 60) {
    advance(g, 1)
    heights.push(a.z!)
  }
  expect(heights.length).toBeGreaterThan(12)
  expect(Math.max(...heights.slice(1).map((z, i) => heights[i]! - z))).toBeLessThanOrEqual(0.41)
  expect(a.cooldown).toBe(90)
})
test('接触の1 tick前に飛行敵を倒すと急降下を回避でき、同一 tick では相打ちになる', () => {
  const g = setup(1480.5, 363.5)
  actor(g).hp = 32
  advance(g, contact(g) - 9)
  // 北東から来る翼に片手剣の振り始めを当てる。
  const swing = { attack: true, aim: at(1485.15, 365.34) }
  const early = parse(JSON.stringify(g))
  advance(early, 1, swing)
  advance(early, 7)
  expect(actor(early).hp).toBe(0)
  advance(early, 4)
  expect(early.player.hp).toBe(100)

  advance(g, 1)
  advance(g, 1, swing)
  advance(g, 6)
  expect(g.player.windup).toBe(1)
  expect(actor(g).combat?.flight?.phase).toBe('dive')
  expect(g.player.hp).toBe(100)
  const saved = JSON.stringify(g)
  for (const run of [g, parse(saved)]) {
    advance(run, 1)
    expect(actor(run).hp).toBe(0)
    expect(run.player.hp).toBe(69)
    advance(run, 4)
    expect(run.noises.filter((n) => n.name === '負傷')).toHaveLength(1)
  }
  const fatal = parse(saved)
  fatal.player.hp = 31
  advance(fatal, 1)
  expect([fatal.player.hp, actor(fatal).hp]).toEqual([0, 0])
  const resumed = parse(JSON.stringify(fatal))
  advance(resumed, 1)
  expect(resumed.props.filter((b) => b.name === '遺された荷')).toHaveLength(1)
})
test('弓兵が降下と同時に放つ矢も相打ちになる', () => {
  const g = setup(1480.5, 363.5, 15, '弓兵')
  actor(g).hp = 1
  const draw = { guard: true, aim: at(1483.39, 362.71) }
  advance(g, contact(g) - 1, draw)
  expect(g.player.hp).toBe(100)
  advance(g, 1, { ...draw, attack: true })
  expect(actor(g).hp).toBe(0)
  expect(g.player.hp).toBe(66)
})
test('剣が命中した tick でガーゴイルの滑空攻撃も1回だけ成立する', () => {
  const g = setup(1466, 1531, 20)
  const a = actor(g, 'm13')
  a.hp = 1
  advance(g, 36)
  advance(g, 1, { attack: true, aim: at(1469, 1528) })
  advance(g, 6)
  expect(a.combat?.flight?.phase).toBe('dive')
  expect(g.player.hp).toBe(100)
  advance(g, 1)
  expect(a.hp).toBe(0)
  expect(g.player.hp).toBe(85)
  advance(g, 4)
  expect(g.noises.filter((n) => n.name === '負傷')).toHaveLength(1)
})
test('天候と時刻、巡航途中の雨、離れた区画の休止と復帰', () => {
  const g = setup(1480, 380, 14)
  const a = actor(g)
  g.actors = [a]
  advance(g, 45)
  expect(pos(a)).toEqual(a.home)
  g.time = 15 * 3600
  g.weather = '霧'
  advance(g, 18)
  expect(pos(a)).toEqual(a.home)
  g.weather = '晴れ'
  advance(g, 18)
  const spot = pos(a)
  expect(distance(spot, a.home)).toBeGreaterThan(0)
  g.weather = '雨'
  advance(g, 60)
  expect(a.combat?.flight?.phase).toBe('perch')
  expect(a.z).toBe(0)
  Object.assign(g.player, g.spawn)
  g.time = 6 * 3600
  g.weather = '晴れ'
  advance(g, 120)
  const rest = pos(a)
  const copy = parse(JSON.stringify(g))
  advance(copy, 120)
  expect(pos(actor(copy))).toEqual(rest)
  Object.assign(copy.player, at(1480, 380))
  advance(copy, 18)
  expect(actor(copy).z).toBeGreaterThan(0)
})
test('予告前から屋根下なら候補から外し、途中で庇を足せば攻撃を中止して横へ降りる', () => {
  const g = setup()
  const a = actor(g)
  g.actors = [a]
  const b = roof(g, 1480, 380)
  advance(g, 310)
  expect(g.player.hp).toBe(100)
  expect(a.combat?.flight?.attack).toBeUndefined()
  b.hp = 0
  until(g, () => !!a.windup)
  b.hp = 50
  advance(g, 49)
  const dir = a.angle
  for (let n = 0; n < 42 && a.combat?.flight?.phase === 'dive'; n++) {
    expect(a.angle).toBe(dir)
    advance(g, 1)
  }
  expect(a.combat?.flight?.phase).toBe('glide')
  const landing = pos(a.target!)
  expect(openGround(g, landing, 1)).toBe(true)
  expect(distance(landing, b)).toBeGreaterThan(1)
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    const w = actor(run)
    Object.assign(run.player, landing)
    until(run, () => w.z === 0, 24)
    expect(w.cooldown).toBe(90)
    expect(distance(w, landing)).toBeLessThan(1e-6)
    expect(run.player.hp).toBe(100)
    expect(w.combat?.flight?.hits).toEqual([])
  }
})
test('人より露天の死体を優先し、食事をやり直さない。黒騎士からの攻撃後は門内を避ける', () => {
  const g = setup(1475, 403)
  const a = actor(g)
  const knight = g.actors.find((v) => v.name === '黒騎士')!
  const meal = g.actors.find((v) => v.name === '歩く死者')!
  g.actors = [a, knight, meal]
  Object.assign(meal, at(1480, 394))
  wound(g, meal, meal.hp)
  until(g, () => !!a.windup)
  expect(a.combat!.snack).toBe(meal.id)
  until(g, () => a.z === 0)
  expect(a.combat!.feast).toBe(90)
  Object.assign(g.player, at(1483, 380))
  advance(g, 50)
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    const w = actor(run)
    advance(run, 40)
    expect(actor(run, meal.id).combat?.eaten).toBe(true)
    expect(w.hp).toBeLessThan(200)
    expect(w.combat?.retreat).toBeGreaterThan(run.tick)
    Object.assign(run.player, at(1483, 394))
    advance(run, 60)
    expect(w.z).toBe(6)
    expect(w.windup).toBeFalsy()
  }
})
test('退避中に門外で予告を受けて門内へ走ったら、翼は門外に降りる', () => {
  const g = setup(1480, 402, 7)
  const w = actor(g)
  g.actors = [w]
  const gate = g.props.find((b) => b.kind === 'door' && b.name === '城門')!
  gate.open = true
  delete gate.barred
  Object.assign(w, at(1480, 390))
  w.combat = { retreat: 900, flight: { phase: 'cruise', route: 4, progress: 0 } }
  until(g, () => !!w.windup, 3)
  expect(w.target).toEqual(pos(g.player))
  const restored = parse(JSON.stringify(g))
  for (const run of [g, restored]) {
    const wing = actor(run)
    for (let i = 0; i < 40; i++)
      step(run, {
        x: 0,
        y: -1,
        run: true,
        attack: false,
        guard: false,
        push: false,
        aim: pos(wing),
      })
    advance(run, 8)
    expect(run.player.y).toBeLessThan(397)
    expect(wing.combat!.flight!.phase).toBe('dive')
    expect(wing.target!.y).toBeGreaterThanOrEqual(gate.y)
    until(run, () => wing.z === 0, 42)
    expect(wing.y).toBeGreaterThanOrEqual(gate.y)
    expect(wing.combat!.flight!.hits).toEqual([])
    expect(run.player.hp).toBe(100)
  }
  expect(restored.actors).toEqual(g.actors)
})
test('西門の滑空で軍馬が向き直る。柱が崩れたら地面に留まり、建て直した柱を登る', () => {
  const g = setup(1466, 1531, 14)
  const a = actor(g, 'm13')
  const horse = g.actors.find((b) => b.name === '首のない軍馬')!
  g.actors = [a, horse]
  advance(g, 30)
  expect(a.windup).toBeFalsy()
  g.time = 20 * 3600
  until(g, () => !!a.windup)
  expect(a.windup).toBe(27)
  advance(g, 27)
  expect(a.combat?.flight?.phase).toBe('dive')
  Object.assign(g.player, at(1479, 1532))
  until(g, () => !a.z)
  expect(a.cooldown).toBe(54)
  expect(g.player.hp).toBe(100)
  advance(g, 1)
  expect(horse.windup).toBe(30)
  const direction = horse.angle
  advance(g, 30)
  expect(horse.angle).toBe(direction)
  until(g, () => a.combat?.flight?.phase === 'climb')
  advance(g, 24)
  expect(a.z).toBeCloseTo(1.4)
  const posts = g.props.filter((b) => b.kind === 'post' && distance(a.home, b) < 4)
  for (const b of posts) breakPart(g, b, 100)
  advance(g, 1)
  expect(a.cooldown).toBe(30)
  expect(a.z).toBe(0)
  advance(g, 80)
  expect(a.z).toBe(0)
  const copy = parse(JSON.stringify(g))
  for (const run of [g, copy]) {
    const b = actor(run, 'm13')
    addProp(run, { ...posts[0]!, hp: 60, id: 'replacement' })
    until(run, () => b.combat?.flight?.phase === 'climb')
    advance(run, 60)
    expect(b.z).toBe(3.5)
  }
})
test('塔で力尽きた個体は攻撃を打ち切り、地面へ落ちる', () => {
  const g = setup()
  const a = actor(g)
  wound(g, a, a.hp)
  expect(a.z).toBe(0)
  expect(openGround(g, a, 0.3)).toBe(true)
  expect(a.combat?.flight).toBeUndefined()
})
test('上向きの射線と実際の矢は同じ屋根で止まる。庇の真下と壁の上は通る', () => {
  const g = setup()
  const a = actor(g)
  g.actors = [a]
  const origin = pos(g.player)
  const far = at(origin.x + 4, origin.y)
  const b = roof(g, origin.x, origin.y)
  expect(raycast(g, origin, far, 1, 1)).toBe(Infinity)
  expect(raycast(g, origin, origin, 1, 7)).toBeCloseTo(0.25)
  b.kind = 'wall'
  expect(raycast(g, origin, far, 4, 4)).toBe(Infinity)
  b.kind = 'roof'
  Object.assign(a, origin)
  function shoot() {
    g.shots.push({ ...origin, dx: 0, dy: 0, dz: 1, z: 1, item: 'bow', range: 14 })
    for (let i = 0; i < 20 && g.shots.length; i++) projectiles(g)
    expect(g.shots).toHaveLength(0)
  }
  shoot()
  expect(a.hp).toBe(200)
  b.hp = 0
  expect(raycast(g, origin, origin, 1, 7)).toBe(Infinity)
  shoot()
  expect(a.hp).toBeLessThan(200)
  expect(raycast(g, a.home, a.home, 1, 7)).toBeCloseTo(1.44 / 6)
})
test('門が開いていても門外に残った人は斬らない', () => {
  const g = setup(1480, 400.5)
  const knight = g.actors.find((a) => a.name === '黒騎士')!
  g.actors = [knight]
  const gate = g.props.find((b) => b.name === '城門' && b.kind === 'door')!
  gate.open = true
  advance(g, 24)
  expect(knight.combat?.quarry).toBeUndefined()
  g.player.y = 399.5
  advance(g, 24)
  expect(knight.combat?.quarry).toBe(g.player.id)
})
test('昼の止まり場が落ちた時だけ20損傷。倒れた個体に飛行中の情報を残さない', () => {
  for (const hp of [62, 12]) {
    const g = setup(1466, 1531, 14)
    const a = actor(g, 'm13')
    g.actors = [a]
    a.hp = hp
    const b = g.props.find((p) => p.name === '西門の軒')!
    const posts = g.props.filter((p) => p.kind === 'post' && distance(p, b) < 3.2)
    expect(posts).toHaveLength(2)
    advance(g, 1)
    expect(a.combat?.flight?.roof).toBe(b.id)
    breakPart(g, posts[0]!, 100)
    advance(g, 25)
    expect(b.falls).toBeUndefined()
    expect(a.hp).toBe(hp)
    breakPart(g, posts[1]!, 100)
    advance(g, 1)
    expect(b.falls).toBe(g.tick + 24)
    advance(g, 23)
    expect(a.hp).toBe(hp)
    advance(g, 1)
    expect(b.hp).toBe(0)
    expect(a.hp).toBe(Math.max(0, hp - 20))
    expect(a.z).toBe(0)
    if (a.hp) expect(a.cooldown).toBe(30)
    else expect(a.combat?.flight).toBeUndefined()
    const resumed = parse(JSON.stringify(g))
    advance(resumed, 3)
    expect(actor(resumed, 'm13').hp).toBe(Math.max(0, hp - 20))
  }
})
test('北塔の縁の飛行個体を倒した投槍は地上の死体に一つだけ残る', () => {
  const g = setup(1494, 365.4)
  const a = actor(g)
  g.actors = [a]
  a.y = 358.4
  a.hp = 30
  const length = Math.hypot(7, 6)
  const cargo = stack('spear', 'javelin')
  cargo.wear = 24
  g.shots.push({
    ...pos(g.player),
    dx: 0,
    dy: -7 / length,
    dz: 6 / length,
    z: 1,
    item: 'javelin',
    range: 12,
    cargo,
  })
  for (let t = 0; g.shots.length && t < 22; t++) projectiles(g)
  expect(a.hp).toBe(0)
  expect(openGround(g, a, 0.3)).toBe(true)
  const bags = g.props.filter((b) => b.items.includes(cargo))
  expect(bags).toHaveLength(1)
  expect(pos(bags[0]!)).toEqual(pos(a))
  expect(cargo.wear).toBe(24)
})
