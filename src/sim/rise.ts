import { dist, least } from '../core/math.ts'
import type { Pos } from '../world/site.ts'
import { wakeOf } from '../world/regions/wakes.ts'
import { depart } from './bosses/wolfram.ts'
import { goHome } from './foes/spawn.ts'
import type { Game } from './game.ts'
import { regionAt } from './map.ts'
import { regain } from './sack.ts'
import { newHero, type Hero } from './state.ts'

// 倒れた主人公が、倒れた土地の口で、次の朝か夕方に目を覚ます。
const dawn = 6,
  dusk = 17
export const nextDawn = (time: number) =>
  (Math.floor(time / 24) + (time % 24 < dawn ? 0 : 1)) * 24 + dawn
// 倒れるたびに進む体の変化と、倒れるだけで届く限り。最後の段階（85）には届かせない。
export const toll = { vein: 12, most: 70 } as const
// 飢えや渇きで倒れた後も、食べ物を探しに行けるだけは残す。
const spare = 55
// 息を吹き返して立ち上がるまで（tick）。
export const waking = [72, 1, 30] as const
export function rise(g: Game) {
  const { state } = g,
    old = state.hero
  if (old.dead === undefined) return
  state.flags['roseAt'] = g.tick
  const at = wakeOf(g.site, regionAt(g), old)
  at.z = g.space.stand(at.layer, at.x, at.y, at.z)
  regain(g, old)
  const hour = state.time % 24
  state.time =
    hour >= dawn && hour < dusk ? Math.floor(state.time / 24) * 24 + dusk : nextDawn(state.time)
  const { right: _r, left: _l, back: _b, ...fresh } = newHero(old.cls, at, state.time)
  state.hero = {
    ...fresh,
    bag: [],
    wear: old.wear,
    quick: old.quick,
    food: Math.max(spare, old.food),
    drink: Math.max(spare, old.drink),
    vein: Math.max(old.vein, Math.min(old.vein + toll.vein, toll.most)),
    scar: old.scar,
    act: { name: 'rise', t: 0, beat: [...waking], struck: [] },
    ...(old.right && { right: old.right }),
    ...(old.left && { left: { ...old.left, ...(old.left.loaded && { loaded: false }) } }),
    ...(old.back && { back: old.back }),
  }
  state.region = regionAt(g)
  state.shots = []
  state.followers = []
  sated(g, old)
  disperse(g, at)
  depart(g, at)
  g.active = []
  g.later = undefined
  state.beat.next = Math.max(state.beat.next, state.time)
}
// 目を覚ます所の近くにいた者を離し、起きてすぐ襲われないようにする。
function disperse(g: Game, at: Pos) {
  const r = g.random('disperse')
  for (const f of g.state.foes) {
    if (f.dead !== undefined || f.layer !== at.layer || dist(f, at) > 40) continue
    f.mind = 'idle'
    f.aware = 0
    for (const k of ['seen', 'target', 'goal', 'path', 'act'] as const) delete f[k]
    if (dist(f.home, at) < clear)
      for (let i = 0; i < 40; i++) {
        const a = r() * 2 * Math.PI,
          x = at.x + Math.cos(a) * (clear + 4 + r() * 14),
          y = at.y + Math.sin(a) * (clear + 4 + r() * 14),
          z = g.space.ground(at.layer, x, y)
        if (g.space.water(at.layer, x, y) > z || !g.space.free(at.layer, x, y, z, 0.4)) continue
        f.home = { layer: at.layer, x, y, z, turn: a }
        break
      }
    goHome(f)
  }
}
const clear = 14
// 主人公を倒したバジリスクは、腹が満ちて巣で眠る。戻ってきても、音を立てなければ通れる。
function sated(g: Game, old: Hero) {
  const f = least(
    g.state.foes.filter(
      (o) =>
        o.kind === 'basilisk' && o.dead === undefined && o.layer === old.layer && dist(o, old) < 9,
    ),
    (o) => dist(o, old),
  )
  if (!f) return
  for (const k of ['seen', 'target', 'goal', 'path', 'act'] as const) delete f[k]
  goHome(f)
  Object.assign(f, { mind: 'rest', aware: 0, stagger: 0 })
  f.form['doze'] = 1
}
