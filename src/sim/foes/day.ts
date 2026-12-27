import { clamp, dist, toward, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { float, mood } from './dead.ts'
import { face, go, halt, lurch } from './move.ts'
import { span, type View } from './sense.ts'

// 昼の死者。仕事の手を止めて首だけで追い、近づかれるか見られ続けると寄り、間合いに入った者だけを襲う。
const lost = 2.2 * rate
// 諦めた後、同じ相手をまた追い始めるまで。
const bored = 7 * rate
// 諦めて、仕事へ戻る。
export function calm(g: Game, f: Foe) {
  mood(g, f, 'idle')
  f.aware = 0
  f.guard = false
  for (const k of ['seen', 'target', 'path', 'goal'] as const) delete f[k]
  for (const k of ['stare', 'gone', 'wall']) delete f.form[k]
  f.form['bored'] = g.tick + bored
}
function gone(g: Game, f: Foe, d: FoeDef, v: View) {
  // 起こされた走る死者と、傷を負わせた相手を追う者は、長く追う。
  const runs = d.brain === 'runner' ? 1.7 : g.tick - f.hurt < 20 * rate ? 2 : 1,
    // 道のりを回る者と通りすがりの者には、戻る持ち場がない。
    from =
      !f.rounds &&
      !f.passing &&
      dist(f, f.home) > (d.brain === 'rank' ? span.post : span.roam * runs)
  const away = !v.sees || v.d > span.quit * runs || (from && v.d > 1.6)
  f.form['gone'] = away ? (f.form['gone'] ?? 0) + 1 : 0
  return f.form['gone'] > lost * (from ? 0.4 : runs)
}
// この tick の動きを決めたら true。false なら、種類ごとの動きに任せる。
export function linger(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  if (f.form['hide'] || f.mind === 'notice') return false
  if (d.brain === 'drowned') float(g, f)
  if (f.mind === 'chase') {
    if (f.act || !gone(g, f, d, v)) return false
    calm(g, f)
    return true
  }
  if (f.mind !== 'watch' && f.mind !== 'stalk') {
    if (d.brain === 'runner') return stand(g, f, d, v)
    // 音だけなら、手を止めて調べに来る。姿を見るまでは襲わない。
    const again = g.tick < (f.form['bored'] ?? 0) && v.d > span.strike
    if (!v.sees || again) {
      f.aware = Math.min(f.aware, v.heard || f.mind === 'wary' ? 0.9 : 0.3)
      return false
    }
    if (f.aware < 0.35) return false
    mood(g, f, 'watch')
    for (const k of ['stare', 'gone']) delete f.form[k]
    g.sound('breath', f, 0, { who: f.kind, far: 12, vary: trait(f.seed, 3) })
  }
  const t = v.target ?? f.seen
  if (!t || gone(g, f, d, v)) {
    calm(g, f)
    return true
  }
  f.aware = Math.min(f.aware, 0.9)
  if (v.sees && v.d < span.strike && Math.abs(t.z - f.z) < 1.6) {
    f.aware = 1
    mood(g, f, 'notice')
    g.sound('growl', f, 9, { who: f.kind, by: f.id, vary: trait(f.seed, 3) })
    return true
  }
  if (v.sees) f.form['stare'] = (f.form['stare'] ?? 0) + 1
  const patience = (4 + trait(f.seed, 33) * 2.5) * rate,
    since = g.tick - f.since
  if (f.mind === 'watch') {
    halt(f)
    // 首の回らない所まで来た時だけ、体を向け直す。
    if (Math.abs(wrap(toward(f, t) - f.facing)) > 1.1) face(f, d, t, 0.4)
    const near = v.d < span.stalk && since > (0.8 + trait(f.seed, 34) * 0.6) * rate
    if (!v.sees || (!near && f.form['stare']! < patience)) return true
    mood(g, f, 'stalk')
    g.sound(d.brain === 'rank' ? 'mail' : 'moan', f, 9, {
      who: f.kind,
      by: f.id,
      vary: trait(f.seed, 3),
    })
  }
  // 門番は持ち場に残り、槍の先だけで追う。
  if (d.brain === 'rank') {
    halt(f)
    f.guard = true
    face(f, d, t, 0.8)
    return true
  }
  const ease = clamp(since / rate)
  go(g, f, d, t, { speed: lurch(g, f, d.walk * 0.85 * ease), stop: span.strike - 0.6 })
  return true
}
// 走る死者は、昼は壁へ額を付けて立つ。姿では起きず、大きな音か、触れる近さで起きる。
function stand(g: Game, f: Foe, d: FoeDef, v: View) {
  if (f.mind === 'wary') return false
  if (v.heard && f.seen) {
    f.aware = 1
    f.target = 'hero'
    mood(g, f, 'notice')
    g.sound('growl', f, 9, { who: f.kind, by: f.id, vary: trait(f.seed, 3) })
    return true
  }
  f.aware = 0
  if (!f.form['nook']) nook(g, f)
  // 額が壁に届く所まで寄る。
  if (dist(f, f.home) > (f.mind === 'rest' ? 0.6 : 0.12)) {
    mood(g, f, 'wander')
    if (!go(g, f, d, f.home, { speed: lurch(g, f, d.walk * 0.8), stop: 0.1 })) return true
  }
  halt(f)
  if (face(f, d, { x: f.x + Math.cos(f.home.turn), y: f.y + Math.sin(f.home.turn) }) < 0.1)
    mood(g, f, 'rest')
  if ((g.tick + f.seed) % (5 * rate) === 0) g.sound('breath', f, 0, { who: f.kind, far: 9 })
  return true
}
// 近くの壁を探し、持ち場をその前へ移す。壁がなければ、その場で立ち尽くす。
export function nook(g: Game, f: Foe) {
  f.form['nook'] = 2
  if (f.passing) f.home = { layer: f.layer, x: f.x, y: f.y, z: f.z, turn: f.facing }
  const { home } = f,
    eye = { x: home.x, y: home.y, z: home.z + 1.4 }
  let best = 4.5
  for (let i = 0; i < 16; i++) {
    const a = home.turn + (i * Math.PI) / 8,
      c = Math.cos(a),
      s = Math.sin(a)
    const k = g.space.ray(home.layer, eye, { x: eye.x + c * 5, y: eye.y + s * 5, z: eye.z }, 'fly')
    const far = k * 5
    if (far >= best || far < 0.3) continue
    const x = eye.x + c * (far - 0.42),
      y = eye.y + s * (far - 0.42),
      z = g.space.stand(home.layer, x, y, home.z)
    if (Math.abs(z - home.z) > 0.5 || !g.space.free(home.layer, x, y, z, 0.28)) continue
    best = far
    f.form['nook'] = 1
    f.home = { layer: home.layer, x, y, z, turn: a }
  }
}
