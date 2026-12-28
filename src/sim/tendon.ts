import { sag, type Point } from '../core/cord.ts'
import { dist, toward, wrap } from '../core/math.ts'
import { foeOf } from './data/foes.ts'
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
// 主人公の刃が、たるんで下がった線に届いたか。b の体のすぐそばは、体への攻撃として扱う。
function crossed(h: Hero, a: Point, b: Point, reach: number, aim: number, lo: number, hi: number) {
  const long = Math.hypot(b.x - a.x, b.y - a.y),
    n = Math.ceil(long / 0.25)
  for (let i = 1; i < n; i++) {
    const p = sag(a, b, i / n)
    if (long * (1 - i / n) < 0.7) return undefined
    const up = p.z - h.z
    if (up < 0.2 || up > 2.2 || dist(h, p) > reach) continue
    const off = wrap(toward(h, p) - aim)
    if (off >= lo && off <= hi) return p
  }
  return undefined
}
export function sever(g: Game, h: Hero, reach: number, aim: number, lo: number, hi: number) {
  const f = bearer(g)
  if (f && f.layer === h.layer)
    for (const o of tied(g, f)) {
      const p = crossed(h, boom(f), nape(o, o.rise), reach, aim, lo, hi)
      if (!p) continue
      g.sound('tendon', { layer: h.layer, ...p }, 9, { by: 'hero' })
      drop(g, o)
      if (g.once('tendonCut')) g.say('腱が切れると、つながっていた兵が崩れ落ちた')
    }
  for (const o of g.active) {
    const lamp = o.kind === 'lamplighter' && o.layer === h.layer && fed(o)
    const p = lamp && crossed(h, lamp, hump(o), reach, aim, lo, hi)
    if (!p) continue
    g.sound('tendon', { layer: h.layer, ...p }, 9, { by: 'hero' })
    unplug(g, o)
    if (g.once('hoseCut')) g.say('管が切れると、点灯夫の体から血が抜けていく')
  }
}
// 点灯夫へ血を送る灯りの頭。つながっていなければ undefined。
export const fed = (f: Foe): Point | undefined =>
  f.dead === undefined && !f.form['cut'] && f.form['ax'] !== undefined
    ? { x: f.form['ax'], y: f.form['ay']!, z: f.form['az']! }
    : undefined
const hump = (f: Foe): Point => ({
  x: f.x - Math.cos(f.facing) * 0.5,
  y: f.y - Math.sin(f.facing) * 0.5,
  z: f.z + 1.75,
})
export function unplug(g: Game, f: Foe) {
  f.form['cut'] = 1
  f.stagger = 70
  f.hp = Math.min(f.hp, foeOf(f.kind).hp * 0.7)
  delete f.act
  delete f.path
  g.sound('moan', f, 14, { who: f.kind, by: f.id })
}
