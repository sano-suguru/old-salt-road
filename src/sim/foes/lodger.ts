import { clamp, dist, toward } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import { itemOf } from '../data/items.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate, type Foe } from '../state.ts'
import { tryBlow } from './blow.ts'
import { creep, drop, hang } from './ceiling.ts'
import { mood } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 間借り人。天井の裏側を自分の部屋にして、下を通る者の首へ両手を下ろす。
// 腕を下げている間は床から届き、斬られると落ちる。床では弱く、離れると壁を登って戻る。
const grasp = [34, 5, 40] as const
const grip = 0.6
export function lodge(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  const h = g.state.hero,
    { form } = f
  form['lurk'] = 1
  if (f.stagger > 0 || f.hurt > g.tick - 5 || f.burning) {
    if (h.held?.by === f.id) delete h.held
    delete f.act
    for (const k of ['aims', 'low', 'lurk']) delete form[k]
    drop(f)
    return true
  }
  if (f.act) {
    delete form['lurk']
    if (f.act.name === 'hold') choke(g, f)
    else lower(g, f, d)
    return true
  }
  if (h.layer !== f.layer || h.dead !== undefined || Math.abs(h.z - f.z) > 1.2 || v.d > 9)
    return true
  // 下から灯りを当てられると、姿が見える。
  if (h.left && itemOf(h.left.id).light && v.d < 4.5) delete form['lurk']
  const dust = (name: 'crawl' | 'hush', far: number) =>
    g.sound(name, { ...f, z: f.z + f.aloft! }, 0, { who: f.kind, far, stuff: 'ceiling' })
  if (v.d < 0.5 && g.tick > (f.cool['grasp'] ?? 0) && !h.held) {
    f.act = { name: 'grasp', t: 0, beat: [...grasp], struck: [] }
    form['aims'] = 1
    dust('hush', 10)
    g.hint('lodger')
    return true
  }
  // じっとしている間も、時々埃をこぼす。
  const still = h.crouch && h.speed < 0.2
  if ((g.tick + f.seed) % (still ? 80 : 22) === 0) dust('crawl', 9)
  if (!still && v.d > 0.2) creep(g, f, d, clamp(0.7 + h.speed * 0.28, 0.7, 1.5))
  return true
}
function lower(g: Game, f: Foe, d: FoeDef) {
  const a = f.act!,
    h = g.state.hero,
    [wind, hit, rest] = a.beat
  a.t++
  // 終わり際は追わない。横へ離れれば外れる。
  if (a.t < wind * 0.6 && dist(f, h) > 0.15) creep(g, f, d, 0.9)
  f.form['low'] = a.t < wind * 0.7 ? 0 : 1.2 * clamp((wind + hit + rest - a.t) / 8)
  if (a.t === wind) g.sound('swing', { ...f, z: f.z + 1.5 }, 0, { who: f.kind, far: 9 })
  if (a.t >= wind && a.t < wind + hit && !h.held && g.tick >= h.loose)
    if (dist(f, h) < grip && h.act?.name !== 'dodge' && h.dead === undefined) {
      h.held = { by: f.id, t: 0, pull: 100, full: 100 }
      delete h.task
      delete h.act
      delete h.climbing
      f.act = { name: 'hold', t: 0, beat: [8, 9999, 10], struck: [] }
      g.sound('gasp', h, 9, { by: 'hero', who: h.cls })
      g.hint('held')
      return
    }
  if (a.t < wind + hit + rest) return
  retreat(f, g.tick + 40)
}
function retreat(f: Foe, until: number) {
  delete f.act
  delete f.form['aims']
  delete f.form['low']
  f.cool['grasp'] = until
}
function choke(g: Game, f: Foe) {
  const a = f.act!,
    h = g.state.hero
  a.t++
  f.form['low'] = 1.2
  if (h.held?.by !== f.id || h.dead !== undefined) {
    // 振りほどかれた腕は、しばらく垂れたままになる。
    f.act = { name: 'grasp', t: grasp[0] + grasp[1], beat: [...grasp], struck: [] }
    return
  }
  h.x += (f.x - h.x) * 0.1
  h.y += (f.y - h.y) * 0.1
  if (a.t % 26 === 16) {
    harmHero(g, { harm: 8, how: 'grip', by: f.id, from: toward(f, h) })
    g.sound('crack', h, 5, { by: f.id, stuff: 'bone' })
  }
}
// 床へ落ちた後。近い相手は引っ掻き、隙を見て天井へ戻る。
export function lodger(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero,
    { form } = f
  delete form['lurk']
  delete form['low']
  if (form['climb']) {
    halt(f)
    form['climb']++
    const u = clamp((form['climb'] - 10) / 26)
    // 手足が壁へ埋まらないよう、壁から離れながら登る。
    const room = g.site.room({ ...f, z: f.z + 0.2 })
    if (room && !g.space.free(f.layer, f.x, f.y, f.z, 0.85)) {
      const a = toward(f, { x: room.cx, y: room.cy })
      f.vx = Math.cos(a) * 0.9
      f.vy = Math.sin(a) * 0.9
    }
    hang(g, f)
    f.aloft = (f.aloft ?? 0) * u
    if (f.hurt > g.tick - 3) {
      delete form['climb']
      drop(f)
    } else if (u >= 1) {
      delete form['climb']
      form['up'] = 1
      f.cool['grasp'] = g.tick + 50
      mood(g, f, 'idle')
    }
    return
  }
  form['floor'] = (form['floor'] ?? 0) + 1
  // 壁へ這う背に付かれたら、振り向いて引っ掻く。
  if (v.d < 1.3 && h.dead === undefined && h.layer === f.layer && g.tick > (f.cool['claw'] ?? 0)) {
    face(f, d, h)
    halt(f)
    tryBlow(g, f, d, v)
    return
  }
  const roofed = !!g.site.room({ ...f, z: f.z + 0.2 }) || !!f.layer
  if (roofed && form['floor'] > 3 * rate && v.d > 1.3) {
    delete form['floor']
    form['climb'] = 1
    g.sound('crawl', f, 6, { who: f.kind, by: f.id })
    return
  }
  // 戻る天井が無ければ、向かって来る。
  if (!roofed) {
    if (f.seen) go(g, f, d, v.target ?? f.seen, { speed: d.walk, stop: 0.8 })
    return
  }
  // 腹ばいのまま、相手から離れる。
  face(f, d, { x: f.x * 2 - h.x, y: f.y * 2 - h.y })
  const a = toward(h, f)
  f.vx = Math.cos(a) * d.fast
  f.vy = Math.sin(a) * d.fast
}
