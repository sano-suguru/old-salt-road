import { beforeEach, describe, expect, it } from 'vitest'
import type { Thing } from '../src/render/stage.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { give, stackOf } from '../src/sim/bag.ts'
import { build, harmBuilt, plans, raise } from '../src/sim/works.ts'
import { objects } from '../src/view/objects.ts'
import { dropping, landed, landing } from '../src/world/collapse.ts'
import { collapses } from '../src/world/regions/collapses.ts'
import { partOf } from '../src/world/site.ts'
import { arena, forked, mid, reload, run, village } from './sim-arena.ts'

// 壊れた物が、その場で消えずに、落ちて残骸になること。
let g: Game
beforeEach(() => {
  g = village()
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.foes = []
  g.active = []
}, 120000)
const seen = (of: Game, k = 0) => {
  const out: Thing[] = []
  objects(of, out, () => true, k, 0)
  // 先に読み込むため、地面の下へ置いた物は数えない。
  return out.filter((t) => t.z > -60)
}
const high = (of: Thing[]) => of.reduce((s, t) => s + t.z, 0) / of.length
const list = collapses(village().site)

describe.each(list.map((c) => [c.id, c] as const))('%s', (_, c) => {
  const watch = (of: Game) => {
    const { hero } = of.state
    Object.assign(hero, { layer: c.layer, x: c.x + 6, y: c.y + 6, hp: 1e6 })
    hero.z = of.space.ground(c.layer!, hero.x, hero.y)
  }
  // 近くの物だけを数える。
  const pieces = (of: Game, k = 0) => {
    const parts = new Set(c.chunks.map((o) => o.part))
    return seen(of, k).filter((t) => parts.has(t.part) && Math.hypot(t.x - c.x, t.y - c.y) < 16)
  }
  if (c.chunks.some((part) => part.fades)) {
    it('残骸が現れる直前の描画まで、落ちる物を残す', () => {
      watch(g)
      g.set(c.on!)
      run(g, 1)
      const at = g.flag(dropping(c)) + landing(c)
      run(g, at - g.tick - 1)
      watch(g)
      const moving = c.chunks.filter((o) => o.fades).map((o) => o.part)
      const count = (k: number) => pieces(g, k).filter((t) => moving.includes(t.part)).length
      expect(g.flag(landed(c))).toBeFalsy()
      // 30 Hz の更新より細かく補間しても、着地の印より先には消えない。
      for (const k of [0, 0.5, 0.99, 1]) expect(count(k), String(k)).toBe(moving.length)
      run(g, 1)
      expect(g.flag(landed(c))).toBeTruthy()
      expect(count(0)).toBe(0)
    })
  }
  it('崩れ始めた時は元の高さにあり、下がり続けて、床に着いて残る', () => {
    watch(g)
    if (c.on) g.set(c.on)
    else {
      // 踏み抜いた時と同じに、板を抜いてから始める。
      const f = g.site.frail.find((o) => o.id === c.id)!
      if (f.split) for (const o of [f.whole, f.split]) g.remove(o.id)
      else g.set(f.id)
      g.state.flags[dropping(c)] = Math.max(1, g.tick)
    }
    const base = c.z ?? g.space.ground(c.layer!, c.x, c.y),
      first = pieces(g)
    expect(first).toHaveLength(c.chunks.length)
    first.forEach((t, i) => expect(t.z).toBeCloseTo(base + c.chunks[i]!.from[2], 1))
    let was = high(first)
    const kept = c.chunks.filter((o) => !o.fades)
    // 1コマで大きく飛ばないこと。
    let before = first
    for (let i = 0; i < landing(c) - 2; i++) {
      run(g, 1)
      watch(g)
      const now = pieces(g)
      if (now.length === before.length)
        now.forEach((t, n) => {
          const o = before[n]!
          expect(Math.hypot(t.x - o.x, t.y - o.y, t.z - o.z), c.chunks[n]!.part).toBeLessThan(0.75)
        })
      before = now
    }
    if (kept.some((o) => !o.hinge)) {
      expect(high(before)).toBeLessThan(was)
      was = high(before)
    }
    run(g, 2 * rate, () => (watch(g), {}))
    expect(g.flag(landed(c))).toBe(1)
    const rest = pieces(g)
    expect(rest).toHaveLength(kept.length)
    rest.forEach((t) => {
      // 床が抜けた時は、下の階に着くこと。
      const floor = g.space.stand(c.layer!, t.x, t.y, base - (c.inside ? 0.5 : 0), 0)
      expect(t.z - floor, t.part).toBeLessThan(0.9)
    })
    // 止まった後は動かず、保存して読み直しても残る。
    run(g, rate, () => (watch(g), {}))
    expect(pieces(g)).toEqual(rest)
    expect(pieces(reload(g))).toEqual(rest)
    for (const part of c.rest ?? [])
      expect(
        g.site.items.some((o) => o.part === part && o.layer === c.layer && g.site.shown(o)),
        part,
      ).toBe(true)
  })
})
it('綱を切った籠は、宙に残らない', () => {
  const c = list.find((v) => v.id === 'mineCage')!
  const hung = () =>
    g.site.items.filter(
      (o) =>
        o.part === 'liftCage' &&
        o.layer === c.layer &&
        g.site.shown(o) &&
        o.z - g.space.ground(o.layer, o.x, o.y) > 1,
    ).length
  expect(hung()).toBe(1)
  g.set('mineCage')
  expect(hung()).toBe(0)
  run(g, 2 * rate)
  expect(hung()).toBe(0)
  expect(g.site.items.filter((o) => o.part === 'liftCage' && g.site.shown(o))).toHaveLength(1)
})
it('使う部品は、すべて作ってある', () => {
  for (const c of list)
    for (const part of [...c.chunks.map((o) => o.part), ...(c.rest ?? [])]) partOf(part)
})
const kinds = [
  'wall',
  'fence',
  'door',
  'spikes',
  'post',
  'roof',
  'floor',
  'chest',
  'bed',
  'fire',
] as const
it('建てられる物を、すべて試す', () => {
  expect(Object.keys(plans).toSorted()).toEqual(kinds.toSorted())
})
it.each(kinds)('壊された%sは、落ちた木切れになって残る', (kind) => {
  const of = arena(),
    b = { id: 900, kind, layer: 0, x: mid.x + 2, y: mid.y, z: 0, turn: 0.3, hp: 10 }
  of.state.built.push(b)
  raise(of, b)
  const before = seen(of).length
  harmBuilt(of, b, 99)
  expect(of.state.built).toEqual([])
  const first = seen(of)
  expect(first.length).toBeGreaterThan(0)
  // 壁や屋根は、組んであった高さから落ち始める。
  if (kind === 'wall' || kind === 'roof') {
    expect(first.length).toBeGreaterThan(before * 0.8)
    expect(Math.max(...first.map((t) => t.z))).toBeGreaterThan(1.5)
  }
  run(of, 2 * rate)
  const rest = seen(of)
  expect(rest).toHaveLength(first.length)
  expect(Math.max(...rest.map((t) => t.z))).toBeLessThan(0.4)
  expect(seen(reload(of))).toEqual(rest)
})
it('倒れた杭は、先まで地面に着く', () => {
  const c = list.find((v) => v.id === 'mast')!,
    base = g.space.ground(0, c.x, c.y)
  for (let u = 0.5; u < c.dust.long!; u += 0.5) {
    const floor = g.space.ground(0, c.x + Math.cos(c.turn) * u, c.y + Math.sin(c.turn) * u)
    expect(Math.abs(floor - base), `${u} m`).toBeLessThan(0.3)
  }
})
it('壊された跡に建て直すと、木切れは残らない', () => {
  const of = arena(),
    { hero } = of.state
  const wreck = { kind: 'wall', layer: 0, y: hero.y, z: hero.z, turn: 0, t: 0 } as const
  of.state.wrecks = [
    { ...wreck, id: 901, x: hero.x + 1.6 },
    { ...wreck, id: 902, x: hero.x + 6 },
  ]
  for (const [item, n] of plans.wall.needs) give(hero.bag, stackOf(item, n))
  give(hero.bag, stackOf('hammer'))
  build(of, 'wall', hero.x + 1.5, hero.y, 0)
  expect(of.state.built).toHaveLength(1)
  expect(of.state.wrecks.map((w) => w.id)).toEqual([902])
})
it('崩れている途中で保存しても、続きが変わらない', () => {
  g.set('mineProp1')
  run(g, 4)
  const [again, whole] = forked(g, rate)
  expect(again).toEqual(whole)
})
