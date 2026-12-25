import { chance, cloud } from '../grain.ts'
import { put, stuff } from '../shapes.ts'

// 床に広がった血。床から浮いて見えない厚さにする。
export const stain = (seed: number, size: number) => (x: number, y: number, z: number) => {
  let d = 9
  for (let i = 0; i < 7; i++) {
    const a = chance(i, seed, 1) * 6.28,
      far = size * (i ? 0.25 + 0.75 * chance(i, seed, 2) : 0),
      r = size * (i ? 0.06 + 0.22 * chance(i, seed, 3) * (1.2 - far / size) : 0.42)
    d = Math.min(d, Math.hypot(x - Math.cos(a) * far, (y - Math.sin(a) * far) * 1.15) - r)
  }
  d += (cloud(x * 9, y * 9, seed) - 0.5) * 0.07 * size
  put(Math.max(d, Math.abs(z - 0.01) - 0.022), stuff.gore, x, y, 0.5)
}
// 壁に押し付けた、大きな五本の指の跡。どこに付いても同じ形になる。
const fingers = [
  [-0.36, 0.1, -0.5, 0.36],
  [-0.17, 0.2, -0.22, 0.62],
  [0.02, 0.22, 0.04, 0.68],
  [0.2, 0.19, 0.29, 0.58],
  [0.34, -0.06, 0.55, 0.14],
] as const
export function wallPrint(x: number, y: number, z: number) {
  let d = Math.hypot(x * 0.86, z + 0.06) - 0.3
  // 掌の中央は、壁に付かず薄く抜ける。
  d = Math.max(d, 0.1 - Math.hypot(x + 0.03, z + 0.02))
  for (const [i, [ax, az, bx, bz]] of fingers.entries()) {
    const ux = bx - ax,
      uz = bz - az,
      k = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)))
    d = Math.min(d, Math.hypot(x - ax - ux * k, z - az - uz * k) - 0.066 - 0.02 * k)
    // 指先から、血が下へ垂れる。
    const run = 0.16 + 0.34 * chance(i, 31, 2),
      dx = x - bx * 0.94 - 0.02 * Math.sin(z * 14 + i)
    d = Math.min(d, Math.max(Math.abs(dx) - 0.022, z - bz, bz - run - z))
  }
  d = Math.min(d, Math.max(Math.abs(x - 0.12) - 0.03, z, -0.78 - z))
  d += (cloud(x * 11, z * 11, 31) - 0.5) * 0.05
  put(Math.max(d, Math.abs(y - 0.012) - 0.024), stuff.gore, x, z, 0.5)
}
