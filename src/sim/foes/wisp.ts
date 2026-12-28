import { clamp, dist, toward } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { daylight } from '../lamps.ts'
import { hourOf, rate, type Foe } from '../state.ts'
import { tryBlow } from './blow.ts'
import { mood } from './dead.ts'
import { halt, push } from './move.ts'
import type { View } from './sense.ts'

// 音に群がる火。見も嗅ぎもしないので、黙って動かずにいれば、そばを漂うだけで離れていく。
// 音の大きさの何倍の距離まで届くか。
const keen = 2.2
// 最後の音から、集まっている長さ。
const linger = 7 * rate
const recent = 0.8 * rate
// 屋外の昼は、草の根元で消えている。
export const kindles = (g: Game, f: Foe) => !!f.layer || daylight(hourOf(g.state)) < 0.4
// 一番よく聞こえた音の所へ向かう。仲間の火の音は数えない。
function listen(g: Game, f: Foe) {
  let best = 0
  for (const n of g.state.noises) {
    if (n.layer !== f.layer || g.foe(n.by)?.kind === 'wisp') continue
    const s = Math.hypot(n.x - f.x, n.y - f.y)
    let far = n.loud * keen
    if (s > far) continue
    if (g.space.ray(f.layer, { ...f, z: f.z + 1.2 }, { x: n.x, y: n.y, z: n.z + 0.8 }) < 0.95)
      far *= 0.5
    const near = 1 - s / far
    if (near <= best) continue
    best = near
    f.goal = { layer: n.layer, x: n.x, y: n.y, z: n.z }
    f.form['called'] = g.tick
    if (n.by === 'hero') f.form['yours'] = g.tick
  }
}
export function wisp(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero,
    awake = kindles(g, f)
  // 見つけた相手を追っている者は、初めからその音を聞いている。
  if (f.mind === 'chase' && f.seen && f.form['called'] === undefined) {
    f.goal = f.seen
    f.form['called'] = f.form['yours'] = g.tick
  }
  const glow = (to: number) =>
    (f.form['lit'] = (f.form['lit'] ?? to) + (to - f.form['lit']!) * 0.05)
  if (!awake) {
    f.form['lit'] ??= 0
    glow(0)
    halt(f)
    return
  }
  f.form['lit'] ??= 0.4
  // 払った風で吹き流され、しばらく音も聞かない。
  if ((h.act?.name === 'shove' || h.act?.name === 'dodge') && v.d < 1.8 && h.layer === f.layer)
    f.cool['swept'] = g.tick + 80
  if (g.tick < (f.cool['swept'] ?? 0)) {
    delete f.goal
    glow(0.12)
    push(g, f, d, toward(h, f), { speed: d.fast * clamp((f.cool['swept']! - g.tick) / 60) })
    return
  }
  listen(g, f)
  const since = g.tick - (f.form['called'] ?? -linger)
  if (f.goal && since < linger) {
    if (f.mind !== 'chase') {
      mood(g, f, 'chase')
      g.sound('whisper', f, 0, { who: f.kind, far: 12 })
    }
    glow(1)
    if (v.d < 7 && h.layer === f.layer) g.hint('wisp')
    if ((g.tick + f.seed) % 95 === 0) g.sound('whisper', f, 0, { who: f.kind, far: 9 })
    // 今しがた音を立てた者のそばで、燃え上がる。
    const heard = g.tick - (f.form['yours'] ?? -linger) < recent
    if (
      heard &&
      h.dead === undefined &&
      tryBlow(g, f, d, { ...v, sees: true, target: { ...h, id: 'hero', r: 0.3, tall: 1.7 } })
    )
      return
    const s = dist(f, f.goal),
      way = toward(f, f.goal)
    // 着いた所の周りを、互いに間を空けて回る。
    const ring = 0.55 + trait(f.seed, 2) * 0.7
    if (s > ring + 0.3)
      push(g, f, d, way + 0.5 * Math.sin(g.tick * 0.05 + f.seed), {
        speed: d.fast * clamp(s / 1.6, 0.4),
      })
    else push(g, f, d, way + (f.seed % 2 ? 1.5 : -1.5) + (ring - s) * 2, { speed: d.walk * 1.4 })
    return
  }
  if (f.mind !== 'idle') mood(g, f, 'idle')
  delete f.goal
  glow(0.4)
  // 呼ばれていない間は、持ち場の周りをゆっくり漂う。
  const t = (g.tick + (f.seed % 997)) * 0.006,
    at = {
      x: f.home.x + Math.cos(t + f.seed) * (0.8 + trait(f.seed, 5) * 1.4),
      y: f.home.y + Math.sin(t * 1.3 + f.seed) * (0.8 + trait(f.seed, 6) * 1.4),
    }
  push(g, f, d, toward(f, at), { speed: Math.min(d.walk, dist(f, at) * 0.8) })
}
