import { expect, test } from 'vitest'
import { advanceHappenings, overnight, sunken } from '../src/game/happenings'
import { distance, type Game, type Pos, pos } from '../src/game/model'
import { reach } from '../src/ui/interact'
import { parse } from '../src/save/check'
import { depthOf, lotPoint } from '../src/world/frontage'
import { wading } from '../src/game/shore'
import { biome } from '../src/world/biome'
import { blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'
import { start, step } from './journey'
import { valley518 } from './sharedValley'

const world = (seed = 518) => start(valley518(), seed, '従士')
const barred = (g: Game) => g.props.filter((b) => b.kind === 'window' && b.barred).map((b) => b.id)
const morning = (g: Game, n: number) => {
  g.time = (n * 24 + 7) * 3600
  overnight(g)
}

test('旅の初日の朝は何も変わらない。初日の時刻で一日を進めても止まらない', () => {
  const g = world()
  const before = barred(g)
  morning(g, 0)
  expect(barred(g)).toEqual(before)
  expect(g.happened).toBeUndefined()
  g.time = 5.99 * 3600
  g.actors = []
  for (let i = 0; i < 200; i++)
    step(g, { x: 0, y: 0, aim: g.spawn, run: false, attack: false, guard: false, push: false })
  expect(g.time).toBeGreaterThan(6 * 3600)
})

test('一晩明けると離れた家の窓が塞がれ、火の付いた蝋燭が残る。同じ朝は一度だけ', () => {
  const g = world()
  const before = new Set(barred(g))
  morning(g, 1)
  const added = barred(g).filter((id) => !before.has(id))
  expect(added.length).toBeGreaterThan(1)
  const homes = new Set(added.map((id) => g.props.find((b) => b.id === id)!.house))
  for (const id of homes)
    expect(
      distance(
        g.houses.find((h) => h.id === id)!,
        g.player,
      ),
    ).toBeGreaterThan(34)
  const candle = g.props.filter((b) => b.name === '見覚えのない蝋燭')
  expect(candle).toHaveLength(1)
  expect(inside(g, candle[0]!)).toBeDefined()
  expect(candle[0]!.fuel).toBeGreaterThan(g.time)
  const saved = parse(JSON.stringify(g))
  for (const run of [g, saved]) {
    const state = JSON.stringify(run.props)
    overnight(run)
    expect(JSON.stringify(run.props)).toBe(state)
  }
  morning(g, 2)
  expect(g.happened).toEqual(['night-1', 'night-2'])
})

const near = (body: Pos | undefined, q: Pos) => !!body && distance(body, q) < 3.4
test('泥炭の沼では、見えている遺体のいくつかが近くで水から出る。遺体ごとに一度だけで、掴まれると足が止まる', () => {
  const g = world()
  g.actors = []
  const p = g.player
  const grabbed: string[] = []
  let quiet = 0,
    lain = 0
  const marks = g.props.filter((b) => b.name === '沈んだ家' || b.name === '沈んだ杭')
  for (const b of marks) {
    const body = sunken(g, b)
    const middle = body ?? b
    const spot = [0, 1, 2, 3, 4, 5, 6, 7]
      .map((i) => at(middle.x + Math.cos(i) * 2.6, middle.y + Math.sin(i) * 2.6))
      .find(
        (q) =>
          biome(q.x, q.y) === 'bog' &&
          !blocked(g, q) &&
          // 並んだ杭の別の遺体を起こさない場所から近づく。
          marks.every((m) => m === b || !near(sunken(g, m), q)),
      )
    if (!spot) continue
    Object.assign(p, spot, { moving: true })
    const before = g.actors.length
    for (let i = 0; i < 40; i++) {
      g.tick = i * 10
      advanceHappenings(g)
    }
    expect(g.actors.length - before).toBeLessThanOrEqual(1)
    if (g.actors.length > before) {
      expect(body).toBeDefined()
      expect(pos(g.actors.at(-1)!)).toEqual(body)
      expect(sunken(g, b)).toBeUndefined()
      grabbed.push(b.id)
    } else {
      if (body) lain++
      expect(sunken(g, b)).toEqual(body)
      quiet++
    }
  }
  expect(grabbed.length).toBeGreaterThan(8)
  // 動かないまま沈んでいる遺体もあり、見ただけでは区別できない。
  expect(lain).toBeGreaterThan(5)
  expect(quiet).toBeGreaterThan(grabbed.length)
  const saved = parse(JSON.stringify(g))
  expect(marks.map((b) => sunken(saved, b))).toEqual(marks.map((b) => sunken(g, b)))
  expect(g.actors.every((a) => a.name === '溺死者' && wading(g, a))).toBe(true)
  // 手は泥の中から、脛の届く所まで寄って掴む。
  const a = g.actors[0]!
  g.actors = [a]
  Object.assign(p, at(a.x + 1, a.y), { moving: false, hp: 100 })
  const still = { x: 0, y: 0, aim: at(a.x + 9, a.y), run: false, attack: false, guard: false }
  for (let i = 0; i < 120 && p.hp === 100; i++) step(g, { ...still, push: false })
  expect(p.hp).toBeLessThan(100)
  expect(p.snare).toBeGreaterThan(0)
  const held = pos(p)
  step(g, { ...still, x: 1, push: false })
  expect(pos(p)).toEqual(held)
  expect(parse(JSON.stringify(g)).happened).toEqual(g.happened)
})

test('奥まで入って戻る時に窓が破られるのは、家ごとに一度だけ', () => {
  // 抽選はシードと家で決まる。起きる家と起きない家の両方があること。
  const land = valley518()
  let broken = 0,
    calm = 0
  for (const h of land.houses.filter((b) => b.id.startsWith('A-') || b.id.startsWith('C-'))) {
    const g = start(valley518(), 518, '従士')
    g.actors = []
    g.time = 22 * 3600
    const p = g.player
    const spots = [depthOf(h) / 2 - 1.2, -depthOf(h) * 0.25, depthOf(h) * 0.1]
    const visit = () => {
      for (const depth of spots) {
        Object.assign(p, lotPoint(h, 0, depth))
        for (let i = 0; i < 300; i++) {
          g.tick++
          advanceHappenings(g)
        }
      }
      Object.assign(p, at(h.x + 60, h.y))
      g.tick += 10
      advanceHappenings(g)
    }
    visit()
    expect(g.happened).toContain(h.id)
    const intruders = g.actors.length
    if (!intruders) {
      calm++
      continue
    }
    broken++
    const [a] = g.actors
    expect(a!.id).toBe('in-window-' + h.id)
    const pane = g.props.find((b) => b.kind === 'window' && b.house === h.id && b.open)!
    expect(pane.hp).toBe(0)
    expect(distance(a!, pane)).toBeLessThan(1)
    expect(g.noises.some((n) => n.name === '窓が破れる')).toBe(true)
    visit()
    expect(g.actors).toHaveLength(1)
    expect(parse(JSON.stringify(g)).happened).toEqual(g.happened)
  }
  expect(broken).toBeGreaterThan(0)
  expect(calm).toBeGreaterThan(broken)
})

test('地下で鍵を取って戻る時に、来る時に見た遺体が起き上がっている', () => {
  const g = world()
  g.actors = []
  const body = g.props.find((b) => b.id === 'under-A-x0')!
  const chest = g.props.find((b) => b.id === 'under-A-k0')!
  const p = g.player
  Object.assign(p, pos(chest))
  const wait = () => {
    for (let i = 0; i < 60; i++) {
      g.tick++
      advanceHappenings(g)
    }
  }
  // 鍵を取るまでは、どれだけ待っても動かない。
  const spots: { x: number; y: number }[] = []
  for (let a = 0; a < 16; a++)
    for (const r of [10, 12, 14, 16])
      spots.push({
        x: body.x + r * Math.cos((a * Math.PI) / 8),
        y: body.y + r * Math.sin((a * Math.PI) / 8),
      })
  for (const q of spots) {
    Object.assign(p, q)
    wait()
  }
  expect(body.hp).toBeGreaterThan(0)
  p.items.push(chest.items.splice(0, 1)[0]!)
  for (const q of spots) {
    Object.assign(p, q)
    wait()
  }
  expect(body.hp).toBe(0)
  expect(g.actors.map((a) => a.id)).toEqual(['in-under-A'])
  expect(distance(g.actors[0]!, body)).toBeLessThan(0.01)
  expect(g.happened).toEqual(['under-A'])
  // 遺体のあった所を調べる操作も残らない。
  Object.assign(p, pos(body))
  expect(reach(g)).not.toContain(body)
})
