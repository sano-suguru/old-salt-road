import { keysOf } from '../../core/keys.ts'
import { clamp, dist, toward, wrap, type Spot } from '../../core/math.ts'
import { places, roads, type Place } from '../../world/chart.ts'
import type { FoeDef } from '../data/foes.ts'
import { deeds, tryBlow } from '../foes/blow.ts'
import { age, mood, search } from '../foes/dead.ts'
import { go, halt, push } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { print } from '../tracks.ts'

// 騎士団長ヴォルフラム。楔を1本打つと現れ、地域から地域へ主人公を探して歩く。位置は保存する。
export const captain = (g: Game) => g.state.foes.find((f) => f.kind === 'wolfram' && !f.hidden)
// 見失ってから、しばらくの間か。
const strayed = (g: Game, f: Foe) => g.tick - (f.form['quit'] ?? -Infinity) < 90 * rate
// 引いている楔の頭が地面を削る。頭は手から決まった長さだけ遅れて付いてくる。
const rope = 3
function scrape(g: Game, f: Foe) {
  const { form } = f
  let dx = (form['pileX'] ??= f.x - Math.cos(f.facing) * rope) - f.x,
    dy = (form['pileY'] ??= f.y - Math.sin(f.facing) * rope) - f.y
  const n = Math.hypot(dx, dy)
  if (n <= rope) return
  if (n > rope * 2) [dx, dy] = [-Math.cos(f.facing) * n, -Math.sin(f.facing) * n]
  const p = { layer: f.layer, x: f.x + (dx / n) * rope, y: f.y + (dy / n) * rope, z: f.z }
  form['pileRun'] = (form['pileRun'] ?? 0) + Math.hypot(p.x - form['pileX'], p.y - form['pileY'])
  Object.assign(form, { pileX: p.x, pileY: p.y })
  // 振っている間は、頭が地面から離れている。
  if (form['pileRun'] < 0.62 || (f.act && f.act.name !== 'point')) return
  form['pileRun'] = 0
  p.z = g.space.stand(p.layer, p.x, p.y, f.z)
  print(g, p, 'groove', Math.atan2(-dy, -dx), false, 0.95)
  g.sound('drag', p, 0, { who: f.kind, far: 38, stuff: g.space.footing(p).stuff })
}
// 初めて会う時は、見通せる所へ出て、しばらく立ってから追い始める。
const met = 'captainMet'
const plain = (g: Game, p: Spot & { z: number }) => {
  const h = g.state.hero
  return (
    g.space.ray(h.layer, { x: p.x, y: p.y, z: p.z + 2.4 }, { ...h, z: h.z + 1.4 }, 'sight') > 0.97
  )
}
function emerge(g: Game, f: Foe, d: FoeDef) {
  const h = g.state.hero,
    { form } = f
  form['unseen'] = (form['unseen'] ?? 0) + 1
  // 見通せる所がない相手には、いつまでも待たない。
  if (form['unseen'] > 25 * rate || (dist(f, h) < 24 && plain(g, f))) return false
  if (!f.goal || !plain(g, f.goal) || dist(f, f.goal) < 1.2 || g.tick > f.plan) {
    const spots = [12, 16, 20].flatMap((r) =>
      Array.from({ length: 16 }, (_, i) => {
        const x = h.x + Math.cos((i * Math.PI) / 8) * r,
          y = h.y + Math.sin((i * Math.PI) / 8) * r
        return { layer: h.layer, x, y, z: g.space.ground(h.layer, x, y) }
      }),
    )
    const open = spots.filter(
      (p) =>
        Math.abs(p.z - h.z) < 3 &&
        g.space.free(p.layer, p.x, p.y, p.z, d.r, d.tall) &&
        g.space.depth(p) < 0.4 &&
        plain(g, p),
    )
    if (!open.length) return false
    f.goal = open.reduce((a, b) => (dist(f, b) < dist(f, a) ? b : a))
    f.plan = g.tick + 300
    delete f.path
  }
  go(g, f, d, { ...f.goal }, { speed: d.walk * 1.35, stop: 1 })
  return true
}
export function wolfram(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero
  if (f.form['drain']! >= 1) {
    f.act ??= { name: 'kneel', t: 0, beat: [20, 9999, 1], struck: [] }

    halt(f)
    return
  }
  // 抜かれている間は、力が抜けて振り向けない。
  if (h.task?.act === 'drain' && h.task.target === f.id) {
    f.form['sapped'] = g.tick
    halt(f)
    return
  }
  const phase = (f.form['phase'] = f.hp < d.hp * 0.5 ? 2 : 1)
  scrape(g, f)
  if (f.mind === 'chase') {
    if (!v.target && (!f.seen || g.tick - f.seen.t > 16 * rate)) {
      mood(g, f, 'wary')
      f.aware = 0.3
      return
    }
    const t = v.target ?? f.seen!
    // 主人公が振りかぶると受け、大振りの後に踏み込む。
    const swinging = h.act && (h.act.name === 'slash' || h.act.name === 'heavy')
    f.guard =
      v.sees &&
      v.d < 3.8 &&
      ((!!swinging && h.act!.t < h.act!.beat[0] + h.act!.beat[1]) ||
        (phase === 1 && v.d < 3 && age(g, f) % 5 < 2.4))
    if (!f.guard || (swinging && h.act!.t > h.act!.beat[0] + h.act!.beat[1])) {
      const names =
        phase === 2
          ? ['slash', 'heavy', 'thrust', 'bash']
          : v.d < 1.6
            ? ['bash', 'slash']
            : ['slash', 'thrust', 'heavy']
      if (tryBlow(g, f, d, v, names)) {
        f.guard = false
        return
      }
    }
    if (v.sees && v.d < 4 && phase === 1 && age(g, f) % 7 < 3.2) {
      const side = Math.floor(age(g, f) / 7) % 2 ? 1 : -1
      push(g, f, d, toward(f, t) + side * (1.35 + (3 - v.d) * 0.2), {
        speed: d.walk,
        face: toward(f, t),
      })
      return
    }
    // 息を切らした相手や、逃げる相手には走る。
    go(g, f, d, t, {
      speed: v.d > 6 || phase === 2 ? d.fast : d.walk * 1.35,
      run: v.d > 6,
      stop: 1.2,
    })
    return
  }
  f.guard = false
  if (f.aware >= 1 && v.target) {
    if (f.mind !== 'notice') {
      const first = !g.flag(met)
      if (first && emerge(g, f, d)) return
      g.set(met)
      mood(g, f, 'notice')
      f.act = { name: 'point', t: 0, beat: first ? [16, 70, 14] : [16, 30, 14], struck: [] }
      g.sound('growl', f, 0, { who: f.kind, far: 50 })
      return
    }
    mood(g, f, 'chase')
    return
  }
  if (f.mind === 'wary' || (v.heard && f.seen)) {
    if (f.mind !== 'wary') mood(g, f, 'wary')
    if (!g.flag(met) && v.d < 26 && emerge(g, f, d)) return

    search(g, f, d, d.walk)
    if (f.mind !== 'wary') {
      // 見失ったら、しばらく別の方を探しに行く。隠れて待てば逃げ切れる。
      f.form['quit'] = g.tick
      delete f.goal
      if (dist(f, h) < 40) g.say('鉄を引きずる音が遠ざかっていく')
    }
    return
  }
  // 主人公のいた辺りを歩いて探す。
  if (!f.goal || dist(f, f.goal) < 1.5 || g.tick > f.plan) {
    const r = g.random('wolfram'),
      lost = strayed(g, f),
      a = lost ? toward(h, f) + (r() - 0.5) * 1.6 : r() * 6.28,
      s = lost ? 26 + r() * 14 : g.flag(met) ? 6 + r() * 16 : 14 + r() * 8,
      x = h.x + Math.cos(a) * s,
      y = h.y + Math.sin(a) * s
    f.goal = { layer: f.layer, x, y, z: g.space.ground(f.layer, x, y) }
    f.plan = g.tick + 500
    delete f.path
  }
  go(g, f, d, { ...f.goal }, { speed: d.walk, stop: 1.2 })
}
deeds['point'] = (g, f) => g.sound('mutter', f, 0, { who: f.kind, far: 40 })
// 遠くにいる間は、道に沿って主人公のいる地域へ向かう。1時間に約400 m 進む。
export function stalk(g: Game, hours: number) {
  const f = captain(g),
    { hero } = g.state
  if (!f || f.dead !== undefined || (f.form['drain'] ?? 0) >= 1) return
  if (f.layer === hero.layer && dist(f, hero) < 62) return
  if (hero.layer || strayed(g, f)) return
  const step = 400 * hours,
    all = way(f, hero)
  // 道の途中から続ける。いちばん近い点より手前へは戻らない。
  const far = all.map((p) => Math.hypot(p.x - f.x, p.y - f.y)),
    at = far.indexOf(Math.min(...far))
  const [p0, p1] = [all[at]!, all[at + 1]],
    ahead = p1 && (p1.x - p0.x) * (f.x - p0.x) + (p1.y - p0.y) * (f.y - p0.y) > -0.01,
    trail = all.slice(ahead ? at + 1 : at)
  let left = step
  for (const p of trail) {
    const s = Math.hypot(p.x - f.x, p.y - f.y)
    // 目の前に突然現れない。
    if (Math.hypot(p.x - hero.x, p.y - hero.y) < 50 && dist(f, hero) < 60) break
    const k = Math.min(1, left / Math.max(s, 0.01))
    f.x += (p.x - f.x) * k
    f.y += (p.y - f.y) * k
    left -= s
    if (left <= 0) break
  }
  f.layer = 0
  f.z = g.space.ground(0, f.x, f.y)
  f.home = { layer: 0, x: f.x, y: f.y, z: f.z, turn: 0 }
  delete f.goal
  delete f.path
}
const nearest = (p: Spot) =>
  keysOf(places).reduce((m, k) =>
    Math.hypot(places[k].x - p.x, places[k].y - p.y) <
    Math.hypot(places[m].x - p.x, places[m].y - p.y)
      ? k
      : m,
  )
function way(a: Spot, b: Spot) {
  const from = nearest(a),
    to = nearest(b)
  if (from === to) return [b]
  const seen = new Map<Place, { x: number; y: number }[]>([[from, []]]),
    queue: Place[] = [from]
  while (queue.length) {
    const at = queue.shift()!
    if (at === to) break
    for (const r of roads) {
      const next = r.from === at ? r.to : r.to === at ? r.from : undefined
      if (!next || seen.has(next)) continue
      seen.set(next, [...seen.get(at)!, ...(r.from === at ? r.path : r.path.toReversed())])
      queue.push(next)
    }
  }
  return [...(seen.get(to) ?? []), b]
}
export function call(g: Game) {
  if (g.flag('wolfram') || captain(g)) return
  g.set('wolfram', 1)
  spawn(g, 'wolfram', farthest(g, g.state.hero), { form: { phase: 1, drain: 0 } })
}
// いちばん遠い施設。
function farthest(g: Game, from: Spot) {
  const p = Object.values(places).reduce((m, q) =>
    Math.hypot(q.x - from.x, q.y - from.y) > Math.hypot(m.x - from.x, m.y - from.y) ? q : m,
  )
  return { layer: 0, x: p.x, y: p.y, z: g.space.ground(0, p.x, p.y), turn: 0 }
}
// 主人公を倒すと、いちばん遠い施設まで引き上げ、次の主人公を初めから探し直す。
// 残すと、着いた桟橋や倒れた戸口で待ち伏せて、続けて倒すことになる。
export function depart(g: Game, at: Spot) {
  const f = captain(g)
  if (!f || f.dead !== undefined || (f.form['drain'] ?? 0) >= 1) return
  const home = farthest(g, at)
  Object.assign(f, { layer: 0, x: home.x, y: home.y, z: home.z, vx: 0, vy: 0, home, aware: 0 })
  f.form['quit'] = g.tick
  f.stagger = 0
  for (const k of ['seen', 'target', 'goal', 'path', 'act'] as const) delete f[k]
  mood(g, f, 'idle')
}
// 背後か、よろめいた時に、楔が刺さった背の傷から血を抜ける。
export const drainable = (g: Game, f: Foe) =>
  f.kind === 'wolfram' &&
  f.dead === undefined &&
  (f.form['drain'] ?? 0) < 1 &&
  (f.stagger > 0 ||
    g.tick - (f.form['sapped'] ?? -9) < 3 ||
    (f.mind !== 'chase' && Math.abs(wrap(toward(g.state.hero, f) - f.facing)) < 1))
export function drain(g: Game, f: Foe) {
  f.form['drain'] = clamp((f.form['drain'] ?? 0) + 0.34)
  f.hp = Math.max(1, f.hp - 120)
  f.stagger = 12
  g.sound('pour', f, 12, { by: 'hero' })
  if (f.form['drain'] >= 1) {
    f.home.turn = f.facing
    delete f.act
    g.sound('sob', f, 0, { who: f.kind, far: 20 })
    g.say('傷から出る血が止まった。膝をついたまま、もう追ってこない')
  } else {
    f.aware = 1
    f.seen = { ...g.state.hero, t: g.tick }
    f.target = 'hero'
    mood(g, f, 'chase')
  }
}
