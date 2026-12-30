import { describe, expect, it } from 'vitest'
import { foeOf } from '../src/sim/data/foes.ts'
import type { Game } from '../src/sim/game.ts'
import { rate, type Foe } from '../src/sim/state.ts'
import { mouths, plan, seat } from '../src/world/regions/heart/index.ts'
import { core } from '../src/world/regions/heart/mains.ts'
import { quay } from '../src/world/regions/marsh/land.ts'
import { workings } from '../src/world/regions/marsh/village.ts'
import { hunting, put, run, village } from './sim-arena.ts'

const digger = { x: 1066, y: 502 }
// ボスと戦う場所で、主人公にもボスにも動ける広さがあることを確かめる。
type Spot = { x: number; y: number }
const place = (g: Game, layer: number, p: Spot, z = g.space.ground(layer, p.x, p.y)) =>
  Object.assign(g.state.hero, { layer, ...p, z, vx: 0, vy: 0, hp: 100 })
// 始まりの場所から、主人公が歩いて行ける所を格子で集める。
function walkable(g: Game, layer: number, from: Spot, inside: (p: Spot) => boolean) {
  const size = 0.5,
    seen = new Set<string>(),
    out: Spot[] = [],
    list = [[Math.round(from.x / size), Math.round(from.y / size)]]
  for (const [i, j] of list) {
    const p = { x: i! * size, y: j! * size },
      key = `${i} ${j}`
    if (seen.has(key)) continue
    seen.add(key)
    if (!inside(p) || !g.space.free(layer, p.x, p.y, g.space.ground(layer, p.x, p.y), 0.24, 1.7))
      continue
    out.push(p)
    list.push([i! + 1, j!], [i! - 1, j!], [i!, j! + 1], [i!, j! - 1])
  }
  return out
}
// 決めた場所から追わせ、攻撃の届く所へ入るか、攻撃が当たるまでの秒数を測る。
function chased(
  g: Game,
  kind: string,
  from: Spot,
  to: Spot,
  most: number,
  done: (f: Foe, hit: boolean) => boolean,
) {
  const { hero } = g.state,
    { layer } = hero,
    names = new Set(foeOf(kind).blows.map((b) => b.name))
  place(g, layer, to)
  g.state.foes = g.state.foes.filter((f) => f.kind !== kind)
  g.active = []
  // 鼓動の直後から始め、次の鼓動の大技で足を止める時間も含めて測る。
  if (kind === 'sexton') g.state.beat.next = g.state.time + 8.4 / 80
  const f = put(g, kind, from.x - to.x, from.y - to.y, hunting(g)),
    start = g.tick
  let ok = false
  run(
    g,
    most * rate,
    () => {
      // 傷も押しも受けず、血も溜めずに、同じ所に立ち続ける。
      Object.assign(hero, { ...to, vx: 0, vy: 0, hp: 100, vein: 0, wounds: [], stagger: 0 })
      delete hero.held
      Object.assign(f, { aware: 1, mind: 'chase', target: 'hero' })
      f.seen = { layer, ...to, z: hero.z, t: g.tick }
      ok ||= done(f, !!f.act && names.has(f.act.name) && f.act.struck.includes('hero'))
      return {}
    },
    () => ok,
  )
  return { ok, time: (g.tick - start) / rate, f }
}
// いちばん長い攻撃を始められる距離で、間を遮る物がない所か。
function within(g: Game, f: Foe) {
  const { hero } = g.state,
    far = Math.max(...foeOf(f.kind).blows.map((b) => b.from ?? b.reach * 0.92))
  return (
    Math.hypot(f.x - hero.x, f.y - hero.y) - 0.3 <= far &&
    g.space.ray(
      f.layer,
      { x: f.x, y: f.y, z: f.z + 1.2 },
      { x: hero.x, y: hero.y, z: hero.z + 0.93 },
      'fly',
    ) > 0.97
  )
}
const alone = (g: Game) => {
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.foes = []
  g.active = []
  g.state.beat.next = 1e9
}
const report = (f: Foe, p: Spot) =>
  `(${p.x}, ${p.y}) へ向かい (${f.x.toFixed(1)}, ${f.y.toFixed(1)}) で止まる`

describe('墓守の広間', () => {
  const hall = plan.chambers.find((c) => c.name === '脈打つ広間')!
  const inside = (p: Spot) =>
    Math.hypot((p.x - hall.x) / (hall.w / 2), (p.y - hall.y) / (hall.d / 2)) < 1
  it('正面の通路は約14 mあり、墓守がつかえずに心臓の周りを一周できる', () => {
    const g = village(),
      { layer } = mouths(g.site).gate,
      { r } = foeOf('sexton')
    const free = (x: number, y: number, wide: number) =>
      g.space.free(layer, x, y, g.space.ground(layer, x, y), wide, 2)
    // 正面の、主人公が立てる幅。
    let wide = 0
    for (let y = core.y + 9; y < core.y + 30; y += 0.1) if (free(core.x - 1, y, 0.24)) wide += 0.1
    expect(wide).toBeGreaterThan(13)
    // どの向きにも、体を通す隙間がある。
    const shut: number[] = []
    for (let deg = 0; deg < 360; deg += 3) {
      const a = (deg * Math.PI) / 180
      let room = 0
      for (let s = 11; s < 24; s += 0.1)
        if (free(core.x + Math.cos(a) * s, core.y + Math.sin(a) * s, r)) room += 0.1
      if (room < 1) shut.push(deg)
    }
    expect(shut).toEqual([])
  })
  it(
    '主人公が広間のどこに立っていても、20秒以内に攻撃の届く所まで来る',
    { timeout: 240_000 },
    () => {
      const g = village(),
        { layer } = mouths(g.site).gate
      alone(g)
      place(g, layer, seat)
      const spots = walkable(g, layer, { x: seat.x, y: seat.y + 3 }, inside).filter(
        (p) => p.x % 2 === 0 && p.y % 2 === 0,
      )
      expect(spots.length).toBeGreaterThan(60)
      const lost: string[] = []
      let worst = 0
      for (const p of spots) {
        if (Math.hypot(p.x - seat.x, p.y - seat.y) < 3) continue
        const { ok, time, f } = chased(g, 'sexton', seat, p, 20, (o, hit) => hit || within(g, o))
        if (ok) worst = Math.max(worst, time)
        else lost.push(report(f, p))
      }
      expect(lost, `届いた中で最も長い時間 ${worst.toFixed(1)}秒`).toEqual([])
    },
  )
})
describe('沼の作業台', () => {
  it('中央からどの向きへ1回避けても、水に落ちない', () => {
    expect(workings.length).toBeGreaterThan(1)
    for (const p of workings)
      for (let i = 0; i < 24; i++) {
        const g = village('knight'),
          a = (i * Math.PI) / 12
        alone(g)
        place(g, 0, p, quay + 0.9)
        const h = g.state.hero
        h.z = g.space.stand(0, p.x, p.y, h.z, 0.4)
        run(g, 40, (t) => ({
          dodge: t === 2,
          mx: t < 3 ? Math.cos(a) : 0,
          my: t < 3 ? Math.sin(a) : 0,
        }))
        const where = `${p.x} ${p.y} から ${i * 15}°: ${h.x.toFixed(1)} ${h.y.toFixed(1)} ${h.z.toFixed(1)}`
        expect(Math.abs(h.z - quay - 0.9), where).toBeLessThan(0.35)
      }
  })
  it('台のどこに立っていても、会衆がどちらから来ても腕が届く', { timeout: 240_000 }, () => {
    const g = village(),
      lost: string[] = []
    // 会衆の居場所と、追った先で居ることのある北、北東、南東の水面。
    for (const from of [
      { x: 755.2, y: 562.7 },
      { x: 751, y: 551 },
      { x: 764.5, y: 552 },
      { x: 762, y: 580 },
    ])
      for (const p of workings)
        for (const [dx, dy] of [
          [0, 0],
          [1.8, 0],
          [-1.8, 0],
          [0, 1.8],
          [0, -1.8],
        ] as const) {
          const to = { x: p.x + dx, y: p.y + dy }
          // 前の試行で呼ばれた溺死者を残さない。
          alone(g)
          place(g, 0, to, quay + 0.9)
          const { ok, f } = chased(g, 'congregation', from, to, 30, (o, hit) => {
            o.home = { ...o.home, x: 755.2, y: 562.7 }
            return hit
          })
          if (!ok) lost.push(report(f, to))
        }
    expect(lost).toEqual([])
  })
})
// 突進で倒れた支柱を残さないように、1か所ごとに掘り場を元へ戻す。
function dig(from: Spot, to: Spot, most: number, done: (g: Game, f: Foe) => boolean) {
  const g = village()
  alone(g)
  place(g, face(g), to)
  return chased(g, 'golm', from, to, most, (f) => done(g, f))
}
const face = (g: Game) => g.site.survey.caves.findIndex((c) => c.plan.id === 'mine-deep') + 1
const pit = (p: Spot) => Math.hypot((p.x - 1067) / 18, (p.y - 504) / 11.5) < 1
// 掘り場の東側で、主人公と坑夫長の両方が立てる所。
function east() {
  const g = village()
  alone(g)
  place(g, face(g), digger)
  return walkable(g, face(g), digger, pit).filter(
    (p) => p.x >= 1071 && p.x % 2 === 0 && p.y % 2 === 0,
  )
}
const starts = [
  digger,
  { x: 1064, y: 509 },
  { x: 1071, y: 499 },
  { x: 1078, y: 508.5 },
  { x: 1074.5, y: 506.5 },
]
describe('坑夫長の掘り場', () => {
  it('東側のどこに立っていても、つかえずに攻撃の届く所まで来る', { timeout: 240_000 }, () => {
    const spots = east()
    expect(spots.length).toBeGreaterThan(25)
    const lost: string[] = []
    for (const p of spots) {
      // 支柱へ突進して下敷きになるのは、仕掛けどおりの動き。
      const { ok, f } = dig(digger, p, 20, (g, o) => within(g, o) || !!o.form['pinned'])
      if (!ok) lost.push(report(f, p))
    }
    expect(lost).toEqual([])
  })
  it('東側に立つ主人公へ、突進が届く', { timeout: 240_000 }, () => {
    const lost: string[] = []
    for (const p of east()) {
      // 間に支柱があれば、突進は支柱で止まる。掘り場のどこかに、当てられる位置があればよい。
      const hit = starts
        .filter((q) => Math.hypot(q.x - p.x, q.y - p.y) > 5)
        .some((q) => dig(q, p, 6, (_, o) => o.form['struck'] === 1).ok)
      if (!hit) lost.push(`(${p.x}, ${p.y})`)
    }
    expect(lost).toEqual([])
  })
})
