import { dist, toward, turnTo } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { drop, stackOf } from '../bag.ts'
import { most } from '../body.ts'
import { bandArms, type FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { dayOf, isNight, rate, stageOf, type Foe } from '../state.ts'
import { launch } from '../strike.ts'
import { ready, start, deeds, tryBlow } from './blow.ts'
import { face, go, halt, push } from './move.ts'
import type { View } from './sense.ts'

// 城塞の見張りを捨てた4人。通行料を求め、断られるか襲われると戦い、二人になると武器を捨てる。
const camp = { hail: 15, close: 6.5, chat: 3.2, far: 70 } as const
const band = (g: Game) => g.state.foes.filter((f) => f.kind === 'deserter')
const deal = (g: Game) => g.flag('bandPaid') > 0 || g.flag('bandAwe') > 0
const hostile = (g: Game) => g.flag('bandFoe') > 0

// 主人公の弱み。1は深手、2は素手、3は神の血で変わり始めた体。
export function weakness(g: Game) {
  const h = g.state.hero
  if (stageOf(h.vein) >= 3) return 3
  if (h.hp < most(h) * 0.45) return 1
  return h.right ? 0 : 2
}
function provoke(g: Game, line?: string) {
  if (hostile(g) || g.flag('bandYield')) return
  const { hero } = g.state,
    { layer, x, y, z } = hero
  g.set('bandFoe', 1)
  g.set('bandPaid', 0)
  g.set('bandAwe', 0)
  for (const f of band(g))
    if (f.dead === undefined) {
      f.aware = 1
      f.target = 'hero'
      f.seen = { layer, x, y, z, t: g.tick }
      f.mind = 'chase'
      f.since = g.tick
    }
  if (line) g.say(line)
}
const disarm = (g: Game, f: Foe) => {
  const arms = bandArms[f.who!]
  if (!arms || f.form['disarmed']) return
  f.form['disarmed'] = 1
  drop(g, stackOf(arms.right, 1, g.state.time, 0.3 + trait(f.seed, 17) * 0.3), f)
}
// 組としての取り決め。隊長の体と、話す相手としての隊長をここでそろえる。
export function runBand(g: Game) {
  const all = band(g)
  if (!all.length) return
  const { state } = g,
    { hero } = state,
    chief = state.folk.sergeant,
    lead = all.find((f) => f.who === 'sergeant'),
    alive = all.filter((f) => f.dead === undefined)
  if (chief.alive && lead) {
    const { layer, x, y, z, facing } = lead
    Object.assign(chief, { layer, x, y, z, facing, place: 'band' })
    if (lead.dead !== undefined) {
      chief.alive = false
      chief.died = state.time
      g.set('lost/sergeant', 1)
    }
  }
  if (!alive.length) return
  const near = lead ?? alive[0]!,
    away = hero.layer !== near.layer ? Infinity : dist(hero, near.home)
  // 降参した者は、主人公が離れると去る。
  if (g.flag('bandYield')) {
    if (away < camp.far) return
    state.foes = state.foes.filter((f) => !alive.includes(f))
    g.active = g.active.filter((f) => !alive.includes(f))
    if (chief.alive) chief.place = 'away'
    g.set('bandGone', 1)
    return
  }
  if (all.length >= 4 && alive.length <= 2) {
    g.set('bandYield', 1)
    g.set('bandFoe', 0)
    g.say(chief.alive ? '「やめだ。……武器を捨てろ。捨てた」' : '「待て。待ってくれ。もう捨てた」')
    for (const f of alive) {
      disarm(g, f)
      f.guard = false
      f.running = false
      f.mind = 'idle'
      f.aware = 0
      for (const k of ['act', 'target', 'seen', 'path', 'goal'] as const) delete f[k]
    }
    return
  }
  if (all.some((f) => f.form['last'] === 1 && g.tick - f.hurt < 20)) {
    provoke(g)
    return
  }
  if (hostile(g) || hero.dead !== undefined || state.after) return
  if (g.flag('bandDare')) {
    g.set('bandDare', 0)
    {
      provoke(g, '「やれ」')
      return
    }
  }
  if (g.flag('bandToll')) {
    g.set('bandToll', 0)
    g.set('bandPaid', dayOf(state) + 1)
  }
  const eye = weakness(g)
  if (g.tick % 15 === 0 && away < camp.hail + 6) {
    g.set('bandEye', eye)
    // 大勢を倒してきた者には、無理を言わない。
    if (state.used.kills >= 30) g.set('bandFear', 1)
  }
  // 払った分は一日で切れる。弱っている所を見せると、その晩のうちに足りないと言い出す。
  const paid = g.flag('bandPaid'),
    old = dayOf(state) + 1 - paid
  if (paid && away < camp.hail && (old >= 2 || (eye && (old >= 1 || isNight(state))))) {
    g.set('bandPaid', 0)
    g.say(eye ? '「……待て。前の分じゃ、足りなくなった」' : '「前の分は、もう食った」')
  }
  const seen = alive.some((f) => f.seen && g.tick - f.seen.t < rate)
  if (!seen) return
  if (state.stores['road/band']) {
    provoke(g, '「おい。そいつに触るな」')
    return
  }
  if (deal(g)) return
  if (away < camp.hail && !g.flag('bandHail')) {
    g.set('bandHail', 1)
    g.say('「止まれ。火の手前までだ」')
  }
  // 払わずに居座る者には、二度だけ言う。初めて話しに来た者は待つ。
  const comes = eye < 3 && !chief.met && dist(hero, near) < camp.chat
  const wait = near.form['wait'] ?? 0
  if (away > camp.close + 3) near.form['wait'] = 0
  else if (away < camp.close && !comes) near.form['wait'] = wait + 1
  else return
  if (wait === 7 * rate) g.say('「用があるなら俺に言え。ないなら離れろ」')
  if (wait > (eye === 3 ? 13 : 19) * rate) provoke(g, '「……そうか。やれ」')
}
deeds['bolt'] = (g, f) => {
  const t = f.seen
  f.form['spent'] = 1
  launch(g, { layer: f.layer, x: f.x, y: f.y, z: f.z + 1.38 }, f.act?.aim ?? f.facing, 'bolt', {
    speed: 40,
    harm: 30,
    weight: 40,
    by: f.id,
    to: { z: (t?.z ?? f.z) + 1.1, d: t ? Math.max(3, dist(f, t)) : 14 },
  })
  g.sound('loose', f, 12, { by: f.id, stuff: 'crossbow' })
}
export function guard(g: Game, f: Foe, d: FoeDef, v: View) {
  f.guard = false
  if (g.flag('bandYield')) {
    halt(f)
    f.act ??= { name: 'cower', t: 1, beat: [6, 9999, 6], struck: [] }
    return
  }
  const rival = v.target && v.target.id !== 'hero' ? v.target : undefined
  const t = rival ?? (hostile(g) && f.seen && g.tick - f.seen.t < 12 * rate ? f.seen : undefined)
  if (t) {
    if (f.mind !== 'chase') Object.assign(f, { mind: 'chase', since: g.tick })
    fight(g, f, d, v, t, rival ? dist(f, t) : v.d, !!rival || v.sees)
    return
  }
  const h = g.state.hero,
    wary = v.sees && !deal(g) && v.d < camp.hail
  f.mind = wary ? 'watch' : 'work'
  if (f.who === 'sergeant' && wary && v.d < camp.hail - 4) {
    // 隊長だけが火の前へ出て、話の届く所まで来る。
    if (dist(f, f.home) < 3 && v.d > 2)
      push(g, f, d, toward(f, h), { speed: d.walk, face: toward(f, h) })
    else halt(f)
    face(f, d, h)
    return
  }
  if (dist(f, f.home) > 0.5) {
    go(g, f, d, f.home, { speed: d.walk, stop: 0.35 })
    return
  }
  halt(f)
  if (wary) {
    face(f, d, h)
    // 石弓だけは、近づくほど早く構える。
    f.guard = f.who === 'bolter' && (v.d < 8 || g.flag('bandEye') === 3)
  } else f.facing = turnTo(f.facing, f.home.turn, 0.06)
}
type Mark = { layer: number; x: number; y: number; z: number }
function fight(g: Game, f: Foe, d: FoeDef, v: View, t: Mark, s: number, sees: boolean) {
  if (f.who === 'bolter') {
    snipe(g, f, d, v, t, s, sees)
    return
  }
  if (tryBlow(g, f, d, v, bandArms[f.who!]!.blows)) return
  if (!sees) {
    go(g, f, d, t, { speed: d.fast * 0.8, run: true, stop: 1 })
    return
  }
  const at = toward(f, t),
    cooling = !bandArms[f.who!]!.blows.some((n) =>
      ready(
        g,
        f,
        d.blows.find((b) => b.name === n)!,
      ),
    )
  if (f.who === 'spearman') {
    // 穂先の届く所を保ち、詰められると下がる。
    f.guard = s < 6
    if (s < 2) push(g, f, d, at + Math.PI, { speed: d.walk * 1.3, face: at })
    else if (s < 2.9 || (cooling && s < 3.6)) circle(g, f, d, at, 1)
    else go(g, f, d, t, { speed: s > 7 ? d.fast : d.walk * 1.5, run: s > 7, stop: 2.4 })
    return
  }
  if (f.who === 'sergeant') {
    f.guard = s < 5
    if (cooling && s < 3) circle(g, f, d, at, s < 1.8 ? 1.6 : 1.2)
    else go(g, f, d, t, { speed: s > 6 ? d.fast : d.walk * 1.4, run: s > 6, stop: 1.3 })
    return
  }
  // 斧は遅い。振った後は肩で息をして、すぐには追わない。
  if (cooling && s < 4) circle(g, f, d, at, 1.4)
  else go(g, f, d, t, { speed: s > 5 ? d.fast * 0.92 : d.walk * 1.3, run: s > 5, stop: 1.4 })
}
// 相手を見たまま、横へ回る。away が大きいほど離れる。
function circle(g: Game, f: Foe, d: FoeDef, at: number, away: number) {
  const side = Math.floor(g.tick / (3 * rate) + trait(f.seed, 4) * 7) % 2 ? 1 : -1
  push(g, f, d, at + side * (0.9 + away * 0.6), { speed: d.walk, face: at })
}
function snipe(g: Game, f: Foe, d: FoeDef, v: View, t: Mark, s: number, sees: boolean) {
  const at = toward(f, t),
    bolt = d.blows.find((b) => b.name === 'bolt')!
  // 詰められたら、十分に離れるまで下がり続ける。壁を背にしたら、その場で撃つ。
  const back = f.form['back'] ?? 0
  if (s < 4.5 && !back) f.form['back'] = 1
  if (back && (s > 7.5 || back > 3 * rate)) f.form['back'] = -rate
  else if (back) f.form['back'] = back + 1
  if ((f.form['back'] ?? 0) > 0) {
    if (s < 1.4 && tryBlow(g, f, d, v, ['butt'])) return
    push(g, f, d, at + Math.PI, { speed: d.fast * 0.72, face: at })
    return
  }
  if (f.form['spent']) {
    halt(f)
    delete f.form['spent']
    f.act = { name: 'reload', t: 0, beat: [0, 82, 4], struck: [] }
    g.sound('winch', f, 9, { by: f.id })
    return
  }
  if (!sees || s > 19) {
    go(g, f, d, t, { speed: d.walk * 1.5, stop: 6 })
    return
  }
  f.guard = true
  halt(f)
  const turned = face(f, d, t) < 0.12
  if (clearShot(g, f, t)) {
    if (turned) start(g, f, bolt)
  } else {
    // 仲間が間にいる間は、一方へ回り込んで射線を空ける。
    const side = Math.floor(g.tick / (7 * rate) + trait(f.seed, 4) * 5) % 2 ? 1 : -1
    push(g, f, d, at + side * 1.6, { speed: d.fast * 0.7, face: at })
  }
}
// 仲間の背中は撃たない。
const clearShot = (g: Game, f: Foe, t: Mark) => {
  const s = dist(f, t),
    c = (t.x - f.x) / s,
    n = (t.y - f.y) / s
  return !g.active.some((o) => {
    if (o === f || o.kind !== 'deserter' || o.dead !== undefined) return false
    const a = (o.x - f.x) * c + (o.y - f.y) * n
    return a > 0 && a < s && Math.abs((o.y - f.y) * c - (o.x - f.x) * n) < 0.5
  })
}
