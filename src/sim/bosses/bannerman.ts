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

// 旗持ち。旗を振って倒れた兵を起こす。旗を失うと、起こした兵はまとめて倒れる。
const range = 24
// 一度に率いる数。杭に旗を立てている間だけ増える。
const most = { wave: 5, plant: 8 } as const
// 旗が焼け落ちるまでに、燃えている必要のある時間。
const toBurn = 5.5 * rate
const rounds = [
  { x: 541, y: 744 },
  { x: 531, y: 733 },
  { x: 524, y: 712 },
  { x: 541, y: 716 },
  { x: 549, y: 735 },
]
export const bearer = (g: Game) => g.state.foes.find((f) => f.kind === 'bannerman' && !f.hidden)
const flying = (f: Foe) => f.form['flag'] !== 0
const led = (g: Game) => g.active.filter((o) => o.form['led'] && o.dead === undefined)
const stands = (g: Game, f: Foe) => !f.layer && !g.flag('mastDown') && dist(f, mast) < 90

export function bannerman(g: Game, f: Foe, d: FoeDef, v: View) {
  f.form['phase'] ??= 1
  if (f.form['flag'] === undefined) f.form['flag'] = 1
  if (flying(f) && (g.tick + f.seed) % 55 === 0 && v.d < 44)
    g.sound('cloth', f, 0, { who: f.kind, far: 38 })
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
  // 体力が半分を切ると、一度だけ杭へ旗を立てに行く。立てている間は、隙だらけになる。
  if (flying(f) && f.hp < d.hp * 0.55 && !f.form['stood']) {
    if (!stands(g, f)) f.form['stood'] = 1
    else if (go(g, f, d, foot(g), { speed: d.fast, run: true, stop: 1.1 })) {
      f.form['stood'] = 1
      plant(g, f, 11)
    } else if (v.d < 2.2 && tryBlow(g, f, d, v, ['slash'])) return
    return
  }
  const names =
    f.form['phase'] === 2 || v.d > 1.7 ? ['slash', 'thrust', 'stamp'] : ['stamp', 'slash']
  if (tryBlow(g, f, d, v, names)) return
  if (flying(f) && g.tick > (f.cool['wave'] ?? 0) && v.d > 2.4 && fallen(g, f).length) {
    wave(g, f)
    return
  }
  const fast = !flying(f) || v.d > 9
  go(g, f, d, t, { speed: fast ? d.fast : d.walk * 1.35, run: fast, stop: 1.5 })
}
function patrol(g: Game, f: Foe, d: FoeDef) {
  const n = (f.form['round'] ??= 0)
  // ひと回りするごとに、杭へ旗を立てて休む。その間は、起こされた兵も動かない。
  const rest = n % (rounds.length + 1) === rounds.length
  if (rest && flying(f) && stands(g, f)) {
    if (!go(g, f, d, foot(g), { speed: d.walk, stop: 1.1 })) return
    f.form['round'] = n + 1
    plant(g, f, 38)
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
function wave(g: Game, f: Foe) {
  halt(f)
  f.act = { name: 'wave', t: 0, beat: [40, 14, 26], struck: [] }
  f.cool['wave'] = g.tick + (f.hp < foeOf(f.kind).hp * 0.55 ? 9 : 13) * rate
  g.sound('call', f, 46, { who: f.kind, by: f.id })
}
function plant(g: Game, f: Foe, seconds: number) {
  halt(f)
  f.facing = toward(f, mast)
  f.act = { name: 'plant', t: 0, beat: [30, Math.round(seconds * rate), 24], struck: [] }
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
deeds['wave'] = (g, f) => {
  if (!flying(f)) return
  g.sound('swing', f, 30, { who: f.kind, by: f.id })
  if (dist(f, g.state.hero) < 20) g.news.push({ kind: 'shake', force: 0.35, long: 16 })
  raise(g, f, 3, most.wave)
}
deeds['plant'] = (g, f) => {
  g.sound('pound', f, 20, { stuff: 'wood', by: f.id })
  // 切り込みの入った杭は、旗の重みで折れる。
  if (g.flag('mastNotch')) topple(g)
}
during['plant'] = (g, f) => {
  // 杭が折れた時は、同じ tick のうちに動作が消えている。
  const a = f.act
  if (!a) return
  if (f.form['calm']) {
    // 休んでいる間に気づくと、旗を抜いて向き直る。
    if (f.aware >= 1) a.t = a.beat[0] + a.beat[1]
    for (const o of led(g)) if (o.aware < 1) o.vx = o.vy = 0
  } else if (a.t % 60 === 1) {
    g.sound('call', f, 40, { who: f.kind, by: f.id })
    raise(g, f, 2, most.plant)
  }
}
// 杭が折れる。旗が立っていれば、旗ごと倒れる。
export function topple(g: Game) {
  if (g.flag('mastDown')) return
  g.set('mastDown', 1)
  const at = { layer: 0, ...mast, z: g.space.ground(0, mast.x, mast.y) },
    f = bearer(g)
  g.sound('collapse', at, 34, { by: '', stuff: 'wood' })
  g.news.push({ kind: 'shake', force: 0.8, long: 24 })
  if (f?.dead !== undefined || f?.act?.name !== 'plant') return
  if (!f) return
  f.hp -= 90
  f.stagger = 150
  furl(g, f, '杭が折れ、旗が泥に沈んだ。立っていた兵が、いっせいに倒れた')
}
// 旗を失う。以後は兵を起こせず、竿だけで襲ってくる。
export function furl(g: Game, f: Foe, say: string) {
  if (!flying(f)) return
  f.form['flag'] = 0
  f.form['phase'] = 2
  f.form['stood'] = 1
  delete f.act
  g.set('flagLost', 1)
  release(g)
  g.sound('roar', f, 44, { who: f.kind, by: f.id })
  g.say(say)
}
// 旗に起こされた兵を、元の遺体へ戻す。
export function release(g: Game) {
  for (const o of g.state.foes) {
    if (!o.form['led'] || o.dead !== undefined) continue
    delete o.form['led']
    delete o.act
    delete o.path
    o.dead = g.tick
    o.fell = o.facing
    o.hp = 0
    o.mind = 'idle'
    o.risen = 3
    if (g.state.hero.held?.by === o.id) delete g.state.hero.held
    g.sound('fall', o, 0, { by: '', stuff: 'flesh', who: o.kind, far: 26 })
  }
}
// 旗は体より先に燃える。よろめいていない限り、しばらくすると振って火を消す。
export function smoulder(g: Game, f: Foe) {
  if (f.dead !== undefined) {
    if (f.form['flag'] !== 0) {
      f.form['flag'] = 0
      release(g)
      g.set('bannermanDead', 1)
    }
    return
  }
  if (!f.burning) {
    f.form['lit'] = 0
    return
  }
  if (!flying(f)) return
  const lit = (f.form['lit'] = (f.form['lit'] ?? 0) + 1)
  f.form['burn'] = Math.min(1, (f.form['burn'] ?? 0) + 1 / toBurn)
  if (g.tick % 12 === 0) mark(g, 'ember', f, 0.12)
  if (f.form['burn'] >= 1) {
    f.stagger = 110
    furl(g, f, '旗が燃え尽きた。立っていた兵が、いっせいに倒れた')
    return
  }
  if (lit > 3.2 * rate && f.stagger <= 0 && !f.act) {
    f.act = { name: 'wave', t: 0, beat: [16, 10, 20], struck: [] }
    f.burning = 0
    g.sound('swing', f, 20, { who: f.kind, by: f.id })
  }
}
