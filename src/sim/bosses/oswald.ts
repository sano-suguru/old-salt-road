import { dist, toward } from '../../core/math.ts'
import { mast, post } from '../../world/regions/field/land.ts'
import { mark } from '../body.ts'
import { foeOf, isDead, type FoeDef } from '../data/foes.ts'
import { deeds, during, tryBlow } from '../foes/blow.ts'
import { age, mood, search } from '../foes/dead.ts'
import { face, go, halt } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import { arise } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { bearer, drop, led, strung } from '../tendon.ts'

// 徴兵官オズヴァルト。背負った巻き上げ機から戦死者へ神の腱を通し、巻き上げて起こす。
// 腱を切られた兵は倒れ、巻き上げ機が壊れると、つながった兵がまとめて倒れる。
const range = 24
// 一度に率いる数。巻き上げ機を杭に掛けている間だけ増える。
const most = { crank: 5, anchor: 8 } as const
// 巻いた腱が焼け切れるまでに、燃えている必要のある時間。
const toBurn = 5.5 * rate
const rounds = [
  { x: 541, y: 744 },
  { x: 531, y: 733 },
  { x: 524, y: 712 },
  { x: 541, y: 716 },
  { x: 549, y: 735 },
]
const stands = (g: Game, f: Foe) => !f.layer && !g.flag('mastDown') && dist(f, mast) < 90

export function oswald(g: Game, f: Foe, d: FoeDef, v: View) {
  f.form['phase'] ??= 1
  if (f.form['reel'] === undefined) f.form['reel'] = 1
  if (strung(f) && (g.tick + f.seed) % 55 === 0 && v.d < 44)
    g.sound('creak', f, 0, { who: f.kind, far: 38 })
  if (f.mind === 'chase') {
    fight(g, f, d, v)
    return
  }
  if (f.aware >= 1 && v.target) {
    if (f.mind !== 'notice') {
      mood(g, f, 'notice')
      g.sound('roar', f, 40, { who: f.kind, by: f.id })
    }
    halt(f)
    face(f, d, v.target)
    if (age(g, f) > 0.9) mood(g, f, 'chase')
    return
  }
  if (f.mind === 'notice') mood(g, f, 'wary')
  if (f.mind === 'wary' || (v.heard && f.seen)) {
    mood(g, f, 'wary')
    search(g, f, d, d.walk)
    return
  }
  patrol(g, f, d)
}
function fight(g: Game, f: Foe, d: FoeDef, v: View) {
  const t = v.target ?? f.seen
  if (!t || (!v.target && g.tick - (f.seen?.t ?? 0) > 14 * rate)) {
    mood(g, f, 'wary')
    f.aware = 0.4
    return
  }
  // 体力が半分を切ると、一度だけ巻き上げ機を杭に掛けに行く。掛けている間は、隙だらけになる。
  if (strung(f) && f.hp < d.hp * 0.55 && !f.form['stood']) {
    if (!stands(g, f)) f.form['stood'] = 1
    else if (go(g, f, d, foot(g), { speed: d.fast, run: true, stop: 1.1 })) {
      f.form['stood'] = 1
      anchor(g, f, 11)
    } else if (v.d < 2.2 && tryBlow(g, f, d, v, ['slash'])) return
    return
  }
  const names =
    f.form['phase'] === 2 || v.d > 1.7 ? ['slash', 'thrust', 'stamp'] : ['stamp', 'slash']
  if (tryBlow(g, f, d, v, names)) return
  if (strung(f) && g.tick > (f.cool['crank'] ?? 0) && v.d > 2.4 && fallen(g, f).length) {
    crank(g, f)
    return
  }
  const fast = !strung(f) || v.d > 9
  go(g, f, d, t, { speed: fast ? d.fast : d.walk * 1.35, run: fast, stop: 1.5 })
}
function patrol(g: Game, f: Foe, d: FoeDef) {
  const n = (f.form['round'] ??= 0)
  // ひと回りするごとに、巻き上げ機を杭に掛けて休む。その間は、つながった兵も動かない。
  const rest = n % (rounds.length + 1) === rounds.length
  if (rest && strung(f) && stands(g, f)) {
    if (!go(g, f, d, foot(g), { speed: d.walk, stop: 1.1 })) return
    f.form['round'] = n + 1
    anchor(g, f, 38)
    return
  }
  const to = dist(f, mast) < 90 ? rounds[n % rounds.length]! : f.home
  if (
    rest ||
    go(
      g,
      f,
      d,
      { layer: f.layer, ...to, z: g.space.ground(f.layer, to.x, to.y) },
      { speed: d.walk, stop: 1.6 },
    )
  ) {
    halt(f)
    if (g.tick > (f.form['next'] ?? 0)) {
      f.form['next'] = g.tick + 7 * rate
      f.form['round'] = n + 1
    }
  }
}
const foot = (g: Game) => ({ layer: 0, ...post, z: g.space.ground(0, post.x, post.y) })
function crank(g: Game, f: Foe) {
  halt(f)
  f.act = { name: 'crank', t: 0, beat: [40, 14, 26], struck: [] }
  f.cool['crank'] = g.tick + (f.hp < foeOf(f.kind).hp * 0.55 ? 9 : 13) * rate
  g.sound('winch', f, 46, { who: f.kind, by: f.id })
}
function anchor(g: Game, f: Foe, seconds: number) {
  halt(f)
  f.facing = toward(f, mast)
  f.act = { name: 'anchor', t: 0, beat: [30, Math.round(seconds * rate), 24], struck: [] }
  f.form['calm'] = f.mind === 'chase' ? 0 : 1
  g.sound('creak', f, f.mind === 'chase' ? 30 : 8, { stuff: 'wood', by: f.id })
}
// 起こせる遺体。釘を打たれた者、焼かれた者は、もう応えない。
const fallen = (g: Game, f: Foe) =>
  g.active
    .filter(
      (o) =>
        o.dead !== undefined &&
        isDead(o.kind) &&
        !o.still &&
        !o.hidden &&
        !o.burning &&
        o.risen < 3 &&
        g.tick - o.dead > 50 &&
        dist(o, f) < range,
    )
    .toSorted((a, b) => dist(a, g.state.hero) - dist(b, g.state.hero) || (a.id < b.id ? -1 : 1))
function raise(g: Game, f: Foe, n: number, limit: number) {
  const room = limit - led(g).length
  for (const o of fallen(g, f).slice(0, Math.max(0, Math.min(n, room)))) {
    arise(g, o, { hp: 0.6 })
    o.form['led'] = 1
    if (f.mind !== 'chase' || !f.seen) continue
    o.aware = 1
    o.seen = { ...f.seen }
    o.target = 'hero'
    o.mind = 'chase'
  }
}
deeds['crank'] = (g, f) => {
  if (!strung(f)) return
  g.sound('tendon', f, 30, { who: f.kind, by: f.id })
  if (dist(f, g.state.hero) < 20) g.news.push({ kind: 'shake', force: 0.35, long: 16 })
  raise(g, f, 3, most.crank)
}
deeds['anchor'] = (g, f) => {
  g.sound('pound', f, 20, { stuff: 'wood', by: f.id })
  // 切り込みの入った杭は、巻き上げ機の重みで折れる。
  if (g.flag('mastNotch')) topple(g)
}
during['anchor'] = (g, f) => {
  // 杭が折れた時は、同じ tick のうちに動作が消えている。
  const a = f.act
  if (!a) return
  if (f.form['calm']) {
    // 休んでいる間に気づくと、巻き上げ機を杭から外して向き直る。
    if (f.aware >= 1) a.t = a.beat[0] + a.beat[1]
    for (const o of led(g)) if (o.aware < 1) o.vx = o.vy = 0
  } else if (a.t % 60 === 1) {
    g.sound('winch', f, 40, { who: f.kind, by: f.id })
    raise(g, f, 2, most.anchor)
  }
}
// 杭が折れる。巻き上げ機が掛かっていれば、一緒に倒れて壊れる。
export function topple(g: Game) {
  if (g.flag('mastDown')) return
  g.set('mastDown', 1)
  const at = { layer: 0, ...mast, z: g.space.ground(0, mast.x, mast.y) },
    f = bearer(g)
  g.sound('collapse', at, 34, { by: '', stuff: 'wood' })
  g.news.push({ kind: 'shake', force: 0.8, long: 24 })
  if (f?.dead !== undefined || f?.act?.name !== 'anchor') return
  if (!f) return
  f.hp -= 90
  f.stagger = 150
  unwind(g, f, '杭が折れ、巻き上げ機が砕けた。つながった兵が、いっせいに倒れた')
}
// 巻き上げ機を失う。以後は兵を起こせず、梃子の棒だけで襲ってくる。
export function unwind(g: Game, f: Foe, say: string) {
  if (!strung(f)) return
  f.form['reel'] = 0
  f.form['phase'] = 2
  f.form['stood'] = 1
  delete f.act
  g.set('reelLost', 1)
  release(g)
  g.sound('roar', f, 44, { who: f.kind, by: f.id })
  g.say(say)
}
function release(g: Game) {
  for (const o of g.state.foes) {
    if (!o.form['led'] || o.dead !== undefined) continue
    drop(g, o)
    // 巻き上げ機がなければ、二度と起きない。
    o.risen = 3
  }
}
// 腱は体より先に燃える。よろめいていない限り、しばらくすると胴を回して火を消す。
export function smoulder(g: Game, f: Foe) {
  if (f.dead !== undefined) {
    if (f.form['reel'] !== 0) {
      f.form['reel'] = 0
      release(g)
    }
    return
  }
  if (!f.burning) {
    f.form['lit'] = 0
    return
  }
  if (!strung(f)) return
  const lit = (f.form['lit'] = (f.form['lit'] ?? 0) + 1)
  f.form['burn'] = Math.min(1, (f.form['burn'] ?? 0) + 1 / toBurn)
  if (g.tick % 12 === 0) mark(g, 'ember', f, 0.12)
  if (f.form['burn'] >= 1) {
    f.stagger = 110
    unwind(g, f, '巻いた腱が焼け切れた。つながった兵が、いっせいに倒れた')
    return
  }
  if (lit > 3.2 * rate && f.stagger <= 0 && !f.act) {
    f.act = { name: 'crank', t: 0, beat: [16, 10, 20], struck: [] }
    f.burning = 0
    g.sound('winch', f, 20, { who: f.kind, by: f.id })
  }
}
