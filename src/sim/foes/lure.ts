import { dist, least } from '../../core/math.ts'
import type { FoeDef } from '../data/foes.ts'
import type { Game } from '../game.ts'
import { rate, type Drop, type Foe } from '../state.ts'
import { mood } from './dead.ts'
import { face, go, halt } from './move.ts'
import type { View } from './sense.ts'

// 餌。鼻の利く者は、匂い袋と地面に置いた肉へ集まり、食べ終わるまで離れない。
const strong: Readonly<Record<string, number>> = {
  lure: 1.6,
  meatRaw: 0.8,
  meatCooked: 0.8,
  fish: 0.7,
}
// 食べ尽くすまでの、一人あたりの長さ。
const meal = 14 * rate
const dining = (g: Game, f: Foe, d: FoeDef): Drop | undefined =>
  least(
    g.state.drops.filter(
      (o) =>
        strong[o.stack.id] !== undefined &&
        o.layer === f.layer &&
        Math.abs(o.z - f.z) < 2 &&
        dist(o, f) < d.smell! * strong[o.stack.id]! + 5,
    ),
    (o) => dist(o, f),
  )
export function lured(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  if (!d.smell || d.size === 'boss' || f.form['hide'] || f.form['up'] || !g.state.drops.length)
    return false
  // 目の前の獲物は、餌より先に襲う。
  if (v.sees && v.d < (f.mind === 'eat' ? 2.2 : 5)) {
    if (f.mind === 'eat') {
      f.aware = 1
      mood(g, f, 'notice')
    }
    return false
  }
  const o = dining(g, f, d)
  if (!o) {
    if (f.mind === 'eat') mood(g, f, 'wary')
    return false
  }
  if (!go(g, f, d, o, { speed: f.mind === 'chase' ? d.fast : d.walk * 1.3, stop: d.r + 0.35 }))
    return true
  mood(g, f, 'eat')
  halt(f)
  face(f, d, o)
  delete f.goal
  f.aware = Math.min(f.aware, 0.5)
  if ((g.tick + f.seed) % 34 === 0) g.sound('chew', f, 5, { who: f.kind, by: f.id })
  o.stack.wear = (o.stack.wear ?? 1) - 1 / meal
  if (o.stack.wear > 0) return true
  if (o.stack.n > 1) {
    o.stack.n--
    o.stack.wear = 1
  } else g.state.drops.splice(g.state.drops.indexOf(o), 1)
  return true
}
