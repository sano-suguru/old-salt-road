import { dist } from '../../core/math.ts'
import { valves } from '../../world/regions/heart/index.ts'
import { ripple } from '../bosses/sexton.ts'
import { runner } from '../events.ts'
import type { Game } from '../game.ts'
import { harmHero } from '../hurt.ts'
import { rate } from '../state.ts'
import { lull } from '../story.ts'

const under = (g: Game) =>
  g.state.hero.layer > 0 && g.site.cave(g.state.hero.layer)?.plan.region === 'heart'
// 弁が開いている長さ（秒）。
const gapOpen = 3.6
export const shut = (g: Game, late: number) => {
  if (g.flag('sextonDown') || g.state.ending) return false
  const t = (g.tick - g.state.beat.last) / rate
  return t < late || t > late + gapOpen
}
runner((g) => {
  if (!under(g)) return
  const { hero: h } = g.state
  const boss = g.state.foes.find((f) => f.kind === 'sexton')
  if (boss) ripple(g, boss)
  // 静まった時に振りかけていた一撃は、届かない。
  if (g.flag('calmed') && boss?.act && boss.act.name !== 'kneel') delete boss.act
  if (boss?.dead !== undefined && !g.flag('sextonDown')) {
    g.set('sextonDown')
    g.say('骨が崩れ、心臓までの道が開いた')
  }
  if (g.flag('sextonDown') && !g.flag('hushed')) {
    g.set('hushed')
    lull(g)
  }
  // 神の血に浸かっている間は、体が変わっていく。
  if (h.dead === undefined && g.space.depth(h) > 0.2) h.vein = Math.min(100, h.vein + 1.8 / rate)
  for (const v of valves) {
    const want = shut(g, v.late)
    if (!!g.flag(v.id) === want) continue
    g.set(v.id, want ? 1 : 0)
    const p = { layer: h.layer, x: v.x, y: v.y, z: g.space.ground(h.layer, v.x, v.y) }
    if (dist(p, h) < 20) g.sound('slither', p, 0, { far: 20, vary: want ? 0.7 : 0.2 })
    if (!want) continue
    // 閉じる時に間にいると、近い方へ押し出される。
    const c = Math.cos(v.turn),
      s = Math.sin(v.turn),
      a = (h.x - v.x) * c + (h.y - v.y) * s,
      b = (h.y - v.y) * c - (h.x - v.x) * s
    if (Math.abs(a) > 0.95 || Math.abs(b) > 1.9) continue
    const side = a < 0 ? -1 : 1
    h.x = v.x + c * side * 1.5
    h.y = v.y + s * side * 1.5
    h.z = g.space.ground(h.layer, h.x, h.y)
    harmHero(g, { harm: 16, how: 'crush', by: 'valve' })
  }
})
