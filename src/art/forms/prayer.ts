import { hit } from '../bake.ts'
import { chance, fract } from '../grain.ts'
import { box, dye, egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 体の出た所に、使っていた者が残した跡。
// 平たい石に置いた、枯れた花の束と、燃え残りの蝋と、小さな椀。火は消えている。
export function offering(x: number, y: number, z: number, seed = 1) {
  if (Math.hypot(x, y) > 0.9 || z > 0.8 || z < -0.6) return
  const q = (k: number) => chance(k, 3, seed)
  put(
    box(x, y, z + 0.12, 0.34 + 0.05 * Math.sin(y * 9 + seed), 0.23 + 0.04 * Math.sin(x * 8), 0.17) -
      0.02,
    stuff.dressed,
    x,
    z,
    0.3 + 0.4 * q(1),
  )
  for (const [i, [a, b, h]] of (
    [
      [-0.22, -0.08, 0.1],
      [-0.13, 0.05, 0.05],
      [-0.27, 0.1, 0.16],
    ] as const
  ).entries()) {
    const l = Math.hypot(x - a, y - b),
      tall = h * (0.7 + 0.6 * q(i + 2))
    put(Math.max(l - 0.036, z - 0.07 - tall, 0.02 - z), stuff.wax, z, 0)
    // 流れて固まった蝋。
    put(egg(x - a - 0.02, y - b - 0.01, z - 0.07, 0.075, 0.062, 0.03), stuff.wax, x, y)
    put(Math.max(l - 0.018, Math.abs(z - 0.09 - tall) - 0.02), stuff.dark)
  }
  // 茎をそろえて紐で結んだ花。頭だけに色が残る。
  for (let i = 0; i < 6; i++) {
    const s = (i - 2.5) * 0.034,
      far = 0.16 + 0.07 * q(i + 9)
    dye(
      rod(x, y, z, [0.06, -0.14 + s * 0.4, 0.1], [far + 0.04, 0.06 + s, 0.12], 0.017),
      tone.hay,
      0.28,
      0.3,
    )
    dye(
      egg(x - far - 0.07, y - 0.09 - s * 1.5, z - 0.125 - 0.02 * (i & 1), 0.042, 0.042, 0.036),
      i % 3 ? tone.linen : tone.clay,
      i % 3 ? 0.62 : 0.42,
      0.4,
    )
  }
  put(rod(x, y, z, [0.1, -0.13, 0.1], [0.14, -0.07, 0.12], 0.034), stuff.rope, x, 0)
}
// 表面に削った文字の列。u は面に沿う横、v は文字の中央を 0 とする高さ。形を置いた後に呼ぶ。
export function carved(u: number, v: number, wide: number, rows: number, seed: number) {
  if (hit.d > 0.03 || hit.d < -0.08 || Math.abs(u) > wide || Math.abs(v) > rows * 0.1) return
  const row = Math.floor(v / 0.2),
    col = Math.floor(u / 0.13),
    id = chance(col, row, seed)
  // 行の終わりは揃わず、途中で力の尽きた行もある。
  if (id < 0.16 || u > wide * (0.4 + 0.6 * chance(row, 5, seed))) return
  const p = (fract(u / 0.13) - 0.5) * 0.13,
    q = (fract(v / 0.2) - 0.5) * 0.2,
    down = Math.max(Math.abs(p + (id - 0.5) * q * 0.5) - 0.021, Math.abs(q) - 0.075),
    over = Math.max(
      Math.abs(q - 0.1 * (chance(col, row, seed + 1) - 0.5)) - 0.02,
      Math.abs(p) - 0.05,
    )
  if (Math.min(down, id > 0.45 ? over : 1) < 0) dye(hit.d - 0.004, tone.timber, 0.1, 0.1)
}
