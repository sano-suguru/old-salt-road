import { clamp, dist, toward, wrap } from '../../core/math.ts'
import type { Pos } from '../../world/site.ts'
import type { FoeDef } from '../data/foes.ts'
import { during, start, tryBlow } from '../foes/blow.ts'
import { age, mood } from '../foes/dead.ts'
import { face, go, halt, push } from '../foes/move.ts'
import type { View } from '../foes/sense.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'

// 坑夫長ゴルム。音だけを頼りに歩き、殴り、突進する。支柱か籠の下へ誘うと、瓦礫に挟まる。
export const digger = (g: Game) =>
  g.state.foes.find((f) => f.kind === 'golm' && f.dead === undefined && !f.hidden)
// 楔の間の口。瓦礫の手前に立って、崩す。
const mouth = { x: 1067, y: 493.6 } as const
const digs = 6
const inside = (p: Pos) => Math.hypot(p.x - 1067, p.y - 480) < 9.4 && p.y < 488.6
// 支柱の下敷きになっている長さ（秒）。二度目からは、もがき方を覚えて早く抜ける。
export function pin(g: Game, f: Foe, long: number) {
  f.form['pinned'] = 1
  f.form['open'] = 1
  f.form['free'] = g.tick + long * rate
  f.form['phase'] = 2
  delete f.form['charge']
  delete f.form['ram']
  delete f.act
  delete f.path
  f.stagger = 0
  f.vx = f.vy = 0
  f.running = false
  mood(g, f, 'wary')
}
// 歌を聞いている間は、壁の前に立って動かない。
export function lull(g: Game, f: Foe, long: number) {
  if (f.form['pinned']) return
  f.form['lull'] = g.tick + long * rate
  f.aware = 0
  delete f.seen
  delete f.target
  delete f.path
  delete f.form['charge']
  delete f.form['ram']
  mood(g, f, 'idle')
}
function stride(g: Game, f: Foe) {
  const s = Math.hypot(f.vx, f.vy)
  // 少なくとも一歩進んでから足が止まった時にだけ、息を吐く。
  if (s < 0.35 && f.form['walking']) {
    delete f.form['walking']
    if (!f.form['pinned']) g.sound('breath', f, 0, { who: f.kind, far: 19 })
  }
  f.form['stride'] = (f.form['stride'] ?? 0) + s / rate
  if (f.form['stride'] < (f.running ? 2 : 1.5)) return
  f.form['stride'] = 0
  // 進む向きが一歩前と逆になったら、靴底が岩を擦る。探している先は参照しない。
  const way = Math.atan2(f.vy, f.vx),
    last = f.form['stepWay']
  if (last !== undefined && Math.cos(way - last) < -0.4)
    g.sound('drag', f, 0, { who: f.kind, far: 24 })
  f.form['stepWay'] = way
  f.form['walking'] = 1
  g.sound('step', f, 0, {
    who: f.kind,
    stuff: g.space.footing(f).stuff,
    far: 44,
  })
  const near = 1 - dist(f, g.state.hero) / 20
  if (near > 0) g.news.push({ kind: 'shake', force: 0.08 + near * 0.3, long: 6 })
}
const calm = (g: Game, f: Foe) => !!g.flag('stake/mine') && !f.form['wrath']
export function golm(g: Game, f: Foe, d: FoeDef, v: View) {
  stride(g, f)
  if (f.form['pinned']) {
    struggle(g, f)
    return
  }
  if (f.hp < d.hp * 0.5) f.form['phase'] = 2
  if (f.form['last'] === 1 && f.hurt !== undefined && g.tick - f.hurt < 30) {
    // 打たれれば、歌も楔も忘れる。
    f.form['wrath'] = 1
    delete f.form['lull']
  }
  if (calm(g, f)) {
    rest(g, f, d)
    return
  }
  if ((f.form['lull'] ?? 0) > g.tick) {
    listen(g, f, d)
    return
  }
  delete f.form['lull']
  if (f.form['ram']) {
    ram(g, f, d)
    return
  }
  if (f.mind === 'notice') mood(g, f, 'chase')
  const to = f.seen
  if (f.aware > 0.2 && to && g.tick - to.t < rate && f.mind !== 'chase')
    mood(g, f, f.target === 'hero' && f.aware >= 1 ? 'chase' : 'wary')
  // 楔の間から音がすれば、口を塞ぐ瓦礫を殴って崩す。
  if (to && inside(to) && !inside(f) && !g.flag('mineBreach')) {
    if (g.tick - to.t < 24 * rate) {
      breach(g, f, d)
      return
    }
  }
  if (f.mind === 'chase') {
    hunt(g, f, d, v)
    return
  }
  if (f.mind === 'wary') {
    grope(g, f, d)
    return
  }
  patrol(g, f, d)
}
function struggle(g: Game, f: Foe) {
  halt(f)
  const left = (f.form['free'] ?? 0) - g.tick
  if (left > 0) {
    // 抜ける前の8秒は、間を詰めてもがき、瓦礫が動く音で知らせる。
    const every = left < 8 * rate ? 38 : 120
    if (left % every === 0) {
      g.sound('growl', f, 0, { who: f.kind, far: 40 })
      if (left < 8 * rate) {
        g.sound('crack', f, 0, { stuff: 'stone', far: 36 })
        g.news.push({ kind: 'shake', force: 0.3, long: 8 })
      }
    }
    return
  }
  delete f.form['pinned']
  delete f.form['free']
  f.form['open'] = 0
  f.act = { name: 'hark', t: 0, beat: [14, 26, 8], struck: [] }
  g.sound('collapse', f, 0, { stuff: 'stone', far: 40 })
  g.sound('roar', f, 0, { who: f.kind, far: 60 })
  g.news.push({ kind: 'shake', force: 0.8, long: 16 })
}
function hunt(g: Game, f: Foe, d: FoeDef, v: View) {
  const to = f.seen
  if (!to || g.tick - to.t > 9 * rate) {
    f.aware = 0.4
    mood(g, f, 'wary')
    return
  }
  const near = dist(f, to),
    fresh = g.tick - to.t < 1.2 * rate,
    // 聞こえた所を殴る。そこにいるとは限らない。
    mark = { ...to, id: 'hero', r: 0.3, tall: 1.7 }
  if (fresh && tryBlow(g, f, d, { ...v, sees: true, d: near, target: mark })) return
  if (near < 1.6) {
    // 音が途切れると、両手で辺りを探る。
    if (!fresh && g.tick >= (f.cool['grope'] ?? 0)) feel(g, f)
    else halt(f)
    return
  }
  // 間に支柱があっても、見えないので突っ込む。
  const open =
      g.space.ray(f.layer, { x: f.x, y: f.y, z: f.z + 1.6 }, { x: to.x, y: to.y, z: to.z + 1.2 }) >
      0.97,
    second = f.form['phase'] === 2
  if (open && fresh && near > 4.6 && near < 19 && g.tick >= (f.cool['ram'] ?? 0)) {
    halt(f)
    if (face(f, d, to, 1.6) > 0.3) return
    f.cool['ram'] = g.tick + (second ? 5.5 : 8) * rate
    f.form['ram'] = g.tick + 34 + Math.round((near / d.fast + 0.7) * rate)
    f.form['struck'] = 0
    f.act = { name: 'charge', t: 0, beat: [30, 3, 1], struck: [] }
    g.sound('roar', f, 0, { who: f.kind, far: 60 })
    return
  }
  if (second && open && fresh && near > 6 && g.tick >= (f.cool['hurl'] ?? 0)) {
    halt(f)
    if (face(f, d, to, 1.6) > 0.25) return
    f.cool['hurl'] = g.tick + 9 * rate
    f.act = { name: 'hurl', t: 0, beat: [34, 6, 26], struck: [], aim: f.facing }
    g.sound('growl', f, 0, { who: f.kind, far: 40 })
    return
  }
  go(g, f, d, to, { speed: second ? 3.4 : 2.8, stop: 1.4 })
}
// 突進。急には曲がれず、壁に当たると自分がよろめく。
function ram(g: Game, f: Foe, d: FoeDef) {
  const h = g.state.hero,
    to = f.seen ?? h
  if (g.tick > f.form['ram']!) {
    delete f.form['ram']
    delete f.form['charge']
    halt(f)
    return
  }
  // 勢いが付いてから壁に当たると、しばらく動けない。
  if (Math.hypot(f.vx, f.vy) > 2.8) f.form['charge'] = 1
  else if (f.form['charge']) {
    delete f.form['charge']
    delete f.form['ram']
    return
  }
  const passed = Math.abs(wrap(toward(f, to) - f.facing)) > 1.1
  push(g, f, d, passed ? f.facing : toward(f, to), { speed: d.fast * 1.5, run: true })
  if (f.form['struck'] || h.layer !== f.layer || Math.abs(h.z - f.z) > 1.6) return
  if (dist(f, h) > d.r + 0.75 || Math.abs(wrap(toward(f, h) - f.facing)) > 1.3) return
  f.form['struck'] = 1
  harmHero(g, { harm: 46, how: 'crush', from: f.facing, by: f.id, heavy: true, push: 5 })
}
function feel(g: Game, f: Foe) {
  f.cool['grope'] = g.tick + 3 * rate
  f.act = { name: 'grope', t: 0, beat: [14, 56, 14], struck: [] }
  g.sound('sniff', f, 0, { who: f.kind, far: 26 })
}
// 聞き耳を立てている間に音がすれば、すぐに動き出す。
during['hark'] = (g, f) => {
  if (f.kind === 'golm' && f.aware > 0.2 && f.seen && g.tick - f.seen.t < 20) delete f.act
}
// 探る手に触れたら、居場所が分かる。
during['grope'] = (g, f, d) => {
  const h = g.state.hero
  if (h.dead !== undefined || h.layer !== f.layer || h.hidden) return
  if (dist(f, h) > d.r + 1.5 || Math.abs(h.z - f.z) > 1.6) return
  if (Math.abs(wrap(toward(f, h) - f.facing)) > 1) return
  f.aware = 1
  f.target = 'hero'
  f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
  delete f.act
  mood(g, f, 'chase')
  g.sound('growl', f, 0, { who: f.kind, far: 40 })
}
function grope(g: Game, f: Foe, d: FoeDef) {
  if (!f.seen || age(g, f) > 30) {
    mood(g, f, 'idle')
    f.aware = 0
    delete f.seen
    delete f.target
    delete f.form['felt']
    return
  }
  if (!go(g, f, d, f.seen, { speed: d.walk * 1.4, stop: 1.5 })) {
    // 行けない所の音は、その場で聞き耳を立てて諦める。
    if (f.path || f.form['clear'] || age(g, f) < 5) return
    delete f.seen
    return
  }
  if ((f.form['felt'] = (f.form['felt'] ?? 0) + 1) > 3) {
    delete f.seen
    return
  }
  f.facing += (g.random('feel')() - 0.5) * 1.6
  feel(g, f)
}
function breach(g: Game, f: Foe, d: FoeDef) {
  const p = { layer: f.layer, ...mouth, z: g.space.ground(f.layer, mouth.x, mouth.y) }
  if (dist(f, p) > 1) {
    go(g, f, d, p, { speed: d.walk * 2, stop: 0.8 })
    return
  }
  halt(f)
  if (face(f, d, { x: mouth.x, y: mouth.y - 5 }, 1.6) > 0.3) return
  const n = (f.form['dig'] = (f.form['dig'] ?? 0) + 1)
  if (n > digs) {
    g.set('mineBreach', 1)
    g.sound('collapse', { ...p, y: 490 }, 0, { stuff: 'stone', far: 60 })
    g.news.push({ kind: 'shake', force: 0.9, long: 20 })
    mood(g, f, 'chase')
    return
  }
  if (n === 1) g.say('口を塞ぐ瓦礫を、巨人が外から殴っている')
  start(g, f, d.blows[0]!)
}
// 暗い坑道を通って昇降機の底まで行き、また戻る。端では長く聞き耳を立てる。
function patrol(g: Game, f: Foe, d: FoeDef) {
  const beat = g.site.seats.find((s) => s.id === f.seat)?.rounds
  if (!beat?.length) {
    halt(f)
    return
  }
  const last = beat.length - 1,
    leg = clamp(f.form['leg'] ?? 0, 0, last),
    p = beat[leg]!
  // 昇降機が下りていて端まで行けない時は、手前で折り返す。
  const slow = (f.form['walked'] = (f.form['walked'] ?? 0) + 1) > 30 * rate
  if (
    !slow &&
    !go(
      g,
      f,
      d,
      { layer: f.layer, x: p.x, y: p.y, z: g.space.ground(f.layer, p.x, p.y) },
      { speed: d.walk, stop: 0.9 },
    )
  )
    return
  f.form['walked'] = 0
  if (leg === last) f.form['back'] = 1
  else if (leg === 0) f.form['back'] = 0
  f.form['leg'] = clamp(leg + (f.form['back'] ? -1 : 1), 0, last)
  const end = leg === 0 || leg === last
  if (end || leg === 2 || leg === 4)
    f.act = { name: 'hark', t: 0, beat: [16, end ? 200 : 60, 16], struck: [] }
  g.sound(end ? 'moan' : 'sniff', f, 0, { who: f.kind, far: 34 })
}
const wall = { x: 1081.6, y: 513.4 } as const
function listen(g: Game, f: Foe, d: FoeDef) {
  // 近くの大きな音と、体に触れた者は、歌より先に耳に入る。
  if (f.aware >= 1 && f.seen && f.target === 'hero') {
    delete f.form['lull']
    return
  }
  const p = { layer: f.layer, ...wall, z: g.space.ground(f.layer, wall.x, wall.y) }
  if (!go(g, f, d, p, { speed: d.walk * 1.3, stop: 1.2 })) return
  face(f, d, { x: 1084.2, y: 517.2 })
  if ((g.tick + f.seed) % 190 === 0) g.sound('moan', f, 0, { who: f.kind, far: 26 })
}
function rest(g: Game, f: Foe, d: FoeDef) {
  f.aware = 0
  delete f.seen
  delete f.target
  mood(g, f, 'idle')
  const { home } = f
  if (dist(f, home) > 1.4) {
    go(g, f, d, home, { speed: d.walk * 0.8, stop: 1.2 })
    return
  }
  halt(f)
  if (g.tick >= (f.cool['rest'] ?? 0)) {
    f.cool['rest'] = g.tick + 14 * rate
    f.act = { name: 'hark', t: 0, beat: [20, 240, 20], struck: [] }
  }
}
