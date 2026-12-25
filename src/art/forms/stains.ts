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
