import { clamp, dist, toward, wrap, type Spot } from '../../core/math.ts'
import { flood } from '../../world/regions/marsh/land.ts'
import type { FoeDef } from '../data/foes.ts'
import { deeds, tryBlow } from '../foes/blow.ts'
import { mood, rouse } from '../foes/dead.ts'
import { face, go, halt } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import { spawn } from '../foes/spawn.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'

// 沼の会衆。水の中だけを動き、桟橋と軒の台には届くが、棟の上には届かない。
// 水が引くと立っていられず、残った体力の分だけ溺死者に分かれる。
const shallow = 1.1
const crowd = 12
export const village = (g: Game) =>
  g.state.foes.find((f) => f.kind === 'congregation' && f.dead === undefined)
const parts = (g: Game, f: Foe) =>
  g.state.foes.filter((o) => o.kind === 'drowned' && o.form['part'] && o.band === f.id)
export function congregation(g: Game, f: Foe, d: FoeDef, v: View) {
  const depth = g.space.depth({ ...f, z: g.space.ground(f.layer, f.x, f.y) })
  f.form['water'] = clamp((depth - 0.4) / 2.2)
  f.form['phase'] = f.hp < d.hp * 0.5 ? 2 : 1
  if (depth < shallow) {
    f.act = { name: 'split', t: 0, beat: [34, 26, 1], struck: [] }
    g.sound('shriek', f, 40, { who: f.kind, by: f.id })
    return
  }
  // 名を呼ばれた者たちは、底に座って動かない。
  if (g.flag('marshNamed')) {
    if (f.mind !== 'idle') mood(g, f, 'idle')
    f.aware = 0
    if (dist(f, f.home) > 1.5) go(g, f, d, f.home, { speed: d.walk, stop: 1.4 })
    else halt(f)
    return
  }
  if (assault(g, f, d)) return
  if (rouse(g, f, v, { pause: 1.3, lose: 10 })) {
    const t = v.target ?? f.seen
    if (!t) return
    if (f.form['phase'] === 2 && !f.form['torn']) {
      f.form['torn'] = 1
      wail(g, f)
      return
    }
    if (tip(g, f, d)) return
    if (tryBlow(g, f, d, v)) return
    // 届かない所へ上がった相手には、沈んでいる者を呼ぶ。
    const beyond = v.d > 7.5 || Math.abs(t.z - f.z) > 2.6
    if (beyond && g.tick > (f.cool['wail'] ?? 0)) {
      wail(g, f)
      return
    }
    const p = beside(g, f, t)
    // 腕の上がらない高さの相手には寄らず、離れて見上げる。
    if (
      !p ||
      (t.z - f.z > 3.6 && v.d < 8) ||
      go(g, f, d, p, { speed: f.form['phase'] === 2 ? d.fast * 1.25 : d.fast, stop: 0.8 })
    ) {
      halt(f)
      face(f, d, t)
    }
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary') {
    const p = f.seen && beside(g, f, f.seen)
    if (g.tick - f.since > 14 * rate || !p) mood(g, f, 'idle')
    else go(g, f, d, p, { speed: d.walk, stop: 1 })
    return
  }
  if (dist(f, f.home) > 1.5) go(g, f, d, f.home, { speed: d.walk, stop: 1.2 })
  else halt(f)
  if ((g.tick + f.seed) % 190 === 0) g.sound('bubble', f, 0, { who: f.kind, far: 26 })
}
// 礼拝堂へ逃げ込んだ相手は、西の壁を破って追う。塔の階段から上には、破った後も手が届かない。
export const gable = { layer: 0, x: 752.6, y: 545, z: flood.high }
const front = { layer: 0, x: gable.x - 3.2, y: gable.y, z: flood.high - 2.2 }
const sheltered = (g: Game) =>
  g.site.room({ ...g.state.hero, z: g.state.hero.z + 0.2 })?.house.item.part === 'chapelSunken'
function assault(g: Game, f: Foe, d: FoeDef) {
  if (g.flag('chapelBroken') || !sheltered(g) || g.state.hero.dead !== undefined) {
    delete f.form['ram']
    return false
  }
  if (!f.form['ram']) {
    if (f.mind !== 'chase' || dist(f, front) > 34) return false
    f.form['ram'] = 1
  }
  if (dist(f, front) > 0.7) {
    go(g, f, d, front, { speed: d.fast * 1.25 })
    return true
  }
  halt(f)
  face(f, d, gable)
  if (Math.abs(wrap(toward(f, gable) - f.facing)) > 0.2) return true
  f.act = { name: 'ram', t: 0, beat: [84, 10, 60], struck: [] }
  g.say('西の壁が軋み、石の隙間から水が噴き出した')
  return true
}
// 壁が持ちこたえている間、押すたびに軋みと水音を出す。
export function strain(g: Game) {
  const f = village(g),
    t = f?.act?.name === 'ram' ? f.act.t : -1
  if (t < 0 || t >= f!.act!.beat[0]) return
  if (t % 14 === 1) g.sound('pour', gable, 0, { far: 30 })
  if (t !== 6 && t !== 28 && t !== 55) return
  g.sound(t === 6 ? 'creak' : 'crack', gable, 0, { stuff: 'stone', far: 40 })
  g.sound('splash', { ...gable, x: gable.x + 0.9 }, 0, { far: 24 })
  if (dist(gable, g.state.hero) < 24)
    g.news.push({ kind: 'shake', force: 0.2 + t * 0.005, long: 10 })
}
deeds['ram'] = (g, f) => {
  const h = g.state.hero
  g.set('chapelBroken')
  delete f.form['ram']
  g.sound('collapse', gable, 40, { by: f.id, stuff: 'stone' })
  for (const y of [-1.6, 0, 1.6])
    g.sound('splash', { ...gable, x: gable.x + 1.2, y: gable.y + y }, 0, { far: 40 })
  if (dist(gable, h) < 40) {
    g.news.push({ kind: 'shake', force: 1, long: 26 })
    g.say('礼拝堂の西の壁が破れた。舟でも通れる')
  }
  // 崩れた石と波は、壁際にいる者だけに届く。
  if (h.layer || dist(gable, h) > 3 || h.z > gable.z + 1.5) return
  harmHero(g, { harm: 20, how: 'crush', by: f.id, from: 0, push: 2.6 })
}
// 相手に手の届く、いちばん近い深みを選ぶ。
function beside(g: Game, f: Foe, t: Spot) {
  let best: Spot | undefined,
    least = 1e9
  for (const r of [0, 2.6, 4, 5.8])
    for (let k = 0; k < (r ? 12 : 1); k++) {
      const x = t.x + Math.cos((k * Math.PI) / 6) * r,
        y = t.y + Math.sin((k * Math.PI) / 6) * r,
        z = g.space.water(f.layer, x, y) - 2.2
      // 建物の中には、体が入らない。
      if (g.site.room({ layer: f.layer, x, y, z: z + 2 })) continue
      if (z - g.space.ground(f.layer, x, y) < -0.6 || !g.space.free(f.layer, x, y, z, 1.3, 2))
        continue
      const s = r * 1.5 + Math.hypot(x - f.x, y - f.y)
      if (s < least) {
        least = s
        best = { x, y }
      }
    }
  return best && { layer: f.layer, ...best, z: g.space.water(f.layer, best.x, best.y) - 2.2 }
}
// 舟の下から起き上がり、ひっくり返す。
function tip(g: Game, f: Foe, d: FoeDef) {
  const h = g.state.hero
  if (!h.boat || dist(f, h) > 4.8 || g.tick < (f.cool['tip'] ?? 0)) return false
  f.cool['tip'] = g.tick + 12 * rate
  f.act = { name: 'slam', t: 0, beat: [36, 6, 40], struck: [], aim: toward(f, h) }
  face(f, d, h)
  g.sound('roar', f, 0, { who: f.kind, far: 40 })
  return true
}
deeds['slam'] = (g, f) => {
  const h = g.state.hero
  if (f.kind !== 'congregation' || !h.boat || dist(f, h) > 6) return
  delete h.boat
  g.sound('splash', h, 20, { by: f.id })
  g.news.push({ kind: 'shake', force: 0.8, long: 14 })
  harmHero(g, { harm: 8, how: 'crush', by: f.id, from: toward(f, h) })
  g.say('舟がひっくり返った')
}
function wail(g: Game, f: Foe) {
  f.cool['wail'] = g.tick + (f.form['phase'] === 2 ? 15 : 22) * rate
  f.act = { name: 'wail', t: 0, beat: [28, 40, 22], struck: [] }
}
deeds['wail'] = (g, f) => {
  const h = g.state.hero
  g.sound('shriek', f, 46, { who: f.kind, by: f.id })
  if (dist(f, h) < 26) g.news.push({ kind: 'shake', force: 0.45, long: 40 })
  const near = g.active.filter(
    (o) => o.kind === 'drowned' && o.dead === undefined && dist(o, f) < 34,
  )
  for (const o of near.slice(0, f.form['phase'] === 2 ? 7 : 4)) {
    o.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    o.target = 'hero'
    o.aware = 1
    mood(g, o, 'chase')
  }
  // 体から剥がれた者が、先に泳いでくる。数だけ体力が減る。
  if (f.form['phase'] === 2 && near.length < 7) {
    shed(g, f, 2)
    f.hp = Math.max(60, f.hp - 60)
  }
}
function shed(g: Game, f: Foe, n: number, part = 0) {
  const r = g.random('congregation'),
    { hero: h } = g.state
  for (let i = 0; i < n; i++) {
    let p = { x: f.x, y: f.y }
    for (let k = 0; k < 14; k++) {
      const a = (i / n) * 6.283 + r() * 0.9,
        s = 1.1 + r() * 2.6 + k * 0.1,
        q = { x: f.x + Math.cos(a) * s, y: f.y + Math.sin(a) * s },
        z = g.space.stand(f.layer, q.x, q.y, f.z + 0.4)
      if (!g.space.free(f.layer, q.x, q.y, z, 0.35, 1.6) || Math.abs(z - f.z) > 2.4) continue
      p = q
      break
    }
    const o = spawn(
      g,
      'drowned',
      {
        layer: f.layer,
        ...p,
        z: g.space.stand(f.layer, p.x, p.y, f.z + 0.4),
        turn: toward(f, p),
      },
      {
        band: f.id,
        form: part ? { part: 1 } : {},
        mind: 'chase',
        aware: 1,
        target: 'hero',
        seen: { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick },
        stagger: part ? 20 + r.int(50) : 0,
      },
    )
    g.active.push(o)
  }
}
deeds['split'] = (g, f) => {
  if (f.kind !== 'congregation') return
  const n = Math.max(4, Math.round((crowd * f.hp) / 900))
  g.sound('collapse', f, 34, { by: f.id })
  g.news.push({ kind: 'shake', force: 0.9, long: 26 })
  shed(g, f, n, 1)
  f.form['split'] = n
  f.hidden = true
  delete f.act
  f.vx = f.vy = 0
  if (dist(f, g.state.hero) < 40) g.say('支える水をなくして、会衆が一人ずつに分かれた')
}
// 分かれている間の始末。全員を倒せば終わり、水が戻れば残りの者で集まり直す。
export function regather(g: Game) {
  const f = village(g)
  if (!f?.hidden || !f.form['split']) return
  const left = parts(g, f).filter((o) => o.dead === undefined || (!o.still && o.form['sham']))
  if (!left.length) {
    f.hp = 0
    f.dead = g.tick
    f.fell = 0
    f.still = 'eaten'
    fallen(g)
    return
  }
  if ((g.state.levels[flood.name] ?? flood.high) < flood.high - 0.1) return
  f.hp = Math.max(60, (f.hp * left.length) / f.form['split'])
  for (const o of left) {
    if (g.state.hero.held?.by === o.id) delete g.state.hero.held
    g.state.foes.splice(g.state.foes.indexOf(o), 1)
  }
  g.active = g.active.filter((o) => !left.includes(o))
  delete f.form['split']
  delete f.hidden
  Object.assign(f, { x: f.home.x, y: f.home.y, z: f.home.z, aware: 0, stagger: 0 })
  delete f.path
  delete f.goal
  delete f.seen
  mood(g, f, 'idle')
  g.sound('gurgle', f, 0, { who: f.kind, far: 50 })
}
export function fallen(g: Game) {
  if (g.flag('congregationDown')) return
  g.set('congregationDown')
  // 心臓を止めて静まった時は、遠い地下にいる。
  if (!g.state.ending && !g.state.hero.layer) g.say('水の中の影が、ひとつ残らず静かになった')
}
