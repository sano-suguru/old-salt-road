import { blocked } from './space'
import { distance, type Pos, type Prop, type Land } from '../game/model'
import { at } from './terrain'

export function line(points: Pos[]) {
  const segments = points.slice(1).map((b, i) => {
    const a = points[i]!,
      d = distance(a, b)
    return { a, d, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d }
  })
  const length = segments.reduce((m, s) => m + s.d, 0)
  function station(m: number) {
    let remainder = m
    for (const { a, d, dx, dy } of segments) {
      if (remainder > d) {
        remainder -= d
        continue
      }
      const side = (lateral = 0, along = 0) =>
        at(
          a.x + dx * (remainder + along) - dy * lateral,
          a.y + dy * (remainder + along) + dx * lateral,
        )
      return { m, side, angle: Math.atan2(dy, dx), vertical: Math.abs(dy) > Math.abs(dx) }
    }
    throw new RangeError('街道の終点を超過')
  }
  function near(p: Pos, radius: number) {
    return segments.some(({ a, d, dx, dy }) => {
      const x = p.x - a.x,
        y = p.y - a.y
      const t = Math.max(0, Math.min(d, x * dx + y * dy))
      return (x - dx * t) ** 2 + (y - dy * t) ** 2 < radius ** 2
    })
  }
  return { length, station, near }
}

export function offset(mark: Prop, along: number, across: number) {
  const u = Math.cos(mark.angle!),
    v = Math.sin(mark.angle!)
  return at(mark.x + u * along - v * across, mark.y + v * along + u * across)
}
export function clear(g: Land, a: Pos, b: Pos) {
  const steps = Math.ceil(distance(a, b) * 2)
  for (let i = 1; i <= steps; i++)
    if (blocked(g, at(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)))
      return false
  return true
}
