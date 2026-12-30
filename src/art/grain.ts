// 建物を彫るときの乱数とむら。同じ位置では必ず同じ値になる。
export function chance(a: number, b: number, c: number) {
  let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = Math.imul(h ^ (h >>> 16), -2048144777)
  return ((h ^ (h >>> 13)) & 0xffffff) / 16777216
}
const ease = (t: number) => t * t * (3 - 2 * t)
export function grain(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  const a = ease(x - i),
    b = ease(y - j)
  const p = chance(i, j, k),
    q = chance(i + 1, j, k),
    r = chance(i, j + 1, k),
    s = chance(i + 1, j + 1, k)
  const low = p + (q - p) * a + (r - p + (p - q - r + s) * a) * b
  // 整数の層では上の4点の重みが0になる。
  if (z === k) return low
  const c = ease(z - k)
  const t = chance(i, j, k + 1),
    u = chance(i + 1, j, k + 1),
    v = chance(i, j + 1, k + 1),
    w = chance(i + 1, j + 1, k + 1)
  const top = t + (u - t) * a + (v - t + (t - u - v + w) * a) * b
  return low + (top - low) * c
}
// 大小のむらを重ねる。平均は0.5。
export const cloud = (x: number, y: number, z: number) =>
  grain(x, y, z) * 0.6 +
  grain(x * 2.03 + 7, y * 2.03 + 3, z * 2.03 + 1) * 0.27 +
  grain(x * 4.1 + 1, y * 4.1 + 9, z * 4.1 + 4) * 0.13
export const fract = (v: number) => v - Math.floor(v)
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const step = (a: number, b: number, v: number) => ease(clamp((v - a) / (b - a)))
