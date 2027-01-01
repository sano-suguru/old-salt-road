import { clamp, dist } from '../core/math.ts'
import { refuse } from './body.ts'
import { bosses, foeOf, isDead } from './data/foes.ts'
import type { Game } from './game.ts'
import { act } from './hero.ts'
import { oneOf } from '../core/keys.ts'
import { rate, type Foe, type Hero } from './state.ts'

// 地面に手を当てて鼓動を打ち、近くの死者を止める。逃げるか、最初の一撃を選ぶための隙を作る。
export const quell = { far: 7, long: 4 * rate, vein: 6 } as const
export const dusk = { start: 9, end: 130 } as const
// 起き上がる途中やよろめいている間は、期限が残っていてもまだ止まっていない。
export function quellLeft(g: Game, f: Foe, tick = g.tick) {
  const end = f.form['quelled']
  if (!end || !f.form['heed'] || f.burning || f.dead !== undefined) return 0
  // 夕方の最初の鼓動と重なったら、実際に動き出せる方へ合図を合わせる。
  const { first } = g.state.beat
  return Math.max(0, (end >= first + dusk.start ? Math.max(end, first + dusk.end) : end) - tick)
}
export function kneel(g: Game) {
  const h = g.state.hero,
    why =
      g.state.ending === 'stop'
        ? '手を当てても、何も返ってこない'
        : (h.boat || h.climbing || g.space.depth(h) > 0.6) && '地面に手が届かない'
  if (why) {
    refuse(g, why)
    return
  }
  delete h.task
  delete h.cart
  act(h, 'quell')
}
const stops = (h: Hero, f: Foe) =>
  f.dead === undefined &&
  !f.hidden &&
  f.layer === h.layer &&
  isDead(f.kind) &&
  foeOf(f.kind).size !== 'boss' &&
  !oneOf(bosses, f.kind) &&
  dist(f, h) < quell.far &&
  Math.abs(f.z - h.z) < 3
// 打った時。体を通すので、神の血を飲んだように体が変わる。
export function throb(g: Game) {
  const h = g.state.hero
  h.vein = clamp(h.vein + quell.vein, 0, 100)
  g.state.quell = { layer: h.layer, x: h.x, y: h.y, z: h.z, t: g.tick }
  g.sound('heartbeat', h, 0, { vary: 1, stuff: 'first' })
  g.news.push({ kind: 'shake', force: 0.3, long: 12 })
  for (const f of g.active) if (stops(h, f)) f.form['quelled'] = g.tick + quell.long
}
