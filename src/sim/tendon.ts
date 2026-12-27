import { sag, type Point } from '../core/cord.ts'
import { dist, toward, wrap } from '../core/math.ts'
import type { Pos } from '../world/site.ts'
import type { Game } from './game.ts'
import type { Foe, Hero } from './state.ts'

// 徴兵官オズヴァルトの巻き上げ機と、兵をつなぐ腱。
export const bearer = (g: Game) => g.state.foes.find((f) => f.kind === 'oswald' && !f.hidden)
export const strung = (f: Foe) => f.form['reel'] !== 0
export const led = (g: Game) => g.active.filter((o) => o.form['led'] && o.dead === undefined)
// 腱の外れた兵を、元の遺体へ戻す。
export function drop(g: Game, o: Foe) {
  delete o.form['led']
  delete o.act
  delete o.path
  delete o.rise
  o.dead = g.tick
  o.fell = o.facing
  o.hp = 0
  o.mind = 'idle'
  if (g.state.hero.held?.by === o.id) delete g.state.hero.held
  g.sound('fall', o, 0, { by: '', stuff: 'flesh', who: o.kind, far: 26 })
}
// 腱の両端。兵の首の後ろと、巻き上げ機から前へ張り出した肋骨の先。
export const nape = (o: Pos & { facing: number }, rise = 1): Point => ({
  x: o.x - Math.cos(o.facing) * 0.14,
  y: o.y - Math.sin(o.facing) * 0.14,
  z: o.z + 0.3 + 1.06 * rise,
})
const boom = (f: Foe): Point => ({
  x: f.x + Math.cos(f.facing) * 2.2 + Math.sin(f.facing) * 0.9,
  y: f.y + Math.sin(f.facing) * 2.2 - Math.cos(f.facing) * 0.9,
  z: f.z + 3.9,
})
export const tied = (g: Game, f: Foe) =>
  strung(f) && f.dead === undefined ? led(g).filter((o) => o.layer === f.layer) : []
// 主人公の刃が、たるんで下がった腱に届いたかを調べる。兵の体のすぐそばは、体への攻撃として扱う。
export function sever(g: Game, h: Hero, reach: number, aim: number, lo: number, hi: number) {
  const f = bearer(g)
  if (!f || f.layer !== h.layer) return
  const from = boom(f)
  for (const o of tied(g, f)) {
    const to = nape(o, o.rise),
      long = Math.hypot(to.x - from.x, to.y - from.y),
      n = Math.ceil(long / 0.25)
    for (let i = 1; i < n; i++) {
      const p = sag(from, to, i / n)
      if (long * (1 - i / n) < 0.7) break
      const up = p.z - h.z
      if (up < 0.2 || up > 2.2 || dist(h, p) > reach) continue
      const off = wrap(toward(h, p) - aim)
      if (off < lo || off > hi) continue
      g.sound('tendon', { layer: h.layer, ...p }, 9, { by: 'hero' })
      drop(g, o)
      if (g.once('tendonCut')) g.say('腱が切れると、つながっていた兵が崩れ落ちた')
      break
    }
  }
}
