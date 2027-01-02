import { partOf, type Pos } from '../world/site.ts'
import type { Game } from './game.ts'
import type { Input } from './input.ts'
import { rate, type Hero } from './state.ts'

// 家の中の階段の、近くにある口。段がこちらへ向かって上る階段は、裏しか見えず階段だと分からないので、行動として示す。
export function stairs(g: Game): { p: Pos; to: Pos; up: boolean } | undefined {
  const h = g.state.hero,
    room = g.site.room(h)
  if (!room || h.dead !== undefined) return undefined
  const { item } = room.house,
    c = Math.cos(item.turn),
    s = Math.sin(item.turn)
  let best = 2.6,
    out: { p: Pos; to: Pos; up: boolean } | undefined
  for (const f of partOf(item.part).floors ?? []) {
    // 傾いた床と、塔を回る短い段は除く。
    if (!f.rise || f.rise < 1.8 || f.d > 1.6) continue
    const t = f.turn ?? 0
    // 段の端から、床の上へ off だけ出た所。
    const tip = (end: number, off = 0): Pos => {
      const u = f.x + Math.cos(t) * end * (f.w / 2 + off),
        v = f.y + Math.sin(t) * end * (f.w / 2 + off)
      return {
        layer: item.layer,
        x: item.x + u * c - v * s,
        y: item.y + u * s + v * c,
        z: item.z + f.z + (end * f.rise!) / 2,
      }
    }
    for (const end of [-1, 1]) {
      const p = tip(end),
        away = Math.hypot(p.x - h.x, p.y - h.y)
      if (away > best || Math.abs(p.z - h.z) > 0.7 || !g.space.touch(h, p)) continue
      best = away
      out = { p, to: tip(-end, 0.4), up: end < 0 }
    }
  }
  return out
}
// 階段の口まで行き、反対の端まで歩く道を決める。
export function tread(g: Game) {
  const way = stairs(g),
    h = g.state.hero
  if (!way) return
  const path = g.router.find(h, way.to, { r: 0.26, tall: 1.6, within: 0.35, most: 9000 }),
    end = path?.at(-1)
  // 口の脇が狭くて道が見つからない時は、段の上をまっすぐ歩く。
  const clear = path && end && Math.hypot(end.x - way.to.x, end.y - way.to.y) < 0.8
  h.led = {
    way: (clear ? path : [way.p, way.to]).map(({ x, y }) => ({ x, y })),
    left: 9 * rate,
  }
}
// 決めた道を歩く間の入力。動かすか構えれば、そこでやめる。
export function tended(h: Hero, i: Input): Input {
  const { led } = h
  if (!led) return i
  const stop = Math.hypot(i.mx, i.my) > 0.3 || i.attack || i.heavy || i.dodge || i.shove || i.guard
  while (led.way.length && Math.hypot(led.way[0]!.x - h.x, led.way[0]!.y - h.y) < 0.16)
    led.way.shift()
  const next = led.way[0]
  if (stop || h.held || h.stagger > 0 || !next || --led.left <= 0) {
    delete h.led
    return i
  }
  const far = Math.hypot(next.x - h.x, next.y - h.y)
  return { ...i, mx: (next.x - h.x) / far, my: (next.y - h.y) / far, aimed: false }
}
