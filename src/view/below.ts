import { clamp } from '../core/math.ts'
import { leakLimit } from '../render/shaders/common.ts'
import type { Leaks } from '../render/stage.ts'
import { burns } from '../sim/lamps.ts'
import type { Game } from '../sim/game.ts'
import type { Chamber, Pos } from '../world/site.ts'

// ほかの階の気配。姿は見せず、床板の隙間へ漏れる光と、天井から落ちる埃だけで知らせる。
const deep = 4.2
// 今いる板張りの部屋の、下にある灯り。
export function leaks(g: Game, room: Chamber): Leaks | undefined {
  const { item } = room.house,
    { hero } = g.state
  const deck = g.space.deck(item.layer, hero.x, hero.y, hero.z + 0.2)
  if (deck?.stuff !== 'wood' || deck.rise) return undefined
  const lamps: [number, number, number, number][] = []
  const add = (p: { x: number; y: number; z: number }, power: number, drop: number) =>
    lamps.push([p.x, p.y, power, drop])
  for (const l of g.lamps) {
    if (l.power < 0.1 || l.layer !== item.layer || l.z > room.z - 0.4 || l.z < room.z - deep)
      continue
    const r = g.site.room(l)
    if (r?.house === room.house && r.z < room.z - 1) add(l, l.power, room.z - l.z)
  }
  // 地下室は別の層なので、床の出入口でつながる物だけを調べる。
  for (const s of g.site.passages)
    for (const [here, there] of [
      [s.a, s.b],
      [s.b, s.a],
    ] as const) {
      if (here.layer !== item.layer || there.layer === item.layer || !g.site.shown(s)) continue
      if (g.site.room({ ...here, z: here.z + 0.2 })?.house !== room.house) continue
      if (Math.abs(here.z - room.z) > 0.6) continue
      for (const i of g.glowsNear(there, 9)) {
        const l = g.site.glows[i]!
        if (!l.power || !g.space.alive(l) || !burns(g, l.item, l.kind)) continue
        add(l, l.power * 0.8, clamp(room.z - l.z, 1.5, 4))
      }
      for (const d of g.state.drops)
        if (d.lit && d.layer === there.layer && Math.hypot(d.x - there.x, d.y - there.y) < 9)
          add(d, 0.8, clamp(room.z - d.z, 1.5, 4))
    }
  if (!lamps.length) return undefined
  const near = (l: readonly number[]) => Math.hypot(l[0]! - hero.x, l[1]! - hero.y)
  // 下を通る者は、漏れる光をさえぎる。
  const shades = g.active
    .filter(
      (f) =>
        f.dead === undefined &&
        !f.hidden &&
        f.layer === item.layer &&
        f.z < room.z - 1 &&
        f.z > room.z - deep &&
        Math.hypot(f.x - hero.x, f.y - hero.y) < 10,
    )
    .slice(0, leakLimit)
    .map((f) => [f.x, f.y] as const)
  return {
    floor: [item.x, item.y, item.turn, item.size],
    z: deck.z,
    lamps: lamps.toSorted((a, b) => near(a) - near(b)).slice(0, leakLimit),
    shades,
  }
}
// 頭の上を何かが歩いた時に、今いる部屋の天井から落ちる埃の量（0〜1）。落ちる所も返す。
export function shaken(
  room: Chamber | undefined,
  hero: Pos,
  c: { x: number; y: number; z: number; loud: number },
) {
  if (!room) return undefined
  const top = room.z + room.tall
  if (c.z > top - 0.7 && c.z < top + 1.6) {
    const { turn } = room.house.item,
      dx = c.x - room.cx,
      dy = c.y - room.cy,
      u = dx * Math.cos(turn) + dy * Math.sin(turn),
      v = dy * Math.cos(turn) - dx * Math.sin(turn)
    if (Math.abs(u) > room.w / 2 || Math.abs(v) > room.d / 2) return undefined
    return { x: c.x, y: c.y, z: top - 0.12, force: c.loud > 14 ? 1 : 0.45, wide: 0.3 }
  }
  // 家のそばを通る重い物は、部屋じゅうの梁を揺らす。
  const d = Math.hypot(c.x - hero.x, c.y - hero.y)
  if (c.loud <= 14 || d < 0.8 || d > 15 || Math.abs(c.z - room.z) > 9) return undefined
  return {
    x: hero.x,
    y: hero.y,
    z: top - 0.12,
    force: clamp(1.25 - d / 15) * 0.8,
    wide: Math.min(room.w, room.d) / 2 - 0.3,
  }
}
