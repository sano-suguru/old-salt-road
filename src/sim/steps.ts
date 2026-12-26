import { dist } from '../core/math.ts'
import { climbStep, type Path, type Space } from '../world/space.ts'

// 階段の歩き方。敵と住民が、同じ決まりで上り下りする。
type Body = Path & { layer: number }

// 経路の点に着いたか。階段の前後では、段に乗るまで次へ進まない。横から近づいただけで進むと、階段の下の床を歩き続ける。
export function reached(f: Body, near: number, at: Path, next: Path | undefined) {
  if (Math.abs(at.z - f.z) > 0.9) return false
  if (!next) return dist(f, at) < near
  const rise = next.z - at.z
  if (at.z - f.z > 0.16) return false
  if (Math.abs(rise) < 0.3) return dist(f, at) < near
  return dist(f, at) < 0.28 && (rise > 0 ? f.z > at.z - 0.14 : f.z < at.z + 0.3)
}
// 段の横に着いた時は、手をついて乗り上がる。
export const hoists = (f: Body, next: Path) =>
  dist(f, next) < 0.35 && next.z - f.z > 0.14 && next.z - f.z < 1
export const stepOf = (hoist: boolean) => (hoist ? 1 : climbStep)
// 上っている階段の横から落ちない。
export function keepOn(space: Space, f: Body, was: { x: number; y: number }, next: Path) {
  if (next.z <= f.z - 0.2) return
  const falls = (x: number, y: number) => space.stand(f.layer, x, y, f.z) < f.z - 0.62
  if (!falls(f.x, f.y) || falls(was.x, was.y)) return
  if (!falls(f.x, was.y)) f.y = was.y
  else if (!falls(was.x, f.y)) f.x = was.x
  else Object.assign(f, { x: was.x, y: was.y })
}
