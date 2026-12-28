import { dist, toward, wrap } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { fell } from '../strike.ts'
import { fed, unplug } from '../tendon.ts'
import { deeds, tryBlow } from './blow.ts'
import { mood, rouse, search } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 点灯夫。背の管で灯りにつながれ、届く所だけを守る。つながっている間は傷がふさがる。
// 管を斬るか、灯りの袋を切り取ると、目が見えなくなり、血が抜けて倒れる。
export const leash = 7.5
export function lamplighter(g: Game, f: Foe, d: FoeDef, v: View) {
  const { form } = f
  tread(g, f)
  const lamp = fed(f)
  if (!lamp) {
    grope(g, f, d, v)
    return
  }
  if (f.lamp && g.space.on(f.lamp)) {
    unplug(g, f)
    return
  }
  if (g.tick - f.hurt > 2 * rate && f.hp < d.hp) {
    f.hp = Math.min(d.hp, f.hp + 5 / rate)
    g.hint('lamplighter')
  }
  if (rouse(g, f, v, { pause: 0.9, lose: 8 })) {
    const t = v.target ?? f.seen
    if (!t) return
    if (tryBlow(g, f, d, v, ['sweep', 'strike', 'glare'])) return
    // 管の届く端より先へは行かず、張り切った所で手を伸ばす。
    const far = dist(lamp, t),
      k = Math.min(1, leash / Math.max(0.1, far)),
      x = lamp.x + (t.x - lamp.x) * k,
      y = lamp.y + (t.y - lamp.y) * k
    const to = k < 1 ? { layer: f.layer, x, y, z: g.space.stand(f.layer, x, y, f.z, 1) } : t
    const held = go(g, f, d, to, { speed: d.fast, stop: k < 1 ? 0.4 : 1.7 })
    if (k === 1 || !held) {
      form['taut'] = 0
      return
    }
    face(f, d, t)
    form['taut'] = (form['taut'] ?? 0) + 1
    if (form['taut'] % 70 === 1) g.sound('creak', f, 6, { who: f.kind, by: f.id })
    if (form['taut'] > 7 * rate) {
      form['taut'] = 0
      f.aware = 0.3
      delete f.seen
      delete f.target
      mood(g, f, 'idle')
    }
    return
  }
  if (f.mind === 'notice') return
  if (f.mind === 'wary' && (!f.seen || dist(lamp, f.seen) < leash)) {
    search(g, f, d, d.walk)
    return
  }
  if (f.mind !== 'idle') mood(g, f, 'idle')
  tend(g, f, d, lamp)
}
// 灯りの周りを回り、所々で立ち止まって棒の袋を掲げる。
function tend(g: Game, f: Foe, d: FoeDef, lamp: { x: number; y: number }) {
  const { form } = f
  if (g.tick < (form['rest'] ?? 0)) {
    halt(f)
    return
  }
  const a = (form['way'] ??= toward(lamp, f)),
    x = lamp.x + Math.cos(a) * 3.4,
    y = lamp.y + Math.sin(a) * 3.4
  form['tried'] = (form['tried'] ?? 0) + 1
  const there = go(
    g,
    f,
    d,
    { layer: f.layer, x, y, z: g.space.stand(f.layer, x, y, f.z, 1) },
    { speed: d.walk, stop: 0.5 },
  )
  if (!there && form['tried'] < 7 * rate) return
  form['tried'] = 0
  form['way'] = a + 0.7 + g.random('lamp')() * 0.9
  form['rest'] = g.tick + Math.round((1.5 + g.random('lamp')() * 4) * rate)
}
function tread(g: Game, f: Foe) {
  const v = (f.form['stride'] = (f.form['stride'] ?? 0) + Math.hypot(f.vx, f.vy) / rate)
  if (v < 1) return
  f.form['stride'] = 0
  g.sound('step', f, 8, { who: f.kind, by: f.id, stuff: g.space.footing(f).stuff })
}
// 音と、すぐそばの気配だけを頼りに歩く。血が抜けきると倒れる。
function grope(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero,
    { form } = f
  // 殴っている間はここへ来ないので、その分もまとめて減らす。
  f.hp -= (5 * (g.tick - (form['bled'] ?? g.tick - 1))) / rate
  form['bled'] = g.tick
  if (f.hp <= 0) {
    fell(g, f, f.facing, 'blood')
    return
  }
  if (g.tick % 50 === f.seed % 50) g.sound('moan', f, 10, { who: f.kind, by: f.id })
  const near =
    h.dead === undefined && h.layer === f.layer && (v.d < 2 || (v.d < 11 && h.speed > 2.2))
  if (near) f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
  if (near && v.d < 2.6) {
    const target = { layer: h.layer, x: h.x, y: h.y, z: h.z, id: 'hero', r: 0.3, tall: 1.7 }
    if (tryBlow(g, f, d, { ...v, sees: true, target }, ['flail'])) return
    face(f, d, h, 0.7)
  }
  if (f.seen) go(g, f, d, f.seen, { speed: d.walk * 0.9, stop: 0.9 })
  else halt(f)
  form['taut'] = 0
}
// 掲げた袋の光を浴びると、周りの死者に居場所が知れ、目がくらむ。物陰か、背中側へ入れば届かない。
deeds['glare'] = (g, f) => {
  if (f.kind !== 'lamplighter') return
  const h = g.state.hero
  g.sound('call', f, 34, { who: f.kind, by: f.id })
  const lit =
    h.dead === undefined &&
    h.layer === f.layer &&
    dist(f, h) < 9.5 &&
    Math.abs(wrap(toward(f, h) - (f.act?.aim ?? f.facing))) < 0.6 &&
    g.space.ray(
      f.layer,
      { ...f, z: f.z + 2.6 },
      { ...h, z: h.z + (h.crouch ? 0.7 : 1.3) },
      'sight',
    ) > 0.97
  if (!lit) return
  h.stagger = Math.max(h.stagger, 14)
  h.breath = Math.max(0, h.breath - 20)
  if (g.once('glared')) g.say('光を浴びせられた。周りの死者に居場所が知れた')
  for (const o of g.active)
    if (o !== f && o.dead === undefined && o.layer === h.layer && dist(o, h) < 24) {
      o.aware = Math.min(1, o.aware + 0.7)
      o.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
      o.target = 'hero'
    }
}
