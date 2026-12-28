import { dist, least } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game, Lamp } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { during, start, tryBlow } from './blow.ts'
import { age, mood } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 大虱。目も耳も利かず、熱だけを探す。人の体温は近くでしか分からないが、火は遠くからでも分かる。
// 置いた火には腹から乗って消し、焼けて仰け反る。濡れた体は、すぐそばまで気づかれない。
const warm = 7.5,
  glow = 15
const hot = (l: Lamp) => l.kind === 'fire' || l.kind === 'torch' || l.kind === 'blaze'
export function louse(g: Game, f: Foe, d: FoeDef, v: View) {
  const h = g.state.hero,
    { form } = f
  tread(g, f)
  const level = (p: { layer: number; z: number }) =>
    p.layer === f.layer && Math.abs(p.z - f.z) < 2.5
  const held = g.lamps.some((l) => l.by === 'hero' && hot(l)),
    range = held ? glow : h.wet > 0.5 ? 3.2 : warm,
    felt = h.dead === undefined && !h.hidden && level(h) && v.d < range
  const fire =
    g.tick > (form['sore'] ?? 0)
      ? least(
          g.lamps.filter(
            (l) => hot(l) && l.by !== 'hero' && l.by !== f.id && level(l) && dist(l, f) < glow,
          ),
          (l) => dist(l, f),
        )
      : undefined
  // 目の前の獲物より、近くの火を先に狙う。
  if (fire && (!felt || v.d > 3 || dist(fire, f) < v.d)) {
    bask(g, f, d, fire)
    return
  }
  delete form['lost']
  if (felt) {
    f.aware = 1
    f.target = 'hero'
    f.seen = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
    if (f.mind !== 'notice' && f.mind !== 'chase') {
      mood(g, f, 'notice')
      g.sound('growl', f, 16, { who: f.kind, by: f.id })
    }
  }
  if (f.mind === 'notice') {
    halt(f)
    if (f.seen) face(f, d, f.seen)
    if (age(g, f) > 1.2) mood(g, f, 'chase')
    return
  }
  if (f.mind === 'chase' && f.seen && g.tick - f.seen.t < 5 * rate) {
    if (felt) {
      const target = { layer: h.layer, x: h.x, y: h.y, z: h.z, id: 'hero', r: 0.3, tall: 1.7 }
      if (tryBlow(g, f, d, { ...v, sees: true, target })) return
    }
    go(g, f, d, f.seen, { speed: d.fast, stop: 2.3 })
    return
  }
  graze(g, f, d)
}
// 遺体の山を順に回り、針を刺して吸う。
function graze(g: Game, f: Foe, d: FoeDef) {
  const { form } = f,
    to = { ...f.home, ...f.rounds?.[0] }
  f.aware = 0
  if (dist(f, to) > 3.6) {
    mood(g, f, 'wander')
    form['meal'] = 0
    if (
      !go(g, f, d, { ...to, z: g.space.ground(f.layer, to.x, to.y) }, { speed: d.walk, stop: 3.3 })
    )
      return
  }
  mood(g, f, 'eat')
  halt(f)
  face(f, d, to, 0.5)
  form['meal'] = (form['meal'] ?? 0) + 1
  if (form['meal'] % 45 === 0) g.sound('chew', f, 10, { who: f.kind, by: f.id })
  if (form['meal'] < 16 * rate || !f.rounds) return
  form['meal'] = 0
  f.rounds.push(f.rounds.shift()!)
}
function bask(g: Game, f: Foe, d: FoeDef, l: Lamp) {
  const { form } = f
  if (f.mind !== 'wander') {
    mood(g, f, 'wander')
    g.sound('sniff', f, 14, { who: f.kind, by: f.id })
  }
  f.aware = Math.min(f.aware, 0.5)
  form['lost'] = (form['lost'] ?? 0) + 1
  if (go(g, f, d, { ...l, z: g.space.stand(l.layer, l.x, l.y, l.z) }, { speed: d.fast, stop: 1.9 }))
    start(
      g,
      f,
      d.blows.find((b) => b.name === 'press')!,
    )
  // 溝や段差で近づけない火は、しばらく忘れる。
  else if (form['lost'] > 14 * rate) {
    delete form['lost']
    form['sore'] = g.tick + 20 * rate
  }
}
function tread(g: Game, f: Foe) {
  const { form } = f,
    v = (form['stride'] = (form['stride'] ?? 0) + Math.hypot(f.vx, f.vy) / rate)
  if (v < 0.8) return
  form['stride'] = 0
  g.sound('step', f, 16, { who: f.kind, by: f.id, stuff: g.space.footing(f).stuff })
  if (dist(f, g.state.hero) < 9) g.news.push({ kind: 'shake', force: 0.12, long: 5 })
}
// 腹の下の火を押し消す。腹が地面に着いてから焼けて裂け、しばらく仰け反る。
during['press'] = (g, f) => {
  if (f.act!.t !== f.act!.beat[0] + 3) return
  const { state } = g,
    under = (p: { layer: number; x: number; y: number }) => p.layer === f.layer && dist(p, f) < 2.6
  const fires = g.lamps.filter((l) => hot(l) && l.by !== 'hero' && l.by !== f.id && under(l))
  if (!fires.length) return
  for (const l of fires) if (l.item !== undefined) state.fires[l.item] = 0
  for (const o of state.drops) if (o.lit && under(o)) o.lit = false
  for (const b of state.built) if (b.kind === 'fire' && under(b)) state.fires[`b${b.id}`] = 0
  state.blazes = state.blazes.filter((b) => !under(b))
  f.form['sore'] = g.tick + 12 * rate
  f.hp = Math.max(1, f.hp - 45)
  f.hurt = g.tick
  f.stagger = 110
  f.poise = 0
  delete f.act
  g.sound('sizzle', f, 20, { who: f.kind, by: f.id })
  g.sound('shriek', f, 30, { who: f.kind, by: f.id })
  g.hint('louse')
}
// 刺した相手の血で、腹が膨れて傷がふさがる。
during['prick'] = (g, f, d) => {
  const a = f.act!
  if (!a.struck.includes('hero') || a.struck.includes('#sip')) return
  a.struck.push('#sip')
  f.form['fed'] = Math.min(1, (f.form['fed'] ?? 0) + 0.34)
  f.hp = Math.min(d.hp, f.hp + 25)
  g.sound('chew', f, 8, { who: f.kind, by: f.id })
}
