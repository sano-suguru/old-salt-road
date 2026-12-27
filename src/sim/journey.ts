import { dist } from '../core/math.ts'
import { oneOf } from '../core/keys.ts'
import type { Post } from '../world/site.ts'
import { journeys, travellers, type Traveller } from './data/people.ts'
import type { Game } from './game.ts'
import { lose } from './night.ts'
import { dayOf, type Folk, type FolkId } from './state.ts'
import { holds } from './story.ts'

// 旅をする人。主人公が見ていない間に次の野営地へ移り、前の所には跡だけを残す。
export const isTraveller = (id: FolkId): id is Traveller => oneOf(travellers, id)
const unseen = 48
const campsOf = (g: Game, who: Traveller, leg: number) =>
  g.site.posts.filter(
    (p) =>
      p.use === 'camp' &&
      p.data?.['who'] === who &&
      p.data['leg'] === leg &&
      (!p.when || g.space.on(p.when)),
  )
export function pitch(g: Game, who: Traveller, leg: number) {
  const h = g.state.hero
  // 次に通りそうな、主人公にいちばん近い所を選ぶ。目の前には現れない。
  const list = campsOf(g, who, leg).toSorted((a, b) => near(a, h) - near(b, h))
  const to = list[0]
  if (to) settle(g, who, to)
  return !!to
}
export function settle(g: Game, who: Traveller, to: Post) {
  const f = g.state.folk[who]
  if (f.spot) g.set(`lit/${f.spot}`, 0)
  Object.assign(f, {
    layer: to.layer,
    x: to.x,
    y: to.y,
    z: to.z,
    facing: to.turn ?? 0,
    vx: 0,
    vy: 0,
    place: 'road',
    leg: Number(to.data?.['leg']),
    spot: to.id,
  })
  for (const k of ['path', 'goal', 'act', 'routine'] as const) delete f[k]
  g.set(`camp/${to.id}`, 1)
  g.set(`lit/${to.id}`, 1)
}
const near = (p: Post, h: Game['state']['hero']) => {
  const d = Math.hypot(p.x - h.x, p.y - h.y)
  return d < unseen ? 1e6 + d : d
}
export function travel(g: Game) {
  const { state } = g,
    { hero } = state
  if (state.tick % 45 || state.after) return
  for (const id of travellers) {
    const f = state.folk[id]
    if (!f.alive || f.place !== 'road') continue
    const away = f.layer !== hero.layer || dist(f, hero) > unseen,
      own = journeys[id][f.leg]
    if (away && own?.lost && holds(g, id, own.lost)) {
      g.set(`lit/${f.spot}`, 0)
      lose(g, id)
      continue
    }
    const next = journeys[id][f.leg + 1]
    if (next && (away || next.now) && (holds(g, id, next.if) || (next.or && holds(g, id, next.or))))
      pitch(g, id, f.leg + 1)
  }
  fates(g)
}
// 動けない二人は、放っておくと、主人公のいない間に命を落とす。
function fates(g: Game) {
  const { folk, hero } = g.state,
    { jost, berta } = folk
  const away = (f: Folk) => f.alive && (f.layer !== hero.layer || dist(f, hero) > unseen)
  if (g.flag('stake/mine')) {
    if (!g.flag('jostSince')) g.set('jostSince', dayOf(g.state) + 1)
    const days = dayOf(g.state) + 1 - g.flag('jostSince')
    if (!g.flag('jostFed') && days >= 2 && away(jost)) lose(g, 'jost')
  }
  if (g.state.stakes.length >= 3 && !g.flag('husbandRest') && away(berta)) lose(g, 'berta')
}
