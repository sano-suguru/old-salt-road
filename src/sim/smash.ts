import { clamp, toward, wrap } from '../core/math.ts'
import { trait } from '../core/rng.ts'
import { partOf, type Box, type Item, type Pos } from '../world/site.ts'
import { drop, stackOf } from './bag.ts'
import { brittle } from './data/brittle.ts'
import type { Game } from './game.ts'
import { open } from './stores.ts'

// 樽、木箱、家具、柵を壊す。中の物は床へこぼれ、大きな音が響く。壊れた物は元へ戻らない。
const chip = (id: number) => `chip/${id}`
// 床に立つ物の輪郭の中に、上から見て入っているか。
const over = (it: Item, p: Pos, pad = 0) => {
  const part = partOf(it.part),
    c = Math.cos(it.turn),
    s = Math.sin(it.turn),
    dx = (p.x - it.x) / it.size,
    dy = (p.y - it.y) / it.size,
    u = dx * c + dy * s,
    v = dy * c - dx * s
  return (
    p.layer === it.layer &&
    (part.solids ?? []).some(
      (b) => Math.abs(u - b.x) < b.w / 2 + pad && Math.abs(v - b.y) < b.d / 2 + pad,
    )
  )
}
const topOf = (it: Item) =>
  it.z + it.size * Math.max(0, ...(partOf(it.part).solids ?? []).map((b) => b.z1))
const upon = (it: Item, p: Pos) => p.z > topOf(it) - 0.2 && p.z < topOf(it) + 0.6 && over(it, p)
// 書き置きなど、調べる物を載せた家具と、鍵の掛かった物は壊れない。
const firm = (g: Game, it: Item) =>
  g.site.posts.some((p) => (upon(it, p) || over(it, p)) && Math.abs(p.z - it.z) < 2.2) ||
  g.site.stores.some((s) => s.item === it && s.lock && !g.flag(`open/${s.id}`))
export const breakable = (g: Game, it: Item | undefined): it is Item =>
  !!it && !!brittle(it.part) && g.space.alive({ item: it.id, when: it.when }) && !firm(g, it)
// 狙った向きの、刃の届く所にある、いちばん近い壊れる物。
export function inReach(g: Game, p: Pos, aim: number, reach: number, arc: number) {
  let best: { item: Item; d: number; x: number; y: number } | undefined
  const seen = new Set<Box>()
  for (const [ox, oy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    for (const b of g.site.boxesAt(p.layer, p.x + ox * reach, p.y + oy * reach)) {
      if (seen.has(b)) continue
      seen.add(b)
      if (b.z0 > p.z + 1.4 || b.z1 < p.z + 0.1) continue
      const item = g.site.items[b.item]
      if (!item || !brittle(item.part)) continue
      const dx = p.x - b.x,
        dy = p.y - b.y,
        u = clamp(dx * b.c + dy * b.s, -b.hw, b.hw),
        v = clamp(dy * b.c - dx * b.s, -b.hd, b.hd),
        q = { x: b.x + u * b.c - v * b.s, y: b.y + u * b.s + v * b.c },
        d = Math.hypot(q.x - p.x, q.y - p.y)
      if (d > reach || (best && d >= best.d)) continue
      if (d > 0.05 && Math.abs(wrap(toward(p, q) - aim)) > arc) continue
      if (breakable(g, item)) best = { item, d, ...q }
    }
  if (!best) return undefined
  // 間に壁や別の家具があれば届かない。
  const z = p.z + Math.min(1, Math.max(0.2, topOf(best.item) - p.z - 0.1)),
    found: { box?: Box } = {}
  const t = g.space.ray(p.layer, { x: p.x, y: p.y, z }, { x: best.x, y: best.y, z }, 'fly', found)
  return t < 0.98 && found.box?.item !== best.item.id ? undefined : best.item
}
export function smash(g: Game, it: Item, force: number, by = '') {
  const { hard, plank = 0 } = brittle(it.part)!,
    { flags } = g.state,
    sum = (flags[chip(it.id)] ?? 0) + force,
    mid = { layer: it.layer, x: it.x, y: it.y, z: it.z + 0.5 },
    stuff = it.part === 'pots' ? 'stone' : 'wood'
  if (sum < hard) {
    flags[chip(it.id)] = sum
    g.sound('hit', mid, 9, { by, stuff })
    return false
  }
  delete flags[chip(it.id)]
  g.sound(stuff === 'stone' ? 'pot' : hard > 50 ? 'crash' : 'splinter', mid, hard > 50 ? 22 : 17, {
    by,
    stuff,
  })
  const inside = g.site.stores.filter((s) => s.item === it && g.site.shown(s))
  const load = inside.flatMap((s) => {
    const list = open(g, s.id) ?? []
    g.state.stores[s.id] = []
    return list
  })
  // 載っていた物も一緒に落ちて砕ける。灯りは消える。
  const near = g.site.itemsNear(it.layer, it.x - 2, it.y - 2, it.x + 2, it.y + 2, new Set())
  for (const o of near) if (o !== it && !o.house && upon(it, o)) g.remove(o.id)
  g.remove(it.id)
  for (const s of load) drop(g, s, { ...mid, z: it.z + 0.2 })
  if (trait(it.id, 5) < plank) drop(g, stackOf('plank'), { ...mid, z: it.z + 0.2 })
  for (const d of g.state.drops)
    if (over(it, d, 0.1) && d.z > it.z + 0.1) d.z = g.space.stand(d.layer, d.x, d.y, it.z + 0.2)
  if (by !== 'hero') return true
  if (load.length) g.say(`${inside[0]!.name}が割れ、中の物がこぼれた`)
  g.news.push({ kind: 'shake', force: hard > 50 ? 0.4 : 0.22, long: 6 })
  return true
}
// 大きな体や爆風が、周りの家具と柵をまとめて壊す。
export function scatter(g: Game, p: Pos, r: number, force: number) {
  for (const it of g.site.itemsNear(p.layer, p.x - r, p.y - r, p.x + r, p.y + r, new Set()))
    if (
      brittle(it.part) &&
      Math.abs(it.z - p.z) < 1.6 &&
      Math.hypot(it.x - p.x, it.y - p.y) < r + 0.6 &&
      breakable(g, it)
    )
      smash(g, it, force)
}
