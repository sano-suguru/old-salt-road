import { clamp, dist, toward, turnTo, wrap, type Spot } from '../../core/math.ts'
import { crushes, inner, roost, round } from '../../world/regions/city/belfry.ts'
import type { FoeDef } from '../data/foes.ts'
import { rouse } from '../foes/doze.ts'
import { arise } from '../foes/spawn.ts'
import { deeds, tryBlow } from '../foes/blow.ts'
import { mood } from '../foes/dead.ts'
import { halt, push } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { isNight, nightOf, rate, type Foe } from '../state.ts'

// 弔いの鐘。昼は東の広場に座り、最初の鼓動で立って、夜通し決まった道を往復する。
// 鐘で眠る死者を起こし、夜ごとに一軒を踏み抜く。体力ではほとんど削れず、中へ上って鐘を落とすと止まる。
const waking = 6
export const tower = (g: Game) => g.state.foes.find((f) => f.kind === 'knell')
// 主人公が鐘楼の中にいるか。
export const aboard = (g: Game) =>
  g.state.hero.layer > 0 && g.site.cave(g.state.hero.layer)?.plan.id === inner.id
const legs = round.map((p, i) => {
  const q = round[Math.min(round.length - 1, i + 1)]!
  return Math.hypot(q.x - p.x, q.y - p.y)
})
const whole = legs.reduce((a, b) => a + b, 0)
// 道を行き来する者の、進んだ長さから求めた位置と次の点。
export function along(far: number): Spot & { next: number; step: 1 | -1 } {
  const t = far % (whole * 2),
    back = t > whole
  let s = back ? whole * 2 - t : t,
    i = 0
  while (i < round.length - 2 && s > legs[i]!) s -= legs[i++]!
  const a = round[i]!,
    b = round[i + 1]!,
    u = clamp(s / legs[i]!)
  return {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    next: back ? i : i + 1,
    step: back ? -1 : 1,
  }
}
const sound = (g: Game, f: Foe, name: 'quake' | 'creak' | 'step', far: number) =>
  g.sound(name, f, 0, { who: f.kind, far })
export function knell(g: Game, f: Foe, d: FoeDef, v: View) {
  const { state } = g,
    h = state.hero,
    { form } = f
  form['bell'] = g.flag('bellDown') ? 0 : 1
  form['awake'] ??= 0
  if (!form['bell']) {
    halt(f)
    return
  }
  const night = isNight(state),
    home = dist(f, roost) < 0.7
  if (!night && home) {
    f.x = roost.x
    f.y = roost.y
    f.vx = f.vy = 0
    f.facing = turnTo(f.facing, roost.turn, 1.2 / rate)
    if (Math.abs(wrap(f.facing - roost.turn)) < 0.05)
      form['awake'] = Math.max(0, form['awake'] - 1 / (waking * rate))
    if (form['awake'] <= 0) mood(g, f, 'idle')
    return
  }
  if (form['awake'] < 1) {
    // 腕で地面を押し、脚を土から引き抜く。
    halt(f)
    if (form['awake'] === 0) sound(g, f, 'quake', 90)
    else if (state.tick % 26 === 0) sound(g, f, 'creak', 60)
    form['awake'] = Math.min(1, form['awake'] + 1 / (waking * rate))
    if (form['awake'] === 1) {
      form['leg'] = 1
      form['step'] = 1
      toll(g, f)
    }
    if (dist(f, h) < 40 && state.tick % 12 === 0)
      g.news.push({ kind: 'shake', force: 0.35, long: 12 })
    return
  }
  if (tryBlow(g, f, d, v)) return
  if (g.tick > (f.cool['toll'] ?? 0)) {
    toll(g, f)
    return
  }
  const target = night ? crushes[crushOf(g)] : undefined
  // 家の中や軒下に人がいる夜は、足を下ろさずに離れる。
  if (form['errand'] && target && !h.layer && dist(h, target) < 9) {
    form['spared'] = nightOf(state)
    delete form['errand']
    return
  }
  // 近くの相手には一歩だけ踏み出すが、道からは離れない。
  if (v.sees && v.d < 8.5) {
    if (v.d > 4.4 && dist(f, f.home) < 3.6) push(g, f, d, toward(f, h), { speed: d.walk })
    else halt(f)
    f.facing = turnTo(f.facing, toward(f, h), d.turn / rate)
    return
  }
  if (form['errand'] && !target) delete form['errand']
  if (form['errand'] && target) {
    if (dist(f, target.foot) > 0.6) {
      tread(g, f, d, target.foot)
      return
    }
    halt(f)
    f.facing = turnTo(f.facing, toward(f, target), d.turn / rate)
    if (Math.abs(Math.sin(toward(f, target) - f.facing)) > 0.08) return
    f.act = {
      name: 'stomp',
      t: 0,
      beat: [30, 5, 34],
      struck: [],
      aim: f.facing,
      form: { crush: 1 },
    }
    f.cool['stomp'] = g.tick + 160
    return
  }
  form['leg'] ??= 1
  form['step'] ??= 1
  if (!night) form['step'] = -1
  const leg = form['leg'],
    to = round[leg]!
  if (dist(f, to) > 0.6) {
    tread(g, f, d, to)
    return
  }
  if (target?.at === leg) {
    form['errand'] = 1
    return
  }
  if (leg === 0 && !night) return
  if (leg === round.length - 1) form['step'] = -1
  if (leg === 0) form['step'] = 1
  form['leg'] = leg + form['step']
}
function tread(g: Game, f: Foe, d: FoeDef, to: Spot) {
  push(g, f, d, toward(f, to), { speed: d.walk })
  Object.assign(f.home, { x: f.x, y: f.y, z: f.z })
  if (g.tick % 26 !== 0 || Math.hypot(f.vx, f.vy) < 0.3) return
  sound(g, f, 'quake', 70)
  const far = dist(f, g.state.hero)
  if (!g.state.hero.layer && far < 34)
    g.news.push({ kind: 'shake', force: 0.5 * (1 - far / 34), long: 8 })
}
function toll(g: Game, f: Foe) {
  f.cool['toll'] = g.tick + 24 * rate
  f.act = { name: 'toll', t: 0, beat: [30, 12, 48], struck: [] }
}
// 今夜踏み抜く家。一晩に一軒までで、人をかばって足を止めた夜は諦める。
function crushOf(g: Game) {
  const f = tower(g),
    n = nightOf(g.state)
  if (f?.form['crushed'] === n || f?.form['spared'] === n) return -1
  return crushes.findIndex((c) => !g.flag(c.flag))
}
deeds['toll'] = (g, f) => {
  g.sound('bell', { ...f, z: f.z + 10 }, 46, { who: f.kind, by: f.id, far: 130 })
  // 眠っていた者と、死体に紛れていた者が起きる。
  for (const o of g.active) {
    if (o === f || o.layer !== f.layer || dist(o, f) > 42) continue
    if (o.form['sham']) arise(g, o)
    else if (o.dead !== undefined) continue
    else if (o.form['doze'] || o.mind === 'rest') rouse(g, o)
    else if (o.form['lurk']) {
      delete o.form['lurk']
      delete o.form['hide']
      mood(g, o, 'wander')
    }
  }
}
deeds['stomp'] = (g, f) => {
  if (f.kind !== 'knell') return
  g.news.push({ kind: 'shake', force: 0.9, long: 24 })
  if (!f.act?.form?.['crush']) return
  const c = crushes[crushOf(g)]
  if (!c) return
  g.set(c.flag)
  f.form['crushed'] = nightOf(g.state)
  delete f.form['errand']
  g.sound('crash', { ...f, x: c.x, y: c.y }, 40, { by: f.id, stuff: 'wood', far: 110 })
  g.sound('crack', { ...f, x: c.x, y: c.y }, 0, { stuff: 'stone', far: 80 })
}
// 主人公から遠い時と、中にいる時の進行。位置は時刻だけで決める。
export function stroll(g: Game) {
  const f = tower(g)
  if (!f) return
  const { state } = g,
    h = state.hero,
    down = !!g.flag('bellDown')
  if (f.dead !== undefined && !down) g.set('bellDown')
  if (!g.active.includes(f) && !down && f.dead === undefined && state.tick % 15 === 0) {
    const night = isNight(state)
    f.form['bell'] = 1
    f.form['awake'] = night ? 1 : 0
    delete f.form['errand']
    delete f.act
    const p = night ? along(state.tick / rate) : { ...roost, next: 1, step: 1 as const }
    f.x = p.x
    f.y = p.y
    f.z = g.space.ground(0, p.x, p.y)
    f.form['leg'] = p.next
    f.form['step'] = p.step
    f.facing = night ? toward(f, round[p.next]!) : roost.turn
    // 遠くの夜のうちに、家が一軒ずつなくなっていく。
    const c =
      night && state.tick % 900 === 0 && (h.layer || dist(h, roost) > 90)
        ? crushes[crushOf(g)]
        : undefined
    if (c) {
      g.set(c.flag)
      f.form['crushed'] = nightOf(state)
    }
  }
  const sits = f.dead === undefined && dist(f, roost) < 0.8 && (f.form['awake'] ?? 0) <= 0
  if (sits !== !!g.flag('knellSits')) {
    g.set('knellSits', sits ? 1 : 0)
    if (aboard(g) && !sits && !down) {
      g.say('床が片側へ持ち上がった。塔が、立った')
      g.news.push({ kind: 'shake', force: 1, long: 60 })
      g.sound('quake', h, 0, { far: 60 })
    }
  }
  if (!aboard(g)) return
  if (!sits && !down && state.tick % 34 === 0) {
    // 歩くたびに床が傾く。
    g.sound(state.tick % 68 ? 'creak' : 'quake', h, 0, { far: 30 })
    g.news.push({ kind: 'shake', force: 0.28, long: 10 })
  }
  if (g.flag('knellLeap')) leap(g, f)
}
// 歩いている塔から降りる。塔が今いる所の脇に落ちる。
function leap(g: Game, f: Foe) {
  g.set('knellLeap', 0)
  const h = g.state.hero
  for (let i = 0; i < 24; i++) {
    const a = f.facing + Math.PI + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 8,
      r = 3.2 + Math.floor(i / 16) * 1.4,
      x = f.x + Math.cos(a) * r,
      y = f.y + Math.sin(a) * r,
      z = g.space.stand(0, x, y, f.z + 0.4)
    if (!g.space.free(0, x, y, z, 0.32)) continue
    Object.assign(h, { layer: 0, x, y, z, vx: 0, vy: 0, vz: 0, facing: a })
    break
  }
  g.active = []
  g.news.push({ kind: 'cut', long: 14 })
  g.sound('land', h, 10, { by: 'hero', stuff: 'stone' })
  if (!g.flag('bellDown')) harmHero(g, { harm: 9, how: 'fall', by: '揺れる戸口' })
}
