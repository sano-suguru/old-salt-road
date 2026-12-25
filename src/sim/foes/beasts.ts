import { dist, toward, wrap } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'
import { start, tryBlow } from './blow.ts'
import { age, idle, mood, rouse, search } from './dead.ts'
import { face, go, halt, push } from './move.ts'
import { heat, type View } from './sense.ts'

// 獣。血痕をたどる、隙を待つ、突き抜ける、縄張りを守る、誘い込む。
export function hound(g: Game, f: Foe, d: FoeDef, v: View) {
  if (rouse(g, f, v, { pause: 0.5, lose: 14 })) {
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (!t) return
    const pack = g.active.filter(
      (o) => o.kind === 'hound' && o.dead === undefined && o.mind === 'chase',
    )
    const i = pack.indexOf(f)
    // 一頭が正面で気を引き、残りが横と後ろへ回る。
    if (v.sees && v.d < 7 && v.d > 2 && pack.length > 1 && i > 0) {
      const h = g.state.hero,
        a = h.facing + Math.PI + (i - pack.length / 2) * 0.8
      go(
        g,
        f,
        d,
        { ...h, x: h.x + Math.cos(a) * 2.2, y: h.y + Math.sin(a) * 2.2 },
        { speed: d.fast * 0.8, run: true, stop: 0.5 },
      )
      if (v.d < 2.7) face(f, d, h)
      return
    }
    go(g, f, d, t, { speed: d.fast, run: v.d > 3, stop: 0.6 })
    if ((g.tick + f.seed) % 80 === 0) g.sound('bark', f, 24, { who: f.kind, by: f.id })
    return
  }
  if (f.mind === 'notice') {
    if (age(g, f) < 0.05) g.sound('growl', f, 0, { who: f.kind, far: 18 })
    return
  }
  // 血の跡をたどる。
  if (g.tick % 20 === f.seed % 20) {
    let best: (typeof g.state.marks)[number] | undefined
    for (const m of g.state.marks)
      if (
        m.kind === 'blood' &&
        m.layer === f.layer &&
        g.state.time - m.t < 6 &&
        dist(m, f) < 9 &&
        (!best || m.t > best.t)
      )
        best = m
    if (best && best.t > (f.form['trail'] ?? -1)) {
      f.form['trail'] = best.t
      f.seen = { layer: best.layer, x: best.x, y: best.y, z: best.z, t: g.tick }
      mood(g, f, 'wary')
      f.since = g.tick
    }
  }
  if (f.mind === 'wary') {
    search(g, f, d, d.walk * 1.2)
    return
  }
  idle(g, f, d)
}
export function wolf(g: Game, f: Foe, d: FoeDef, v: View) {
  if (rouse(g, f, v, { pause: 1, lose: 18 })) {
    const t = v.target
    if (!t) {
      if (f.seen) go(g, f, d, f.seen, { speed: d.walk * 1.6, stop: 1 })
      return
    }
    const hot = Math.max(
      heat(g, f, 4.2),
      g.state.hero.left?.id === 'torch' && v.d < 7 && t.id === 'hero' ? 0.5 : 0,
    )
    f.form['low'] = v.d > 6 || f.running ? 1 : 0
    // 背を向けた時、息を切らした時、打った直後に飛びかかる。
    const h = g.state.hero
    const behind = Math.abs(wrap(toward(h, f) - h.facing)) > 1.5,
      bored = age(g, f) % 9 > 7.4
    // 火を持つ相手には、息を切らすか背を向けるまで近づかない。
    if (hot > 0.3 && h.breath >= 24 && v.d < 3.6 && !(behind && bored)) {
      push(g, f, d, toward(t, f) + (f.seed % 2 ? 0.7 : -0.7), {
        speed: d.walk * 1.7,
        face: toward(f, t),
      })
      if ((g.tick + f.seed) % 70 === 0) g.sound('growl', f, 0, { who: f.kind, far: 18 })
      return
    }
    const open =
      t.id !== 'hero' ||
      (hot < 0.3 ? behind || bored : behind && bored) ||
      h.breath < 24 ||
      (hot < 0.3 && h.act && h.act.t > h.act.beat[0])
    if (open && tryBlow(g, f, d, v)) return
    if (v.d < 1.7 && tryBlow(g, f, d, v, ['slash'])) return
    if (v.d > 9) {
      go(g, f, d, t, { speed: d.fast, run: true, stop: 1 })
      return
    }
    // 円を描いて回る。
    const side = Math.floor(age(g, f) / 4 + f.seed) % 2 ? 1 : -1,
      want = 4 + hot * 3
    const a = toward(f, t) + side * (1.45 + (want - v.d) * 0.22)
    push(g, f, d, a, { speed: d.walk * 1.5, face: toward(f, t) })
    if ((g.tick + f.seed) % 100 === 0) g.sound('growl', f, 0, { who: f.kind, far: 18 })
    return
  }
  if (f.mind === 'notice') {
    if (age(g, f) < 0.05) g.sound('howl', f, 40, { who: f.kind, by: f.id })
    return
  }
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  idle(g, f, d)
}
// 音のした方へ直線に突き進み、壁に当たると止まる。
export function charger(g: Game, f: Foe, d: FoeDef, v: View) {
  if (f.form['charge']) {
    const left = (f.form['charge'] = f.form['charge'] - 1)
    f.running = true
    const s = d.fast
    f.vx += (Math.cos(f.form['way']!) * s - f.vx) * 0.09
    f.vy += (Math.sin(f.form['way']!) * s - f.vy) * 0.09
    f.facing = f.form['way']!
    if (left % 9 === 0) g.sound('step', f, 0, { who: f.kind, stuff: 'stone', far: 34 })
    trample(g, f, d)
    if (left <= 1) {
      delete f.form['charge']
      f.cool['charge'] = g.tick + 50
    }
    return
  }
  if (rouse(g, f, v, { pause: 0.5, lose: 9 }) && f.seen) {
    if (v.d < 1.9 && g.tick > (f.cool['kick'] ?? 0)) {
      const b = d.blows[0]!
      if (Math.abs(wrap(toward(f, g.state.hero) - f.facing)) < 0.8) {
        start(g, f, b)
        return
      }
    }
    const off = face(f, d, f.seen)
    halt(f)
    if (off < 0.12 && g.tick > (f.cool['charge'] ?? 0)) {
      // 棹立ちになってから走り出す。
      if (!f.form['rear']) {
        f.form['rear'] = 1
        f.act = { name: 'rear', t: 0, beat: [10, 12, 6], struck: [] }
        g.sound('whinny', f, 30, { who: f.kind, by: f.id })
      } else {
        delete f.form['rear']
        f.form['way'] = toward(f, f.seen)
        f.form['charge'] = Math.round((Math.min(26, dist(f, f.seen) + 8) / d.fast) * rate + 12)
        delete f.act
      }
    }
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    search(g, f, d, d.walk)
    return
  }
  idle(g, f, d)
}
function trample(g: Game, f: Foe, d: FoeDef) {
  const h = g.state.hero
  if (g.tick < (f.cool['hit'] ?? 0)) return
  if (
    dist(f, h) < d.r + 0.55 &&
    h.layer === f.layer &&
    Math.abs(h.z - f.z) < 1.2 &&
    h.dead === undefined
  ) {
    f.cool['hit'] = g.tick + 40
    hit(g, f, 34, 3)
  }
}
const hit = (g: Game, f: Foe, harm: number, shove: number) =>
  harmHero(g, { harm, how: 'crush', from: f.facing, push: shove, by: f.kind, heavy: true })
// 近づきすぎるか音を立てるまで、草を食んでいる。
export function stag(g: Game, f: Foe, d: FoeDef, v: View) {
  const anger = (f.form['anger'] ??= 0)
  if (f.mind === 'chase') {
    if (tryBlow(g, f, d, v)) return
    const t = v.target ?? f.seen
    if (!t || dist(f, f.home) > 42) {
      f.form['anger'] = 0
      mood(g, f, 'wander')
      return
    }
    go(g, f, d, t, { speed: d.fast, run: true, stop: 1 })
    if (age(g, f) > 22) {
      f.form['anger'] = 0
      mood(g, f, 'wander')
    }
    return
  }
  const close = v.d < 7 && (v.sees || v.heard)
  if (close || (v.heard && v.d < 16)) {
    f.form['anger'] =
      anger +
      (v.d < 4 ? 2.4 : g.state.hero.running ? 1.8 : v.heard ? 14 : g.state.hero.crouch ? 0.2 : 0.8)
    face(f, d, g.state.hero)
    halt(f)
    mood(g, f, 'wary')
    if (!f.act && g.tick > (f.cool['stamp'] ?? 0)) {
      f.cool['stamp'] = g.tick + 80
      f.act = { name: 'stamp', t: 0, beat: [8, 14, 10], struck: [] }
      g.sound('sniff', f, 0, { who: f.kind, far: 20 })
    }
    if (f.form['anger'] > 110 || f.hp < d.hp) {
      f.seen = { ...g.state.hero, t: g.tick }
      f.target = 'hero'
      f.aware = 1
      g.sound('roar', f, 34, { who: f.kind, by: f.id })
      mood(g, f, 'chase')
    }
    return
  }
  f.form['anger'] = Math.max(0, anger - 0.5)
  if (f.hp < d.hp * 0.98 && f.aware >= 1) {
    mood(g, f, 'chase')
    return
  }
  mood(g, f, 'idle')
  graze(g, f, d)
}
function graze(g: Game, f: Foe, d: FoeDef) {
  if (!f.goal || dist(f, f.goal) < 0.8 || g.tick > f.plan) {
    if (g.random('graze')() < 0.01) {
      const r = g.random('graze'),
        a = r() * 6.28,
        s = 3 + r() * 8,
        x = f.home.x + Math.cos(a) * s,
        y = f.home.y + Math.sin(a) * s
      f.goal = { layer: f.layer, x, y, z: g.space.ground(f.layer, x, y) }
      f.plan = g.tick + 600
    }
    halt(f)
    return
  }
  push(g, f, d, toward(f, f.goal), { speed: d.slow })
}
// 乗れる馬に見せて近づかせ、水へ引く。
export function kelpie(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  f.form['deep'] = g.space.depth(f)
  if (f.form['lure'] ?? 1) {
    f.form['lure'] = 1
    halt(f)
    face(f, d, h, 0.3)
    if (v.d < 12 && (g.tick + f.seed) % 170 === 0) g.sound('whinny', f, 0, { who: f.kind, far: 16 })
    if (f.hp < d.hp || (v.d < 1.6 && g.random('kelpie')() < 0.03)) {
      f.form['lure'] = 0
      f.form['reveal'] = 0
      f.aware = 1
      f.seen = { ...h, t: g.tick }
      f.target = 'hero'
      mood(g, f, 'chase')
      g.sound('shriek', f, 26, { who: f.kind, by: f.id })
    }
    return
  }
  f.form['reveal'] = Math.min(1, (f.form['reveal'] ?? 0) + 0.04)
  if (f.form['reveal'] < 0.8) {
    halt(f)
    return
  }
  if (tryBlow(g, f, d, v)) return
  const t = v.target ?? f.seen
  if (t && (g.space.depth(f) > 0.05 || dist(f, f.home) < 11)) {
    go(g, f, d, t, { speed: d.fast, run: v.d > 4, stop: 0.9 })
    return
  }
  // 水へ戻り、しばらくして初めの姿に返る。
  if (go(g, f, d, f.home, { speed: d.walk, stop: 0.8 }) && v.d > 18) {
    f.form['lure'] = 1
    f.form['reveal'] = 0
    f.hp = Math.max(f.hp, d.hp * 0.8)
    mood(g, f, 'idle')
  }
}
