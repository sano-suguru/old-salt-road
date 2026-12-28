import { clamp, dist, toward, wrap } from '../../core/math.ts'
import { mark } from '../body.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'
import { during, tryBlow } from './blow.ts'
import { mood, rouse, search } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 汲み手。持ち場の血溜まりで桶を満たし、決まった所へ注ぎに行く。桶の血は、噴き出す攻撃で減る。
// 空になると戦いを離れて汲みに戻る。桶は後ろから割れ、割れた後も汲もうとする。
const jet = 0.34
export function bailer(g: Game, f: Foe, d: FoeDef, v: View) {
  const { form } = f
  form['fill'] ??= 0.6
  tread(g, f)
  if (rouse(g, f, v, { pause: 1, lose: 10 })) {
    const near = dist(f, v.target ?? f.seen ?? f) < 2.6
    if (form['crack'] ? g.tick > (form['urge'] ??= g.tick + 9 * rate) : form['fill'] < jet)
      form['thirst'] = 1
    if (form['thirst'] && !near && g.tick - f.hurt > rate) {
      g.hint('bailer')
      if (!draw(g, f, d, d.fast)) return
      delete form['thirst']
      form['urge'] = g.tick + 14 * rate
    }
    form['bail'] = 0
    const list = form['fill'] < jet ? ['stab', 'swing'] : ['stab', 'swing', 'spray']
    if (tryBlow(g, f, d, v, list)) return
    const t = v.target ?? f.seen
    if (t) go(g, f, d, t, { speed: d.fast, stop: 1.5 })
    return
  }
  if (f.mind === 'notice' || f.mind === 'wary') {
    form['bail'] = 0
    if (f.mind === 'wary') search(g, f, d, d.walk)
    return
  }
  // 満ちた桶を運び、注いで戻る。注ぐ所が無ければ、汲み続ける。
  const [to] = f.rounds ?? []
  if (form['full'] && to) {
    if (!reach(g, f, d, { ...f.home, ...to }, d.walk)) return
    pump(g, f, -0.09)
    if (form['fill'] < 0.05) delete form['full']
  } else if (draw(g, f, d, d.walk) && !form['crack']) form['full'] = 1
}
// 持ち場まで歩いて汲む。満ちるか、割れた桶で諦めた時に true。
function draw(g: Game, f: Foe, d: FoeDef, speed: number) {
  const { form } = f
  if (!reach(g, f, d, f.home, speed)) return false
  pump(g, f, form['crack'] ? 0 : 0.16)
  if (!form['crack']) return form['fill']! >= 1
  form['vain'] = (form['vain'] ?? 0) + 1
  if (form['vain'] < 4 * rate) return false
  form['vain'] = 0
  return true
}
function reach(g: Game, f: Foe, d: FoeDef, p: Foe['home'], speed: number) {
  if (dist(f, p) > 0.7) {
    f.form['bail'] = 0
    if (f.mind !== 'chase') mood(g, f, 'work')
    go(g, f, d, p, { speed, stop: 0.5 })
    return false
  }
  halt(f)
  if (p === f.home) face(f, d, { x: f.x + Math.cos(p.turn), y: f.y + Math.sin(p.turn) }, 0.6)
  return true
}
// 左腕で胸の袋を押す。by は1秒で増える量。
function pump(g: Game, f: Foe, by: number) {
  const { form } = f
  form['bail'] = 1
  form['fill'] = clamp(form['fill']! + by / rate)
  if (g.tick % 35 === f.seed % 35) g.sound('pour', f, 7, { who: f.kind, by: f.id })
}
function tread(g: Game, f: Foe) {
  const { form } = f,
    v = (form['stride'] = (form['stride'] ?? 0) + Math.hypot(f.vx, f.vy) / rate)
  if (v < 0.85) return
  form['stride'] = 0
  g.sound('step', f, 11, { who: f.kind, by: f.id, stuff: g.space.footing(f).stuff })
}
// 汲み口から血を噴く。傷は浅いが、松明が消え、しばらく匂いを追われる。盾で受ければ浴びない。
during['spray'] = (g, f, d) => {
  const a = f.act!,
    h = g.state.hero,
    b = d.blows.find((o) => o.name === 'spray')!,
    k = (a.t - a.beat[0] + 1) / a.beat[1]
  f.form['fill'] = Math.max(0, (f.form['fill'] ?? 0) - jet / a.beat[1])
  if (a.t === a.beat[0]) g.sound('burst', f, 22, { who: f.kind, by: f.id })
  const far = b.reach * Math.min(1, k * 3)
  if (a.t % 4 === 0) {
    const s = far * (0.6 + 0.4 * k),
      x = f.x + Math.cos(a.aim!) * s,
      y = f.y + Math.sin(a.aim!) * s
    if (g.space.ray(f.layer, { ...f, z: f.z + 1 }, { x, y, z: f.z + 0.8 }, 'fly') > 0.97)
      mark(g, 'blood', { layer: f.layer, x, y, z: g.space.stand(f.layer, x, y, f.z, 1) }, 0.3)
  }
  if (a.struck.includes('hero') || h.dead !== undefined || h.layer !== f.layer) return
  const s = dist(f, h)
  if (s > far || Math.abs(h.z - f.z) > 1.8) return
  if (Math.abs(wrap(toward(f, h) - a.aim!)) > b.arc / 2 + Math.atan2(0.3, s)) return
  if (g.space.ray(f.layer, { ...f, z: f.z + 1.1 }, { ...h, z: h.z + 0.9 }, 'fly') < 0.97) return
  a.struck.push('hero')
  const hit = harmHero(g, {
    harm: 9,
    how: b.how,
    from: toward(f, h),
    by: f.id,
    heavy: true,
    push: 4.5,
  })
  if (hit !== 'hit') return
  h.soaked = Math.max(h.soaked, g.state.time + 1.2)
  h.gore = clamp(h.gore + 0.35)
  const l = h.left
  if (l?.id === 'torch' && l.loaded !== false) {
    l.loaded = false
    g.sound('douse', h, 3, { by: 'hero' })
    g.say('噴き出した血で、松明が消えた')
  } else g.say('血を浴びた。匂いが取れない')
}
