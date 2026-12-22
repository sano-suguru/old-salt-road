import { intercept, nearby, solid } from '../world/space'
import type { Game, Pos, Prop } from './model'

export function offset(a: Pos, b: Pos, start: number) {
  const delta = Math.atan2(b.y - a.y, b.x - a.x) - start
  return Math.atan2(Math.sin(delta), Math.cos(delta))
}

// 長柄の有効区間の中で、刃元から先までが最初に物へ触れる角度。
// 開始時に触れていなければ、候補は部材の角か、辺と刃先の円との交点。
export function sweepStop(g: Game, start: number, span: number, reach: number) {
  const p = g.player,
    end = { x: p.x + Math.cos(start) * reach, y: p.y + Math.sin(start) * reach, floor: p.floor }
  let best: { wall: Prop; angle: number; d: number } | undefined
  for (const b of nearby(g, p, reach)) {
    if (!solid(b, 'walk')) continue
    const consider = (angle: number, d: number) => {
      if (angle < -1e-10 || angle > span + 1e-10) return
      if (
        !best ||
        angle < best.angle ||
        (angle === best.angle && (d < best.d || (d === best.d && b.id < best.wall.id)))
      )
        best = { wall: b, angle, d }
    }
    const t = intercept(p, end, b)
    if (t <= 1) {
      consider(0, t * reach)
      continue
    }
    const dx = b.x - p.x,
      dy = b.y - p.y
    for (const axis of [0, 1]) {
      const [u, v, w, h] = axis ? ([dy, dx, b.h, b.w] as const) : ([dx, dy, b.w, b.h] as const)
      for (const sign of [-1, 1]) {
        const a = u + (sign * w) / 2
        if (Math.abs(a) > reach) continue
        const cap = Math.sqrt(reach * reach - a * a)
        const min = Math.max(-cap, v - h / 2),
          max = Math.min(cap, v + h / 2)
        if (min > max) continue
        for (const k of [min, max]) {
          const delta = (axis ? Math.atan2(a, k) : Math.atan2(k, a)) - start
          consider(Math.atan2(Math.sin(delta), Math.cos(delta)), Math.hypot(a, k))
        }
      }
    }
  }
  return best
}
