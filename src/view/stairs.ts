import type { Pos } from '../world/site.ts'
import type { Game } from '../sim/game.ts'
import { partOf } from '../world/site.ts'

// 家の中の階段の、近くにある口。段がこちらへ向かって上る階段は、裏しか見えず階段だと分からないので、言葉を添える。
export function stairs(g: Game): { p: Pos; text: string } | undefined {
  const h = g.state.hero,
    room = g.site.room(h)
  if (!room || h.dead !== undefined) return undefined
  const { item } = room.house,
    c = Math.cos(item.turn),
    s = Math.sin(item.turn)
  let best = 2.6,
    out: { p: Pos; text: string } | undefined
  for (const f of partOf(item.part).floors ?? []) {
    // 傾いた床と、塔を回る短い段は除く。
    if (!f.rise || f.rise < 1.8 || f.d > 1.6) continue
    const t = f.turn ?? 0
    for (const end of [-1, 1]) {
      const u = f.x + (Math.cos(t) * end * f.w) / 2,
        v = f.y + (Math.sin(t) * end * f.w) / 2,
        p = {
          layer: item.layer,
          x: item.x + u * c - v * s,
          y: item.y + u * s + v * c,
          z: item.z + f.z + (end * f.rise) / 2,
        },
        away = Math.hypot(p.x - h.x, p.y - h.y)
      if (away > best || Math.abs(p.z - h.z) > 0.7) continue
      best = away
      out = { p, text: end < 0 ? '上の階へ' : '下の階へ' }
    }
  }
  return out
}
