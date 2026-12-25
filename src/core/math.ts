export type Spot = { x: number; y: number }
export type Point = { x: number; y: number; z: number }
export const TAU = Math.PI * 2
export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * (3 - 2 * t)
export const smooth = (a: number, b: number, v: number) => ease(clamp((v - a) / (b - a)))
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)
// 値が最も小さい物。同じ値なら先にある方。
export function least<T>(list: readonly T[], of: (v: T) => number): T | undefined {
  let best: T | undefined,
    low = Infinity
  for (const v of list) {
    const n = of(v)
    if (n < low) {
      low = n
      best = v
    }
  }
  return best
}
export const toward = (a: Spot, b: Spot) => Math.atan2(b.y - a.y, b.x - a.x)
// 目標へ指数的に近づける。dt の刻みを変えても到達の速さが変わらない。
export const chase = (v: number, to: number, rate: number, dt: number) =>
  v + (to - v) * (1 - Math.exp(-dt * rate))
export const turnTo = (a: number, to: number, most: number) => {
  const d = wrap(to - a)
  return a + clamp(d, -most, most)
}
