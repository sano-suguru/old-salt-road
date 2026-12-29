import { trait } from './rng.ts'
import { mix, TAU } from './math.ts'

// 長い体が通った跡。頭の次から尾まで、同じ間隔で並べる。攻撃の当たりと絵の両方で使う。
export type Spot = { x: number; y: number }
export const coil = { gap: 0.3, long: 7.2 } as const
const most = Math.ceil(coil.long / coil.gap) + 2
// 頭が進んだ分だけ跡を足す。初めて見た時や、離れた所へ移った時は、緩くうねった跡を後ろに置く。
export function wind(path: Spot[], p: Spot, facing: number, seed: number) {
  const last = path[0]
  if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 2) {
    path.length = 0
    const bend = trait(seed, 4) * TAU
    let { x, y } = p
    for (let i = 1; i <= most; i++) {
      const a = facing + 0.75 * Math.sin(i * 0.21 + bend) - 0.75 * Math.sin(bend)
      x -= Math.cos(a) * coil.gap
      y -= Math.sin(a) * coil.gap
      path.push({ x, y })
    }
    return
  }
  const far = Math.hypot(p.x - last.x, p.y - last.y)
  for (let d = coil.gap; d <= far; d += coil.gap)
    path.unshift({ x: mix(last.x, p.x, d / far), y: mix(last.y, p.y, d / far) })
  if (path.length > most) path.length = most
}
// 頭から d m 戻った所。
export function back(path: readonly Spot[], d: number): Spot {
  let left = d
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!,
      b = path[i]!,
      n = Math.hypot(a.x - b.x, a.y - b.y)
    if (left <= n || i === path.length - 1) {
      const k = n ? Math.min(1, left / n) : 0
      return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }
    }
    left -= n
  }
  return path[0]!
}
