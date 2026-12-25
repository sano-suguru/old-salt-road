import { roads } from '../chart.ts'
import { curved } from '../land.ts'
import type { Lay, Pos, Site } from '../site.ts'

// 道の途中の一点を基準にした置き場。a は道に沿った向き、b は進む向きの右への距離。
export type Verge = {
  put(name: string, a: number, b: number, turn?: number, lay?: Lay): void
  at(a: number, b: number): Pos
  turn: number
}
// 道のりの u（0〜1）の所と、進む向き。
export function along(id: string, u: number) {
  const road = roads.find((r) => r.id === id)
  if (!road) throw Error(`道がありません: ${id}`)
  const path = curved(road.path)
  const far = [0]
  for (let i = 1; i < path.length; i++)
    far.push(far[i - 1]! + Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y))
  const goal = far.at(-1)! * u,
    i = Math.max(
      1,
      far.findIndex((d) => d >= goal),
    ),
    p = path[i - 1]!,
    q = path[i]!,
    k = (goal - far[i - 1]!) / (far[i]! - far[i - 1]!)
  return {
    x: p.x + (q.x - p.x) * k,
    y: p.y + (q.y - p.y) * k,
    turn: Math.atan2(q.y - p.y, q.x - p.x),
  }
}
export function verge(s: Site, id: string, u: number): Verge {
  const { x, y, turn } = along(id, u),
    c = Math.cos(turn),
    n = Math.sin(turn)
  const spot = (a: number, b: number) => ({ x: x + a * c - b * n, y: y + a * n + b * c })
  return {
    turn,
    put(name, a, b, t = 0, lay) {
      const o = spot(a, b)
      s.put(name, o.x, o.y, { turn: turn + t, ...lay })
    },
    at(a, b) {
      const o = spot(a, b)
      return s.at(o.x, o.y)
    },
  }
}
