// 巻き上げ機から兵へ張った腱の形。離れるほどたるみ、途中が人の胸の高さまで下がる。
// 当たり判定と表示が同じ線を使う。
export type Point = { x: number; y: number; z: number }
export function sag(a: Point, b: Point, t: number): Point {
  const far = Math.hypot(b.x - a.x, b.y - a.y)
  const slack = Math.min(1.7, far * 0.2) * 4 * t * (1 - t)
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t - slack,
  }
}
