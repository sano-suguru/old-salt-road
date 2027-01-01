import { begun, closest, done, ends, strikes, type Fall } from '../world/fall.ts'
import { dropping, landed, landing } from '../world/collapse.ts'
import { collapses } from '../world/regions/collapses.ts'
import { falls } from '../world/regions/falls.ts'
import type { Pos } from '../world/site.ts'
import { runner } from './events.ts'
import { recordProgress } from './cause.ts'
import type { Game } from './game.ts'
import { harmHero } from './hurt.ts'
import { rate } from './state.ts'
import { hurtFoe } from './strike.ts'

// 施設が崩れる出来事。音と揺れと傾きで知らせてから倒れる。始まれば、途中で保存しても続きから進む。
runner((g) => {
  for (const f of falls) {
    if (g.flag(done(f))) continue
    const from = g.flag(begun(f))
    if (!from) {
      if (due(g, f)) begin(g, f)
      continue
    }
    const t = g.tick - from,
      warn = Math.round(f.warn * rate)
    if (t === strikes(f)) strike(g, f)
    if (t >= ends(f)) {
      settle(g, f)
      continue
    }
    if (t < warn) creak(g, f, t, warn)
    else if (t === warn) g.sound('tendon', spot(g, f, 0), 34, { far: 60, stuff: 'rope' })
  }
})
// 橋、支柱、籠などが落ちる進み具合。着いたら、残る物を置く。
runner((g) => {
  for (const c of collapses(g.site)) {
    if (g.flag(landed(c))) continue
    const from = g.flag(dropping(c))
    if (!from) {
      if (c.on && g.flag(c.on)) g.state.flags[dropping(c)] = Math.max(1, g.tick)
    } else if (g.tick - from >= landing(c)) {
      g.set(landed(c))
      // 杭が折れた音はすでに敵に届いた。着地の音で二度は呼ばない。
      if (c.id === 'mast') {
        const p = { layer: 0, x: c.x, y: c.y, z: g.space.ground(0, c.x, c.y) }
        g.sound('crash', p, 0, { stuff: 'wood', far: 34 })
      }
      if (c.rest) free(g)
    }
  }
})
const spot = (g: Game, f: Fall, u: number): Pos => {
  const x = f.x + Math.cos(f.turn) * u,
    y = f.y + Math.sin(f.turn) * u
  return { layer: 0, x, y, z: g.space.ground(0, x, y) }
}
// 洞の中の、倒れる先の真下。
const overhead = (g: Game, f: Fall): Pos => {
  const { layer } = g.state.hero,
    { x, y } = spot(g, f, f.hit.to)
  return { layer, x, y, z: g.space.ground(layer, x, y) + 2 }
}
const away = (g: Game, f: Fall) => {
  const h = g.state.hero
  const p = closest(f, h)
  return h.layer ? 1e9 : Math.hypot(h.x - p.x, h.y - p.y)
}
// 真下の洞から崩した者が、まだ洞の中にいるか。
const below = (g: Game, f: Fall) =>
  g.state.hero.layer > 0 && !!f.under && g.flag(f.under.flag) > 0 ? f.under : undefined
function due(g: Game, f: Fall) {
  const { state } = g
  if (f.under && g.flag(f.under.flag)) return true
  if (f.fire !== undefined)
    for (const b of state.blazes)
      if (!b.layer && Math.hypot(b.x - f.x, b.y - f.y) < f.fire + b.r) return true
  // 見ていない所で崩れると、道が増えた理由が分からない。
  return (
    state.hero.dead === undefined &&
    !state.hero.asleep &&
    away(g, f) < f.near &&
    f.when.some((k) => g.flag(k))
  )
}
function begin(g: Game, f: Fall) {
  g.set(begun(f), Math.max(1, g.tick))
  g.sound('creak', spot(g, f, 0), 30, { stuff: 'wood', far: 60 })
  const under = below(g, f)
  if (under || away(g, f) < 46) g.say((under ?? f).warned)
}
function creak(g: Game, f: Fall, t: number, warn: number) {
  if (t % 13 === 0 && below(g, f)) g.sound('creak', overhead(g, f), 0, { stuff: 'wood', far: 30 })
  if (t % 13 === 0)
    g.sound(t % 26 ? 'crack' : 'creak', spot(g, f, 0), 26, {
      stuff: 'wood',
      far: 60,
      vary: 0.4,
      who: f.id,
    })
  if (t % 8 === 0 && (below(g, f) || away(g, f) < 46))
    g.news.push({ kind: 'shake', force: 0.12 + (0.3 * t) / warn, long: 10 })
}
// 倒れた向きの左右へ、はじき出される。範囲の外なら undefined。
function caught(f: Fall, p: Pos) {
  const { from, to, half } = f.hit,
    c = Math.cos(f.turn),
    s = Math.sin(f.turn),
    x = p.x - f.x,
    y = p.y - f.y,
    u = x * c + y * s,
    v = y * c - x * s
  if (p.layer || u < from || u > to || Math.abs(v) > half) return undefined
  return f.turn + (v < 0 ? -1 : 1) * (Math.PI / 2)
}
// 地面に着いた時。下にいる者を潰す。
function strike(g: Game, f: Fall) {
  const { from, to } = f.hit
  g.sound('collapse', spot(g, f, (from + to) / 2), 46, { stuff: 'wood', far: 90, who: f.id })
  for (const u of [from, to]) g.sound('collapse', spot(g, f, u), 0, { stuff: 'rubble', far: 40 })
  if (below(g, f)) g.sound('collapse', overhead(g, f), 0, { stuff: 'rubble', far: 60 })
  if (below(g, f) || away(g, f) < 60) g.news.push({ kind: 'shake', force: 1.2, long: 34 })
  for (const o of g.active) {
    if (o.dead !== undefined || o.aloft) continue
    const way = caught(f, o)
    if (way !== undefined)
      hurtFoe(g, o, { harm: 120, how: 'crush', weight: 120, from: way, by: '' })
  }
  const way = caught(f, g.state.hero)
  if (way !== undefined)
    harmHero(g, { harm: 38, how: 'crush', from: way, by: '', heavy: true, push: 3 })
}
// 残骸に変わる時。
function settle(g: Game, f: Fall) {
  const { hero } = g.state
  g.set(done(f), 1)
  const under = below(g, f)
  if (under || away(g, f) < 60) {
    g.say((under ?? f).told)
    recordProgress(g, (under ?? f).opened)
  }
  if (caught(f, hero) !== undefined) {
    // 足場ごと落ちた分は下敷きの傷に含める。落下の傷を重ねると、傷のない体でも死ぬ。
    hero.z = g.space.stand(0, hero.x, hero.y, g.space.ground(0, hero.x, hero.y) + 0.6)
    hero.vz = 0
  }
  free(g)
}
// 残骸と重なった体を、いちばん近い空いた所へ出す。
function free(g: Game) {
  for (const p of [g.state.hero, ...g.active.filter((o) => o.dead === undefined && !o.aloft)]) {
    if (g.space.free(p.layer, p.x, p.y, p.z, 0.26)) continue
    for (let i = 1; i < 96; i++) {
      const r = 0.3 * Math.ceil(i / 12),
        a = (i / 12) * Math.PI * 2,
        x = p.x + Math.cos(a) * r,
        y = p.y + Math.sin(a) * r,
        z = g.space.stand(p.layer, x, y, p.z)
      if (!g.space.free(p.layer, x, y, z, 0.26)) continue
      Object.assign(p, { x, y, z })
      break
    }
  }
}
