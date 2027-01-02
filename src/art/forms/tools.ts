import { cell } from '../bake.ts'
import { chance, cloud, fract } from '../grain.ts'
import {
  box,
  course,
  cup,
  dye,
  egg,
  masonry,
  melt,
  put,
  rod,
  slab,
  spin,
  stuff,
  tube,
} from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { bottle } from './goods.ts'
import { legs } from './furniture.ts'

const TAU = Math.PI * 2
const spokes = (l: number, a: number, n: number, r: number) =>
  Math.abs(fract((a * n) / TAU) - 0.5) * l * (TAU / n) - r

// 火と煮炊き
export function kettle(x: number, y: number, z: number) {
  dye(
    Math.max(egg(x, y, z - 0.11, 0.17, 0.17, 0.13), -z),
    z < 0.1 ? tone.iron : tone.rust,
    z < 0.1 ? 0.2 : 0.6,
    0.3,
  )
  dye(tube(x, y, z - 0.23, 0.08, 0.024), tone.rust, 0.8)
  dye(egg(x, y, z - 0.28, 0.034, 0.034, 0.035), tone.iron, 0.7)
  dye(rod(x, y, z, [0.13, 0, 0.12], [0.27, 0, 0.25], 0.045, 0.03), tone.rust, 0.66)
  put(
    Math.max(Math.abs(Math.hypot(x, z - 0.2) - 0.17) - 0.026, Math.abs(y) - 0.026, 0.2 - z),
    stuff.iron,
    0,
    0,
    0.9,
  )
}
export function cauldron(x: number, y: number, z: number) {
  const q = z - x * 0.04,
    l = Math.hypot(x, y)
  const out = Math.max(egg(x, y, q - 0.42, 0.37, 0.37, 0.32), q - 0.6)
  put(Math.max(out, -Math.max(l - 0.27, 0.46 - q)), stuff.iron, 0, 0, 0.1)
  put(Math.max(Math.abs(l - 0.31) - 0.045, Math.abs(q - 0.61) - 0.03), stuff.iron, 0, 0, 1)
  // 固まった煮汁と、縁から垂れた跡
  dye(
    Math.max(l - 0.29, Math.abs(q - 0.5) - 0.03 + (cloud(x * 6, y * 6, 1) - 0.5) * 0.04),
    tone.moss,
    0.34,
    0.5,
  )
  dye(
    Math.max(
      egg(x, y, q - 0.42, 0.39, 0.39, 0.34),
      q - 0.6,
      Math.abs(Math.atan2(x - 0.1, y)) - 0.2 + (0.6 - q) * 0.3,
      0.3 - q,
    ),
    tone.moss,
    0.4,
  )
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.5
    put(
      rod(
        x,
        y,
        z,
        [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0],
        [Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.25],
        0.045,
      ),
      stuff.iron,
      0,
      0,
      0.5,
    )
  }
  for (const s of [-1, 1])
    put(Math.hypot(Math.hypot(x - s * 0.36, q - 0.6) - 0.06, y) - 0.028, stuff.iron, 0, 0, 0.8)
  put(rod(x, y, z, [0.02, 0.1, 0.45], [0.26, 0.2, 0.92], 0.032), stuff.wood, z, x, 1)
}
export function washtub(x: number, y: number, z: number) {
  const l = Math.hypot(x, y * 1.12),
    a = Math.atan2(y, x),
    r = 0.44 + z * 0.16
  put(
    Math.max(
      l - r,
      z - 0.33 - (chance(Math.floor(a * 3.2), 1, 5) - 0.5) * 0.04,
      -z,
      Math.min(r - 0.045 - l, z - 0.06),
    ) * 0.9,
    stuff.plank,
    z,
    a,
    fract(a * 3.2) < 0.12 ? -1 : 0.4 + chance(Math.floor(a * 3.2), 3, 1) * 0.6,
  )
  for (const q of [0.07, 0.25])
    put(Math.max(Math.abs(l - r) - 0.026, Math.abs(z - q) - 0.024) * 0.9, stuff.timber, a, z, 1)
  dye(Math.max(l - r + 0.04, Math.abs(z - 0.2) - 0.042), special.water, 0)
  // 浸したままの布と、縁に掛けた布
  dye(
    egg(x + 0.1, y - 0.06, z - 0.2, 0.24, 0.17, 0.07) + (cloud(x * 7, y * 7, z * 7) - 0.5) * 0.1,
    tone.linen,
    0.62,
    0.4,
  )
  const w = 0.025 * Math.sin(y * 24 + x * 24)
  dye(
    Math.max(
      Math.abs(Math.max(Math.abs(l - r) - 0.03, z - 0.35) - 0.02 - w) - 0.026,
      Math.abs(a - 0.9) - 0.32,
      0.08 - z,
    ) * 0.75,
    tone.linen,
    0.5 + w * 6,
    0.2,
  )
}

// 仕事場
export function workbench(x: number, y: number, z: number) {
  // 分厚い白木の天板。片側に万力、奥に道具掛け。
  const chop = (cloud(x * 5, y * 5, 2) - 0.5) * 0.03
  put(
    slab(x, y, z - 0.8 + chop, 0.8, 0.35, 0.055, 0.015),
    stuff.plank,
    x,
    y,
    fract((y + 0.35) / 0.233) < 0.18 ? 0.1 : 1,
  )
  legs(x, y, z, 0.66, 0.25, 0.75, 0.07, stuff.plank)
  put(box(x, y + 0.05, z - 0.22, 0.66, 0.24, 0.042), stuff.timber, x, y, 1)
  put(
    box(x, y + 0.33, z - 1.02, 0.78, 0.042, 0.2),
    stuff.timber,
    x,
    z,
    fract(z / 0.2) < 0.2 ? 0 : 1,
  )
  // 万力
  put(box(x + 0.6, y - 0.42, z - 0.68, 0.14, 0.05, 0.15), stuff.wood, z, x, 1)
  put(rod(x, y, z, [-0.6, 0.4, 0.62], [-0.6, 0.6, 0.62], 0.034), stuff.wood, y, z, 0.4)
  put(rod(x, y, z, [-0.72, 0.58, 0.58], [-0.48, 0.58, 0.66], 0.028), stuff.iron, 0, 0, 0.9)
  // 鋸は奥の板に掛かり、槌は置かれたまま
  dye(
    Math.max(
      Math.abs(y + 0.285) - 0.024,
      Math.abs(x - 0.16) - 0.25,
      Math.abs(z - 1.05 - (x - 0.16) * 0.1) - 0.06 + (x - 0.16) * 0.08,
    ),
    tone.iron,
    0.8,
    0.2,
  )
  put(slab(x + 0.16, y + 0.28, z - 1.04, 0.08, 0.034, 0.07, 0.02), stuff.wood, x, z, 1)
  put(rod(x, y, z, [-0.62, -0.28, 0.96], [-0.6, -0.27, 1.18], 0.032), stuff.wood, z, x, 1)
  put(rod(x, y, z, [0.18, 0.1, 0.89], [0.46, 0.18, 0.89], 0.028), stuff.timber, x, y, 1)
  put(box(...bent(x - 0.17, y - 0.09), z - 0.9, 0.045, 0.09, 0.045), stuff.iron, 0, 0, 0.9)
  // 削りくずの山
  dye(
    egg(x + 0.12, y - 0.55, z, 0.34, 0.2, 0.07) + (cloud(x * 11, y * 11, z * 11) - 0.5) * 0.1,
    tone.hay,
    0.72,
    0.4,
  )
}
const bent = spin(0.3)
export function anvil(x: number, y: number, z: number) {
  // 切り株に載せた金床。角は +x。
  const l = Math.hypot(x, y)
  const stump = Math.max(l - 0.27 - 0.03 * Math.sin(Math.atan2(y, x) * 5), z - 0.46, -z)
  if (z > 0.42) dye(stump, tone.hay, 0.36 + 0.16 * Math.sin(l * 70), 0.1)
  else put(stump, stuff.bark, z, Math.atan2(y, x) * 0.3)
  put(Math.max(Math.abs(l - 0.29) - 0.026, Math.abs(z - 0.34) - 0.03), stuff.iron, 0, 0, 0.3)
  put(box(x, y, z - 0.5, 0.15, 0.12, 0.05), stuff.iron, 0, 0, 0.3)
  put(box(x, y, z - 0.6, 0.08, 0.065, 0.08), stuff.iron, 0, 0, 0.2)
  dye(box(x + 0.02, y, z - 0.71, 0.21, 0.085, 0.055), tone.iron, z > 0.74 ? 0.92 : 0.5, 0.14)
  dye(rod(x, y, z, [0.18, 0, 0.71], [0.42, 0, 0.74], 0.065, 0.026), tone.iron, 0.7, 0.14)
  put(rod(x, y, z, [-0.12, 0.05, 0.8], [0.12, 0.13, 0.8], 0.026), stuff.wood, x, y, 1)
  put(box(x + 0.14, y - 0.04, z - 0.82, 0.045, 0.08, 0.05), stuff.iron, 0, 0, 0.1)
}
export function forge(x: number, y: number, z: number) {
  // 石の炉床、奥の壁、煤けた覆い。
  const b = box(x, y, z - 0.38, 0.8, 0.52, 0.38)
  if (b < 0.4)
    put(
      Math.max(b, -box(x + 0.35, y - 0.5, z - 0.3, 0.2, 0.3, 0.2)) +
        masonry(Math.abs(x) > 0.77 ? y : x, z, 0.23, 0.42, 12),
      stuff.stone,
      x,
      z,
      course.id,
    )
  const back = box(x, y + 0.42, z - 1.2, 0.8, 0.11, 0.6)
  if (back < 0.4)
    put(
      back + masonry(x, z, 0.23, 0.42, 13),
      stuff.stone,
      x,
      z,
      course.id < 0 ? -1 : course.id * 0.4,
    )
  dye(box(x + 0.35, y - 0.34, z - 0.3, 0.2, 0.14, 0.2), special.cut, 0)
  // 縁石と灰、赤く残った炭
  put(
    Math.max(box(x, y, z - 0.8, 0.82, 0.54, 0.05), -box(x, y, z - 0.8, 0.5, 0.3, 0.2)),
    stuff.dressed,
    x,
    y,
    fract(x / 0.4) < 0.1 ? -1 : 0.2,
  )
  const heap = egg(x, y, z - 0.74, 0.5, 0.31, 0.15) + (cloud(x * 9, y * 9, z * 9) - 0.5) * 0.09
  const hot = Math.hypot(x + 0.05, y - 0.02) - 0.2 + (cloud(x * 7, y * 7, 4) - 0.5) * 0.2
  if (hot < 0) put(heap, stuff.vein)
  else dye(heap, tone.iron, 0.16, 0.3)
  // 覆いは左右で高さが違う。
  const q = z - 1.42 + x * 0.05,
    s = Math.max(0, q) * 0.62
  put(
    Math.max(
      Math.abs(Math.max(Math.abs(x) - 0.7 + s, Math.abs(y + 0.14) - 0.42 + s * 0.7)) - 0.035,
      -q,
      z - 2.1,
    ) * 0.8,
    stuff.iron,
    0,
    0,
    q < 0.07 ? 1 : 0.1,
  )
  put(
    Math.max(
      Math.abs(Math.max(Math.abs(x) - 0.24, Math.abs(y + 0.2) - 0.2)) - 0.04,
      Math.abs(z - 2.3) - 0.24,
    ),
    stuff.stone,
    x,
    z,
    0.4,
  )
  // 立てかけた火箸
  put(rod(x, y, z, [0.62, 0.62, 0], [0.5, 0.5, 1.0], 0.028), stuff.iron, 0, 0, 0.8)
  put(rod(x, y, z, [0.54, 0.64, 0], [0.54, 0.5, 1.0], 0.028), stuff.iron, 0, 0, 0.8)
}
export function bellows(x: number, y: number, z: number) {
  // 口は +x。台に載せた大きな革のふいご。
  for (const s of [-0.34, 0.3]) {
    put(rod(x, Math.abs(y), z, [s, 0.26, 0], [s, 0.2, 0.42], 0.045), stuff.timber, z, y, 1)
    put(box(x - s, y, z - 0.4, 0.05, 0.26, 0.04), stuff.timber, y, z, 1)
  }
  const u = (x + 0.5) / 1.0,
    wide = 0.27 * (1 - Math.max(0, u) ** 1.8 * 0.8),
    open = 0.2 * (1 - u)
  const lift = z - 0.5 - open / 2
  const body = Math.max(
    Math.abs(x) - 0.5,
    Math.abs(y) - wide + 0.02 + 0.03 * Math.abs(Math.sin(z * 34)),
    Math.abs(lift) - open / 2 - 0.02,
  )
  dye(body * 0.8, tone.rust, fract(z / 0.092) < 0.45 ? 0.2 : 0.5, 0.16)
  put(
    Math.max(Math.abs(x) - 0.53, Math.abs(y) - wide - 0.02, Math.abs(z - 0.47) - 0.042) * 0.9,
    stuff.wood,
    x,
    y,
    0.6,
  )
  put(
    Math.max(Math.abs(x) - 0.53, Math.abs(y) - wide - 0.02, Math.abs(z - 0.53 - open) - 0.042) *
      0.9,
    stuff.wood,
    x,
    y,
    fract((y + 0.3) / 0.15) < 0.28 ? 0 : 1,
  )
  put(rod(x, y, z, [0.5, 0, 0.51], [0.78, 0, 0.5], 0.05, 0.034), stuff.iron, 0, 0, 0.7)
  put(rod(x, y, z, [-0.5, 0, 0.74], [-0.82, 0, 0.78], 0.036), stuff.wood, x, y, 1)
  put(slab(x + 0.2, y - 0.02, z - 0.72, 0.08, 0.11, 0.07, 0.03), stuff.stone, x, z, 0.5)
}
export function grindstone(x: number, y: number, z: number) {
  for (const s of [-0.13, 0.13]) {
    put(rod(x, y, z, [-0.4, s * 1.3, 0], [0, s, 0.62], 0.04), stuff.timber, z, x, 1)
    put(rod(x, y, z, [0.4, s * 1.3, 0], [0, s, 0.62], 0.04), stuff.timber, z, x, 1)
  }
  // 使い込まれて片減りした砥石
  const l = Math.hypot(x, z - 0.62) + 0.02 * Math.sin(Math.atan2(z - 0.62, x) + 1)
  dye(Math.max(l - 0.33, Math.abs(y) - 0.066), tone.sandstone, l > 0.27 ? 0.72 : 0.5, 0.2)
  put(rod(x, y, z, [0, -0.2, 0.62], [0, 0.26, 0.62], 0.036), stuff.iron, 0, 0, 0.8)
  put(rod(x, y, z, [0, 0.26, 0.62], [0.16, 0.26, 0.76], 0.034), stuff.iron, 0, 0, 0.6)
  put(rod(x, y, z, [0.16, 0.26, 0.76], [0.16, 0.38, 0.76], 0.034), stuff.wood, y, z, 1)
  put(
    Math.max(box(x, y, z - 0.26, 0.3, 0.12, 0.08), -box(x, y, z - 0.32, 0.26, 0.075, 0.1)),
    stuff.plank,
    x,
    z,
    0.6,
  )
  dye(box(x, y, z - 0.28, 0.27, 0.09, 0.042), special.water, 0)
  put(box(x + 0.5, y, z - 0.3, 0.16, 0.13, 0.042), stuff.wood, x, y, 1)
  put(rod(x, y, z, [-0.52, 0, 0], [-0.5, 0, 0.28], 0.04), stuff.timber, z, x, 1)
}
export function loom(x: number, y: number, z: number) {
  for (const s of [-0.68, 0.68]) {
    put(box(x - s, y + 0.3, z - 0.82, 0.05, 0.05, 0.82), stuff.timber, z, x, 1)
    put(box(x - s, y - 0.42, z - 0.4, 0.05, 0.05, 0.4), stuff.timber, z, x, 1)
    put(box(x - s, y - 0.06, z - 0.62, 0.04, 0.42, 0.045), stuff.timber, y, z, 1)
    put(box(x - s, y - 0.06, z - 0.16, 0.04, 0.42, 0.04), stuff.timber, y, z, 1)
  }
  put(rod(x, y, z, [-0.74, -0.3, 1.5], [0.74, -0.3, 1.5], 0.06), stuff.wood, x, y, 0.8)
  put(rod(x, y, z, [-0.74, 0.4, 0.66], [0.74, 0.4, 0.66], 0.06), stuff.wood, x, y, 0.8)
  put(box(x, y - 0.12, z - 0.98, 0.7, 0.03, 0.05), stuff.wood, x, z, 0.4)
  // 奥の上から手前の下へ張った糸。左側の糸は切れて垂れる。
  const t = (y + 0.3) / 0.7,
    s = z - 1.5 + t * 0.84
  const cutoff = x < -0.24 + 0.1 * Math.sin(z * 5) && t < 0.42
  const weave = t > 0.4 + 0.12 * cloud(x * 5, 1, 1)
  if (!cutoff)
    dye(
      Math.max(Math.abs(s) * 0.62 - 0.042, Math.abs(x) - 0.52, -t, t - 1),
      weave ? (Math.abs(t - 0.72) < 0.07 ? tone.hay : tone.verdigris) : tone.linen,
      weave ? (Math.abs(t - 0.72) < 0.07 ? 0.6 : 0.4) : fract(x / 0.125) < 0.34 ? 0.24 : 0.66,
      0.1,
    )
  dye(rod(x, y, z, [-0.4, 0.02, 1.0], [-0.44, 0.06, 0.34], 0.034), tone.linen, 0.6)
  dye(rod(x, y, z, [-0.4, -0.12, 1.02], [-0.44, 0.0, 0.3], 0.05, 0.034), tone.linen, 0.58)
  // 織り上がった布は床へ落ちて溜まる。
  dye(
    Math.max(egg(x - 0.1, y - 0.46, z, 0.5, 0.17, 0.12) + 0.03 * Math.sin(y * 34 + x * 4), -z),
    tone.verdigris,
    0.36,
    0.3,
  )
  put(box(x, y + 0.42 - 1.24, z - 0.36, 0.44, 0.13, 0.042), stuff.wood, x, y, 1)
}
export function spinningWheel(x: number, y: number, z: number) {
  const l = Math.hypot(x + 0.2, z - 0.66),
    a = Math.atan2(z - 0.66, x + 0.2)
  put(Math.max(Math.abs(l - 0.34) - 0.034, Math.abs(y) - 0.034), stuff.wood, a, l, 1)
  put(Math.max(spokes(l, a + 0.2, 8, 0.026), l - 0.33, Math.abs(y) - 0.024), stuff.timber, l, a, 1)
  put(rod(x, y, z, [-0.2, -0.1, 0.66], [-0.2, 0.1, 0.66], 0.05), stuff.timber, y, z, 1)
  put(
    Math.max(Math.abs(z - 0.34 - x * 0.18) - 0.042, Math.abs(x) - 0.52, Math.abs(y) - 0.09),
    stuff.wood,
    x,
    y,
    1,
  )
  for (const s of [-0.1, 0.1])
    put(rod(x, y, z, [-0.2, s, 0.3], [-0.2, s, 0.68], 0.03), stuff.timber, z, x, 1)
  for (const [u, v] of [
    [-0.46, 0.16],
    [-0.46, -0.16],
    [0.44, 0],
  ] as const)
    put(rod(x, y, z, [u, v, 0], [u * 0.8, v * 0.5, 0.33], 0.034), stuff.timber, z, x, 1)
  // 糸巻きと、棒に巻いた羊毛
  put(rod(x, y, z, [0.42, 0, 0.4], [0.42, 0, 0.98], 0.03), stuff.wood, z, x, 1)
  dye(
    egg(x - 0.42, y, z - 0.92, 0.09, 0.09, 0.16) + (cloud(x * 12, y * 12, z * 12) - 0.5) * 0.04,
    tone.linen,
    0.8,
    0.3,
  )
  dye(rod(x, y, z, [0.24, -0.08, 0.56], [0.24, 0.08, 0.56], 0.055), tone.cloth, 0.46)
}
export function butcherBlock(x: number, y: number, z: number) {
  // 刃で真ん中がくぼんだ分厚い台。
  const dip = 0.05 * Math.exp(-(x * x + y * y) / 0.05)
  const d = slab(x, y, z - 0.6 + dip, 0.42, 0.32, 0.17, 0.02)
  const wet = Math.hypot(x + 0.1, y - 0.06) - 0.24 + (cloud(x * 6, y * 6, z * 3) - 0.5) * 0.34
  if (z > 0.5 && wet < 0) dye(d, tone.gore, 0.6, 0.3)
  else put(d, stuff.wood, z, x + y, fract((x + 0.42) / 0.21) < 0.2 ? 0 : 0.9)
  legs(x, y, z, 0.32, 0.22, 0.44, 0.06)
  // 突き立てた肉切り包丁
  const q = y + 0.02
  dye(
    Math.max(
      Math.abs(q) - 0.042,
      Math.abs(x - 0.18) - 0.13,
      Math.abs(z - 0.84 - (x - 0.18) * 0.3) - 0.075,
    ),
    tone.iron,
    0.86,
    0.1,
  )
  put(rod(x, q, z, [0.06, 0, 0.82], [-0.12, 0, 0.8], 0.034), stuff.wood, x, z, 1)
  // 残った骨付きの塊
  dye(
    egg(x + 0.18, y - 0.14, z - 0.8, 0.14, 0.1, 0.07) + (cloud(x * 9, y * 9, z * 9) - 0.5) * 0.05,
    tone.flesh,
    0.64,
    0.4,
  )
  dye(rod(x, y, z, [-0.28, 0.16, 0.81], [-0.4, 0.2, 0.83], 0.034), tone.bone, 0.8)
}
export function dryingRack(x: number, y: number, z: number) {
  for (const s of [-0.78, 0.78]) {
    put(rod(x, Math.abs(y), z, [s, 0.28, 0], [s, 0, 1.6], 0.042), stuff.bark, z, x)
  }
  put(rod(x, y, z, [-0.92, 0, 1.56], [0.92, 0, 1.6], 0.045), stuff.bark, x, y)
  put(rod(x, y, z, [-0.8, 0.17, 0.9], [0.8, 0.17, 0.86], 0.034), stuff.bark, x, y)
  // 左は干し肉、右は束ねた草。1か所は空いている。
  for (const [u, long, kind] of [
    [-0.6, 0.62, 0],
    [-0.4, 0.46, 0],
    [-0.2, 0.7, 0],
    [0.26, 0.5, 1],
    [0.54, 0.42, 1],
  ] as const) {
    const t = (1.54 - z) / long
    if (kind === 0) {
      const w = 0.06 + 0.03 * Math.sin(t * 5 + u * 9)
      dye(
        box(x - u, y - 0.01, z - 1.54 + long / 2, w, 0.042, long / 2),
        Math.abs(x - u - 0.02) < 0.022 ? tone.pallor : tone.flesh,
        Math.abs(x - u - 0.02) < 0.022 ? 0.5 : 0.46,
        0.3,
      )
    } else {
      const w = 0.03 + Math.max(0, t - 0.2) * 0.12
      dye(
        Math.max(
          Math.hypot(x - u, y) - w - (cloud(x * 14, y * 14, z * 6) - 0.5) * 0.06,
          z - 1.54,
          1.54 - long - z,
        ) * 0.8,
        t < 0.24 ? tone.hay : u > 0.4 ? tone.ivy : tone.moss,
        t < 0.24 ? 0.5 : 0.6 + (t - 0.5) * 0.4,
        0.5,
      )
    }
  }
}
// 薬屋の戸の脇。明かりの側を空け、束の下へ長さの違う葉と小花を垂らす。
export function herbRack(x: number, y: number, z: number) {
  put(rod(Math.abs(x), Math.abs(y), z, [0.78, 0.25, 0], [0.78, 0, 2], 0.046), stuff.bark, z, x)
  put(rod(x, y, z, [-0.94, 0, 1.94], [0.94, 0, 1.99], 0.053), stuff.wood, x, y, 0.6)
  put(rod(x, y, z, [0.68, 0, 1.94], [0.68, 0.21, 1.85], 0.032), stuff.iron)
  for (const [i, u] of [0.34, -0.09, -0.55].entries()) {
    const t = 1.96 - z,
      v = x - u - t * (i - 1) * 0.07
    if (Math.abs(v) > 0.37) continue
    put(rod(v, y, t, [0, 0, 0], [0, 0, 0.35], 0.038), stuff.rope, t)
    dye(egg(v, y, t - 0.27, 0.1, 0.08, 0.07), tone.linen, 0.94)
    for (let j = -2; j <= 2; j++) {
      const length =
          (i === 1 ? 1.32 : 0.99) + Math.cos(i * 4 + j * 1.4) * 0.14 - Math.abs(j) * 0.09,
        tip = j * 0.11,
        depth = 0.14 * Math.sin(i + j * 3.8)
      dye(
        rod(v, y, t, [0, 0, 0.31], [tip, depth, length], 0.042, 0.088),
        j % 2 ? tone.verdigris : tone.ivy,
        0.75 + 0.16 * Math.sin(t * 21 + j),
      )
      if (j % 2)
        dye(
          egg(v - tip, y - depth, t - length, 0.085, 0.09, 0.12),
          i === 1 ? tone.wax : tone.hay,
          0.93,
        )
    }
  }
}
export function herbShelf(x: number, y: number, z: number) {
  // 小引き出しの台に薬瓶を並べ、奥の柱から草を吊る。屋根がなく、本棚とは輪郭が違う。
  put(box(x, y, z - 0.38, 0.55, 0.2, 0.38), stuff.wood, z, x, 0.1)
  put(box(x, y + 0.01, z - 0.78, 0.59, 0.23, 0.042), stuff.plank, x, y, 0.9)
  const e = Math.max(
    Math.abs(fract((x + 0.55) / 0.275) - 0.5) * 0.275 - 0.11,
    Math.abs(fract((z - 0.08) / 0.3) - 0.5) * 0.3 - 0.115,
  )
  put(Math.max(box(x, y - 0.2, z - 0.38, 0.55, 0.026, 0.3), e), stuff.wood, x, z, 0.9)
  put(
    Math.max(
      Math.abs(fract((x + 0.55) / 0.275) - 0.5) * 0.275 - 0.03,
      Math.abs(fract((z - 0.08) / 0.3) - 0.5) * 0.3 - 0.03,
      Math.abs(y - 0.23) - 0.026,
      Math.abs(x) - 0.5,
      z - 0.66,
    ),
    stuff.iron,
    0,
    0,
    1,
  )
  put(box(Math.abs(x) - 0.55, y + 0.18, z - 1.25, 0.034, 0.034, 0.45), stuff.timber, z, x, 1)
  put(rod(x, y, z, [-0.6, -0.16, 1.66], [0.6, -0.16, 1.64], 0.036), stuff.timber, x, y, 1)
  put(box(x, y + 0.12, z - 1.14, 0.53, 0.08, 0.042), stuff.plank, x, y, 0.8)
  for (const [row, at] of [0.82, 1.18].entries()) {
    const p = row ? 0.17 : 0.2,
      i = Math.floor((x + 0.5) / p),
      u = x + 0.5 - (i + 0.5) * p,
      c = chance(i, row, 23)
    if (Math.abs(x) > 0.5 || c < 0.14 || z < at - 0.02 || z > at + 0.34) continue
    const hue = [tone.ivy, tone.rust, tone.verdigris, tone.wax, tone.gore][Math.floor(c * 5)]!
    if (row === 0 && c > 0.5)
      dye(
        Math.max(Math.hypot(u, y + 0.02) - (z > at + 0.15 ? 0.055 : 0.085), z - at - 0.2),
        z > at + 0.15 ? tone.linen : tone.clay,
        0.66,
        0.2,
      )
    else bottle(u, y + (row ? 0.12 : 0), z - at, 0.052, 0.12 + 0.06 * chance(i, row, 5), hue, 0.86)
  }
  // 乾かした草の束。片端は使われて空いている。
  for (const [u, h, band] of [
    [-0.36, 0.3, tone.moss],
    [-0.12, 0.24, tone.hay],
    [0.1, 0.32, tone.ivy],
  ] as const) {
    const t = (1.62 - z) / h
    dye(
      Math.max(
        Math.hypot(x - u, y + 0.13) -
          0.026 -
          Math.max(0, t - 0.15) * 0.07 -
          (cloud(x * 14, y * 14, z * 7) - 0.5) * 0.06,
        -t,
        t - 1,
      ) * 0.8,
      band,
      0.5 + t * 0.24,
      0.5,
    )
  }
}
export function alembic(x: number, y: number, z: number) {
  // 神の血を煮る土の壺。口に膜を張って縛り、腸の管が受けの瓶へ下りる。
  put(
    Math.max(
      Math.hypot(x + 0.2, y) - 0.25,
      z - 0.36,
      -z,
      Math.min(0.19 - Math.hypot(x + 0.2, y), z - 0.05),
    ) +
      masonry(Math.atan2(y, x + 0.2) * 0.25, z, 0.16, 0.2, 3) * 0.5,
    stuff.stone,
    x,
    z,
    course.id,
  )
  dye(Math.max(Math.hypot(x + 0.2, y) - 0.2, Math.abs(z - 0.12) - 0.05), tone.iron, 0.15)
  dye(box(x + 0.2, y - 0.22, z - 0.16, 0.09, 0.08, 0.1), special.ember, 0)
  const soot = z < 0.5 ? 0.16 : 0.34
  dye(
    egg(x + 0.2, y, z - 0.52, 0.24, 0.24, 0.22),
    tone.drift,
    soot + 0.16 * cloud(x * 8, y * 8, z * 8),
    0.2,
  )
  put(
    Math.max(Math.abs(Math.hypot(x + 0.2, y) - 0.17) - 0.035, Math.abs(z - 0.71) - 0.035),
    stuff.rope,
    Math.atan2(y, x + 0.2) * 0.17,
    z,
    0.5,
  )
  // 中の熱で膨らんだ膜。
  const film = Math.max(egg(x + 0.2, y, z - 0.74, 0.16, 0.16, 0.2), 0.72 - z)
  dye(film, cloud(x * 9, y * 9, z * 6) > 0.6 ? tone.flesh : tone.pallor, 0.6, 0.3)
  dye(rod(x, y, z, [-0.17, 0, 0.9], [-0.06, 0.01, 1.02], 0.05, 0.045), tone.flesh, 0.5, 0.3)
  dye(rod(x, y, z, [-0.06, 0.01, 1.02], [0.14, 0.02, 0.94], 0.045, 0.045), tone.flesh, 0.62, 0.3)
  dye(rod(x, y, z, [0.14, 0.02, 0.94], [0.36, 0.04, 0.42], 0.045, 0.034), tone.flesh, 0.5, 0.3)
  // 管を掛けた骨の枝
  put(rod(x, y, z, [0.18, 0.2, 0], [0.15, 0.03, 0.9], 0.035, 0.03), stuff.bone, z, x, 0.6)
  // 受けの瓶に溜まった神の血
  legsAt(x - 0.38, y - 0.04, z)
  const l = Math.hypot(x - 0.38, y - 0.04)
  put(Math.max(egg(x - 0.38, y - 0.04, z - 0.27, 0.13, 0.13, 0.11), z - 0.33), stuff.vein)
  dye(Math.max(l - 0.055, Math.abs(z - 0.36) - 0.05), tone.slate, 0.9)
}
const legsAt = (x: number, y: number, z: number) =>
  put(Math.max(Math.hypot(x, y) - 0.17, Math.abs(z - 0.13) - 0.042), stuff.wood, x, y, 1)
export function armorStand(x: number, y: number, z: number) {
  put(rod(x, y, z, [0, 0, 0], [0.02, 0, 1.3], 0.05), stuff.timber, z, x, 1)
  put(box(x, y, z - 0.04, 0.26, 0.05, 0.04), stuff.timber, x, z, 1)
  put(box(x, y, z - 0.04, 0.05, 0.24, 0.04), stuff.timber, y, z, 1)
  put(rod(x, y, z, [-0.3, 0, 1.28], [0.3, 0, 1.24], 0.045), stuff.timber, x, z, 1)
  // 裂けた胴鎧と、片側だけの肩当て
  const w = 0.22 + 0.06 * Math.sin((z - 0.8) * 4)
  const d = Math.max(egg(x, y, z - 1.0, w, 0.16, 0.42), 0.74 - z, z - 1.3)
  const gash = Math.abs(x * 0.7 + (z - 1.02) * 0.5) < 0.024 && y > 0
  dye(d, gash ? special.cut : tone.iron, Math.abs(x) < 0.03 ? 0.95 : 0.6, 0.3)
  dye(
    Math.max(egg(x, y, z - 0.7, 0.26, 0.2, 0.2), z - 0.76, 0.52 + 0.06 * Math.sin(x * 20) - z),
    tone.cloth,
    0.3 + 0.1 * Math.sin(x * 34),
    0.2,
  )
  put(Math.max(egg(x + 0.3, y, z - 1.24, 0.13, 0.14, 0.12), 1.16 - z), stuff.iron, 0, 0, 1)
  // 傾けて載せた兜
  const e = x - 0.03,
    v = z - 1.5
  dye(
    Math.max(egg(e, y, v, 0.125, 0.15, 0.17), -box(e, y - 0.14, v + 0.0, 0.09, 0.05, 0.024)),
    tone.iron,
    Math.abs(e) < 0.024 ? 1 : 0.7,
    0.2,
  )
  dye(Math.max(box(e, y - 0.12, v, 0.09, 0.03, 0.022)), special.cut, 0)
}
export function weaponRack(x: number, y: number, z: number) {
  for (const s of [-0.62, 0.62]) {
    put(box(x - s, y + 0.1, z - 0.62, 0.05, 0.05, 0.62), stuff.timber, z, x, 1)
    put(box(x - s, y, z - 0.05, 0.06, 0.24, 0.05), stuff.timber, y, x, 1)
  }
  put(box(x, y + 0.08, z - 1.02, 0.62, 0.05, 0.045), stuff.timber, x, z, 1)
  put(box(x, y, z - 0.14, 0.62, 0.1, 0.035), stuff.timber, x, z, 1)
  // 槍、斧、剣が残り、2か所は抜かれて空いている。
  put(rod(x, y, z, [-0.46, 0.04, 0.14], [-0.42, -0.02, 1.62], 0.032), stuff.wood, z, x, 1)
  dye(rod(x, y, z, [-0.42, -0.02, 1.62], [-0.415, -0.03, 1.86], 0.055, 0.02), tone.iron, 0.8)
  put(rod(x, y, z, [-0.1, 0.06, 0.14], [-0.12, -0.02, 1.36], 0.034), stuff.wood, z, x, 0.5)
  dye(
    Math.max(
      Math.abs(y + 0.02) - 0.042,
      Math.abs(x + 0.23) - 0.1,
      Math.abs(z - 1.24) - 0.06 - (-0.13 - x) * 0.7,
    ),
    tone.iron,
    x < -0.28 ? 0.95 : 0.6,
    0.2,
  )
  dye(
    Math.max(
      Math.abs(y) - 0.042,
      Math.abs(x - 0.36 - (z - 0.6) * 0.06) - 0.034,
      Math.abs(z - 0.52) - 0.38,
    ),
    tone.iron,
    0.82,
    0.24,
  )
  put(box(x - 0.38, y, z - 0.93, 0.12, 0.035, 0.028), stuff.iron, 0, 0, 0.9)
  put(rod(x, y, z, [0.385, 0, 0.94], [0.395, 0, 1.13], 0.034), stuff.wood, z, x, 0)
}

// 入れ物と蓄え
const bag = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  seed: number,
  band: number = tone.hay,
) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    fold = 0.018 * Math.sin(a * 7 + seed) * Math.min(1, Math.max(0, z / h - 0.4) * 3)
  const d = Math.max(
    egg(x, y, z - h * 0.42, r, r * 0.86, h * 0.56) +
      (cloud(x * 4, y * 4, z * 4 + seed) - 0.5) * 0.08 +
      fold,
    -z,
  )
  dye(
    melt(d, rod(x, y, z, [0, 0, h * 0.8], [0.04, 0.02, h * 1.06], 0.035, 0.075), 0.08),
    band,
    0.5 + fold * 5,
    0.3,
  )
  put(Math.max(Math.abs(l - 0.05) - 0.03, Math.abs(z - h * 0.92) - 0.026), stuff.rope, a, 0)
}
export function sack(x: number, y: number, z: number) {
  bag(x, y, z, 0.27, 0.6, 1)
  // 擦り切れた継ぎ
  dye(
    Math.max(
      egg(x, y, z - 0.25, 0.285, 0.25, 0.345),
      box(x - 0.08, y - 0.2, z - 0.24, 0.08, 0.12, 0.08),
    ),
    tone.linen,
    0.62,
  )
}
export function sacks(x: number, y: number, z: number) {
  bag(x + 0.34, y + 0.06, z, 0.28, 0.58, 1)
  bag(x - 0.26, y - 0.1, z, 0.3, 0.54, 4, tone.linen)
  // 倒れて口が開き、粉がこぼれた袋
  const u = x - 0.02,
    v = y - 0.34
  dye(
    Math.max(
      egg(u + 0.12, v, z - 0.15, 0.32, 0.19, 0.17) + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.07,
      -z,
    ),
    tone.hay,
    0.46,
    0.3,
  )
  dye(egg(u - 0.24, v, z - 0.13, 0.045, 0.1, 0.1), special.cut, 0)
  dye(
    egg(u - 0.4, v + 0.02, z, 0.22, 0.15, 0.07) + (cloud(x * 9, y * 9, 2) - 0.5) * 0.06,
    tone.linen,
    0.9,
    0.2,
  )
}
export function crateOpen(x: number, y: number, z: number) {
  const n = Math.floor(z / 0.17)
  const wall = Math.max(
    box(x, y, z - 0.25, 0.4, 0.32, 0.25),
    -box(x, y, z - 0.32, 0.355, 0.275, 0.28),
  )
  const gone = n === 2 && y > 0.25 && x > -0.1
  if (!gone)
    put(
      wall,
      stuff.plank,
      x + y,
      z,
      z - n * 0.17 < cell ? -1 : 0.4 + chance(n, y > 0.2 ? 1 : 2, 6) * 0.6,
    )
  put(
    Math.max(box(Math.abs(x) - 0.38, Math.abs(y) - 0.3, z - 0.24, 0.04, 0.04, 0.24)),
    stuff.timber,
    z,
    x,
    1,
  )
  put(
    Math.max(
      egg(x, y, z - 0.1, 0.4, 0.3, 0.2) + (cloud(x * 8, y * 8, z * 8) - 0.5) * 0.12,
      Math.abs(x) - 0.36,
      Math.abs(y) - 0.28,
    ),
    stuff.thatch,
    x + y,
    x - y,
    0.7,
  )
  // こじ開けた蓋を立てかける
  const q = y - 0.45 + z * 0.24
  put(
    Math.max(Math.abs(q) * 0.97 - 0.042, Math.abs(x + 0.1) - 0.38, Math.abs(z - 0.32) - 0.32),
    stuff.plank,
    z,
    x,
    fract((x + 0.48) / 0.19) < 0.22 ? -1 : 0.9,
  )
}
export function basket(x: number, y: number, z: number) {
  const l = Math.hypot(x, y * 1.1),
    a = Math.atan2(y, x),
    r = 0.21 + z * 0.2 - Math.max(0, z - 0.22) * 0.2,
    k = Math.floor(z / 0.0625)
  const w = Math.sin(a * 9 + (k & 1) * Math.PI)
  const d = Math.max(
    l - r,
    z - 0.27 - (a > 0.4 && a < 1.3 ? -0.05 : 0),
    -z,
    Math.min(r - 0.045 - l, z - 0.05),
  )
  dye(d * 0.9, tone.hay, 0.46 + w * 0.14, 0.12)
  dye(Math.max(Math.abs(l - r) - 0.034, Math.abs(z - 0.27) - 0.026), tone.hay, 0.72)
  // 片側へ倒れた持ち手
  dye(
    Math.max(
      Math.abs(Math.hypot(x, z - 0.24 + y * 0.3) - 0.23) - 0.028,
      Math.abs(y + (z - 0.24) * 0.3) - 0.03,
      0.26 - z,
    ),
    tone.hay,
    0.66,
  )
  dye(
    egg(x, y, z - 0.12, 0.18, 0.16, 0.07) + (cloud(x * 8, y * 8, z * 8) - 0.5) * 0.08,
    tone.linen,
    0.5,
    0.4,
  )
}
export function hayBale(x: number, y: number, z: number) {
  const puff = (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.12
  const cinch = 0.05 * (Math.exp(-((x + 0.24) ** 2) / 0.003) + Math.exp(-((x - 0.26) ** 2) / 0.003))
  const d = slab(x, y, z - 0.25 - x * 0.03, 0.54, 0.3, 0.26, 0.09) + puff + cinch
  put(Math.max(d, -z), stuff.thatch, x + z * 0.4, y + z, 0.8)
  for (const s of [-0.24, 0.26])
    put(
      Math.max(
        Math.abs(slab(x, y, z - 0.25, 0.54, 0.27, 0.23, 0.09)) - 0.026,
        Math.abs(x - s) - 0.024,
      ),
      stuff.rope,
      y + z,
      0,
    )
  put(
    Math.max(egg(x - 0.5, y - 0.3, z, 0.3, 0.2, 0.08) + (cloud(x * 9, y * 9, 4) - 0.5) * 0.12, -z),
    stuff.thatch,
    x - y,
    y,
    0.7,
  )
}
export function hayStack(x: number, y: number, z: number) {
  const a = Math.atan2(y, x),
    l = Math.hypot(x * 0.94, y)
  const r = 1.05 * Math.sqrt(Math.max(0, 1 - z / 2.05)) + 0.1 * Math.sin(a * 3 + 1) * (1 - z / 2.1)
  const rough = (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.22
  // 手前の角は刃物で段に切り取られ、切り口が平らに揃う。
  const step = z > 0.95 ? 0.1 : z > 0.45 ? 0.42 : 1.4
  const cut =
    Math.min(x * 0.9 - 0.1, y * 0.5 + x * 0.4 - step) + (cloud(x * 4, y * 4, z * 1.5) - 0.5) * 0.08
  const d = Math.max((l - r) * 0.7 + rough, cut * 0.7, -z)
  put(d, stuff.thatch, z, a * l, cut > -0.06 && z > 0.45 ? 1 : 0.7)
  put(
    egg(x - 0.62, y - 0.75, z, 0.42, 0.3, 0.12) + (cloud(x * 7, y * 7, 4) - 0.5) * 0.14,
    stuff.thatch,
    x - y,
    y,
    0.6,
  )
  put(rod(x, y, z, [0, 0, 0.5], [0.06, 0, 2.3], 0.05), stuff.bark, z, x)
}
const billet = (u: number, a: number, r: number, end: number, seed: number) => {
  // 割った薪。木口を明るく見せる。
  const d = Math.max(r - 0.075 - 0.02 * chance(seed, 2, 2), Math.abs(u) - end)
  if (end - Math.abs(u) < cell) dye(d, tone.hay, 0.5 - r * 2.4 + chance(seed, 1, 1) * 0.2, 0.06)
  else dye(d, tone.drift, 0.56 + 0.1 * Math.sin(a * 5) + chance(seed, 3, 1) * 0.16, 0.2)
}
export function woodpile(x: number, y: number, z: number) {
  // 杭の間に積んだ薪。右は使われて低い。
  const p = 0.165,
    row = Math.floor((z - 0.02) / (p * 0.88))
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const r = row + j,
        s = r & 1 ? p / 2 : 0,
        c = Math.floor((x + s) / p) + i,
        cx = (c + 0.5) * p - s,
        cz = (r + 0.5) * p * 0.88 + 0.02
      if (r < 0 || Math.abs(cx) > 0.72 || cz > 0.86 - Math.max(0, cx - 0.05) * 0.8) continue
      const h = chance(c, r, 9)
      billet(
        y - (h - 0.5) * 0.1,
        Math.atan2(z - cz, x - cx),
        Math.hypot(x - cx, z - cz),
        0.26,
        c * 13 + r,
      )
    }
  for (const s of [-0.8, 0.8])
    put(
      rod(x, y, z, [s, 0.05, 0], [s * 1.04, 0.05, s < 0 ? 1.05 : 0.86], 0.045),
      stuff.timber,
      z,
      x,
      1,
    )
  put(rod(x, y, z, [0.3, 0.48, 0.07], [0.72, 0.36, 0.07], 0.07), stuff.bark, x, y)
}
export function chopBlock(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  const d = Math.max(
    l - 0.28 - 0.03 * Math.sin(a * 4) - Math.max(0, 0.12 - z) * 0.4,
    z - 0.4 + x * 0.05,
    -z,
  )
  if (z > 0.36 - x * 0.05)
    dye(
      d,
      tone.hay,
      0.5 + 0.14 * Math.sin(l * 66) - (Math.abs(x * 0.6 + y) < 0.024 ? 0.3 : 0),
      0.12,
    )
  else put(d, stuff.bark, z, a * 0.3)
  // 食い込んだ斧。柄は折れて、頭だけが残っている。持って行ける道具に見せない。
  put(
    Math.max(
      rod(x, y, z, [0.02, 0, 0.5], [-0.14, 0.04, 0.6], 0.03),
      -x - 0.1 + 0.05 * Math.sin(y * 90 + z * 40),
    ),
    stuff.wood,
    x,
    z,
    1,
  )
  dye(box(...bent(x - 0.05, y), z - 0.45, 0.05, 0.034, 0.1), tone.iron, 0.75, 0.2)
  for (const [u, v, w] of [
    [0.36, 0.26, 0.4],
    [0.4, -0.12, 1.3],
    [-0.24, 0.42, 2.2],
  ] as const)
    dye(
      rod(x, y, z, [u, v, 0.045], [u + Math.cos(w) * 0.24, v + Math.sin(w) * 0.24, 0.05], 0.055),
      Math.abs(z - 0.08) < 0.03 ? tone.hay : tone.drift,
      0.6,
      0.2,
    )
}
export function ropeCoil(x: number, y: number, z: number) {
  const l = Math.hypot(x, y * 1.06),
    a = Math.atan2(y, x)
  for (let i = 0; i < 3; i++) {
    const r = 0.24 - 0.012 * i,
      q = z - 0.045 - i * 0.072 - 0.012 * Math.sin(a + i * 2)
    put(Math.hypot(l - r - 0.012 * Math.sin(a * 2 + i), q) - 0.05, stuff.rope, a * 0.24, q * 0.5)
  }
  put(rod(x, y, z, [0.22, 0.08, 0.05], [0.42, 0.22, 0.035], 0.036), stuff.rope, x, y)
}

// 外と家畜
export function scarecrow(x: number, y: number, z: number) {
  const q = x - (z - 0.8) * 0.06
  put(rod(x, y, z, [0, 0, -0.1], [0.06, 0, 1.8], 0.045), stuff.bark, z, x)
  put(rod(q, y, z, [-0.72, 0, 1.36], [0.7, 0, 1.24], 0.036), stuff.bark, x, z)
  // 上着の裾は裂け、片袖は垂れる。
  const hem = 0.42 + 0.24 * cloud(x * 7, y * 7, 3)
  const coat = Math.max(egg(q, y, z - 0.98, 0.22 + (1.4 - z) * 0.05, 0.14, 0.66), hem - z, z - 1.42)
  const sleeve = rod(q, y, z, [-0.1, 0, 1.32], [-0.56, 0, 1.33], 0.1, 0.085)
  dye(
    Math.min(
      coat,
      sleeve,
      Math.max(rod(q, y, z, [0.1, 0, 1.3], [0.42, 0.02, 1.26], 0.1, 0.09)),
      rod(q, y, z, [0.42, 0.02, 1.24], [0.46, 0.03, 0.9], 0.07, 0.05),
    ),
    tone.drift,
    0.44 + 0.08 * Math.sin(x * 26),
    0.3,
  )
  put(
    rod(q, y, z, [-0.58, 0, 1.34], [-0.74, 0, 1.3], 0.05, 0.085) +
      (cloud(x * 14, y * 14, z * 14) - 0.5) * 0.06,
    stuff.thatch,
    x,
    z,
    0.9,
  )
  put(
    egg(q, y, z - 0.68, 0.14, 0.1, 0.13) + (cloud(x * 14, y * 14, z * 14) - 0.5) * 0.1,
    stuff.thatch,
    z,
    x,
    0.8,
  )
  dye(rod(q, y, z, [-0.1, 0.08, 1.42], [0.12, 0.13, 1.06], 0.05, 0.034), tone.cloth, 0.5)
  // 袋の頭。縫った口と、潰れた帽子。
  const h = z - 1.58
  const face =
    y > 0.06 &&
    ((Math.abs(Math.abs(q) - 0.055) < 0.025 && Math.abs(h - 0.02) < 0.025) ||
      (Math.abs(q) < 0.075 && Math.abs(h + 0.075) < 0.022))
  dye(
    egg(q, y, h, 0.135, 0.125, 0.155) + (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.04,
    face ? special.cut : tone.linen,
    0.7,
    0.2,
  )
  const l = Math.hypot(q, y)
  dye(Math.max(Math.abs(h - 0.1 + q * 0.12) - 0.042, l - 0.25), tone.timber, 0.24, 0.3)
  dye(
    Math.max(l - 0.135 + Math.max(0, h - 0.1) * 0.35, Math.abs(h - 0.18 + q * 0.12) - 0.09),
    tone.timber,
    0.3,
    0.3,
  )
}
export function beehive(x: number, y: number, z: number) {
  // 藁を巻いた巣箱を台に載せる。
  put(
    box(x, y, z - 0.42, 0.36, 0.3, 0.042),
    stuff.plank,
    x,
    y,
    fract((y + 0.3) / 0.2) < 0.22 ? -1 : 0.6,
  )
  legs(x, y, z, 0.28, 0.22, 0.4, 0.045)
  const q = z - 0.45,
    l = Math.hypot(x - q * 0.06, y),
    k = q / 0.0835
  const r = 0.28 * Math.sqrt(Math.max(0, 1 - (Math.max(0, q) / 0.56) ** 2.4))
  dye(
    Math.max(l - r - 0.018 * Math.sin(k * TAU), -q, q - 0.56) * 0.8,
    tone.hay,
    0.3 + 0.36 * Math.max(0, Math.sin(k * TAU)) + (q < 0.1 ? -0.06 : 0),
    0.16,
  )
  dye(egg(x, y - 0.27, q - 0.07, 0.07, 0.08, 0.05), special.cut, 0)
  dye(
    egg(x - 0.05, y - 0.22, q - 0.32, 0.12, 0.09, 0.14) + (cloud(x * 8, y * 8, z * 8) - 0.5) * 0.1,
    tone.wax,
    0.42,
    0.4,
  )
}
const hutch = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  eave: number,
  rise: number,
  seed: number,
) => {
  // 妻を +y へ向けた小屋。
  const roof = z - eave - rise + Math.abs(x) * (rise / a) + 0.03 * Math.cos(y * 3)
  const inside = Math.max(Math.abs(x) - a + 0.045, Math.abs(y) - b + 0.045, roof + 0.05)
  const n = Math.floor((Math.abs(y) > b - 0.05 ? x : y) / 0.17)
  put(
    Math.max(Math.abs(x) - a, Math.abs(y) - b, roof * 0.8, -z, -inside),
    stuff.plank,
    z,
    x,
    fract((Math.abs(y) > b - 0.05 ? x : y) / 0.17) < 0.24 ? -1 : 0.2 + chance(n, seed, 2) * 0.6,
  )
  const m = Math.floor((y + 1) / 0.2)
  put(
    Math.max(
      Math.abs(roof - 0.02) * 0.8 - 0.036,
      Math.abs(x) - a - 0.1,
      Math.abs(y) - b - 0.09,
      m === 6 && x > 0.12 ? 0.04 : -1,
    ),
    stuff.plank,
    x,
    y,
    fract((y + 1) / 0.2) < 0.21 ? -1 : 0.3 + chance(m, seed, 8) * 0.7,
  )
}
export function henhouse(x: number, y: number, z: number) {
  // 杭で持ち上げた鶏小屋。口は +y、渡し板が下りる。
  const q = z - 0.4
  const hole = Math.max(Math.abs(x - 0.12) - 0.13, Math.abs(q - 0.2) - 0.17, 0.3 - y)
  if (hole > 0) hutch(x, y, q, 0.52, 0.45, 0.5, 0.34, 3)
  else dye(Math.max(Math.abs(y - 0.36) - 0.03), special.cut, 0)
  legs(x, y, z, 0.42, 0.36, 0.42, 0.045)
  put(
    Math.max(
      Math.abs((y - 0.46) * 0.56 + (z - 0.4) * 0.83) - 0.042,
      Math.abs(x - 0.12) - 0.12,
      Math.abs(z - 0.2) - 0.22,
    ),
    stuff.plank,
    y,
    x,
    fract(z / 0.1) < 0.4 ? 0 : 1,
  )
  put(
    egg(x - 0.14, y - 0.5, z - 0.38, 0.14, 0.08, 0.04) +
      (cloud(x * 14, y * 14, z * 14) - 0.5) * 0.07,
    stuff.thatch,
    x,
    y,
    0.8,
  )
}
export function kennel(x: number, y: number, z: number) {
  const hole = Math.max(z > 0.3 ? Math.hypot(x, z - 0.3) - 0.17 : Math.abs(x) - 0.17, 0.3 - y)
  if (hole > 0) hutch(x, y, z, 0.42, 0.48, 0.46, 0.32, 8)
  else dye(Math.abs(y - 0.36) - 0.03, special.cut, 0)
  put(
    Math.max(egg(x, y - 0.52, z, 0.26, 0.24, 0.06) + (cloud(x * 9, y * 9, 1) - 0.5) * 0.1, -z),
    stuff.thatch,
    x,
    y,
    0.4,
  )
  // 入口に残った骨と、柱の鎖
  dye(rod(x, y, z, [-0.36, 0.62, 0.035], [-0.16, 0.7, 0.035], 0.032), tone.bone, 0.85)
  put(rod(x, y, z, [0.36, 0.5, 0.3], [0.4, 0.62, 0.03], 0.03), stuff.iron, 0, 0, 0.8)
  put(
    rod(x, y, z, [0.4, 0.62, 0.03], [0.24, 0.78, 0.03], 0.034),
    stuff.iron,
    0,
    0,
    fract(x / 0.08) < 0.5 ? 0.2 : 1,
  )
}
const wheelAt = (x: number, y: number, z: number, r: number) => {
  const l = Math.hypot(x, z),
    a = Math.atan2(z, x)
  put(Math.max(Math.abs(l - r + 0.045) - 0.05, Math.abs(y) - 0.045), stuff.wood, a, l, 0.3)
  put(Math.max(Math.abs(l - r) - 0.022, Math.abs(y) - 0.04), stuff.iron, 0, 0, 0.3)
  put(Math.max(spokes(l, a, 6, 0.042), l - r, Math.abs(y) - 0.034), stuff.wood, l, a, 0.6)
  put(Math.max(l - 0.075, Math.abs(y) - 0.075), stuff.timber, a, l, 1)
}
export function handcart(x: number, y: number, z: number) {
  // 引く柄は +x。止めた時は支え棒で水平を保つ。
  const n = Math.floor((x + 0.7) / 0.2)
  put(
    box(x, y, z - 0.52, 0.66, 0.4, 0.042),
    stuff.plank,
    y,
    x,
    x + 0.7 - n * 0.2 < cell ? -1 : 0.3 + chance(n, 4, 7) * 0.6,
  )
  const rail = Math.max(
    box(x, y, z - 0.68, 0.68, 0.43, 0.16),
    -box(x, y, z - 0.7, 0.63, 0.385, 0.3),
  )
  // 後ろのあおりは外れ、側板の1枚は新しい板で継いである。
  if (!(x < -0.6 && Math.abs(y) < 0.37))
    put(
      rail,
      stuff.plank,
      x + y,
      z,
      z > 0.66 && z < 0.7 ? -1 : y > 0.3 && x > 0 && z > 0.7 ? 1 : 0.35,
    )
  for (const s of [-0.42, 0.42]) {
    put(rod(x, y, z, [-0.66, s, 0.48], [0.8, s, 0.5], 0.042), stuff.timber, x, y, 1)
    put(rod(x, y, z, [0.8, s, 0.5], [1.52, s * 0.8, 0.72], 0.038), stuff.timber, x, y, 1)
    wheelAt(x + 0.1, y - s * 1.24, z - 0.38, 0.38)
    put(box(x - 0.62, y - s, z - 0.72, 0.034, 0.034, 0.2), stuff.timber, z, x, 1)
  }
  put(rod(x, y, z, [1.5, -0.38, 0.72], [1.5, 0.38, 0.72], 0.036), stuff.wood, y, x, 1)
  put(Math.max(Math.hypot(x - 1.5, z - 0.72) - 0.05, Math.abs(y - 0.08) - 0.14), stuff.rope, y, 0)
  put(rod(x, y, z, [-0.1, -0.58, 0.38], [-0.1, 0.58, 0.38], 0.04), stuff.iron, 0, 0, 0.4)
  put(rod(x, y, z, [0.74, 0.2, 0.48], [0.82, 0.2, 0], 0.034), stuff.timber, z, x, 1)
  // 縁に掛けた縄
  put(
    Math.max(Math.abs(Math.hypot(x - 0.3, z - 0.72) - 0.1) - 0.034, Math.abs(y - 0.46) - 0.034),
    stuff.rope,
    Math.atan2(z - 0.72, x - 0.3) * 0.1,
    0,
  )
}
export function boat(x: number, y: number, z: number) {
  // 舳先は +x。板を重ね張りにし、舷の高さは前後で反る。
  const t = x / 1.8,
    sheer = 0.44 + 0.16 * t * t + (t > 0 ? 0.1 * t : 0),
    keel = t > 0.4 ? (t - 0.4) ** 2 * 0.9 : 0
  const w = 0.6 * Math.sqrt(Math.max(0, 1 - Math.max(0, t) ** 2.4)) * (t < 0 ? 1 - 0.24 * t * t : 1)
  const h = Math.min(1, Math.max(0, (z - keel) / Math.max(sheer - keel, 0.05))),
    half = w * (0.78 + 0.22 * Math.sqrt(h))
  const strake = z - keel,
    row = Math.floor(strake / 0.167),
    lap = 0.014 * (1 - fract(strake / 0.167)) * (t > 0.6 ? 0 : 1),
    seam = Math.abs(y) > half - 0.01 && strake > 0.05 && fract(strake / 0.167) < 0.25
  const out = Math.max(Math.abs(y) - half - lap, -x - 1.7, x - 1.8, keel - z, z - sheer)
  const inn = Math.max(Math.abs(y) - half + 0.09, -x - 1.65, keel + 0.06 - z)
  put(
    Math.max(out, -inn) * 0.75,
    stuff.plank,
    x,
    z,
    seam ? 0 : 0.5 + 0.5 * chance(row, y > 0 ? 1 : 2, 4),
  )
  put(
    Math.max(
      Math.abs(Math.abs(y) - half - 0.005) - 0.045,
      Math.abs(z - sheer) - 0.042,
      -x - 1.72,
      x - 1.78,
    ) * 0.8,
    stuff.timber,
    x,
    y,
    1,
  )
  put(rod(x, y, z, [1.72, 0, 0.42], [1.86, 0, 0.86], 0.05), stuff.timber, z, x, 1)
  for (const s of [-1.0, 0.0, 0.85])
    put(
      Math.max(
        box(x - s, y, z - 0.36 - (s > 0.5 ? 0.06 : 0), 0.12, 0.7, 0.042),
        Math.abs(y) - half + 0.02,
      ),
      stuff.wood,
      y,
      x,
      0.8,
    )
  // 底に溜まった水と、丸めた綱
  dye(Math.max(Math.abs(z - 0.1) - 0.042, inn, x - 0.8), special.water, 0)
  const l = Math.hypot(x - 1.3, y)
  put(Math.hypot(l - 0.12, z - 0.4) - 0.045, stuff.rope, Math.atan2(y, x - 1.3) * 0.12, 0)
  for (const s of [-0.34])
    put(
      Math.max(Math.hypot(Math.abs(y) - half, z - sheer - 0.07) - 0.034, Math.abs(x - s) - 0.07),
      stuff.iron,
      0,
      0,
      0.8,
    )
}
export function oar(x: number, y: number, z: number) {
  // 床に寝かせる。水かきは +x。
  put(rod(x, y, z, [-1.05, 0, 0.035], [0.6, 0.02, 0.05], 0.034), stuff.wood, x, y, 1)
  put(
    Math.max(
      slab(x - 0.8, y - 0.02, z - 0.045, 0.28, 0.08, 0.034, 0.02),
      x > 1.0 && y > 0.04 ? 0.04 : -1,
    ),
    stuff.plank,
    x,
    y,
    Math.abs(y - 0.02) < 0.022 ? 0.1 : 1,
  )
  put(Math.max(Math.hypot(y, z - 0.04) - 0.05, Math.abs(x + 0.4) - 0.08), stuff.rope, x, 0)
}

// 床に残った物
export function potShards(x: number, y: number, z: number) {
  // 底の残った壺の周りに、大きさの違う破片が片側へ飛んでいる。
  const l = Math.hypot(x + 0.14, y),
    a = Math.atan2(y, x + 0.14)
  dye(
    cup(l, z, 0.13 + z * 0.3, 0.12 + 0.07 * Math.sin(a * 2 + 1) + 0.03 * Math.sin(a * 7)),
    tone.clay,
    0.6,
    0.2,
  )
  for (let i = 0; i < 9; i++) {
    const r = 0.1 + 0.4 * chance(i, 1, 6),
      w = -0.6 + 1.7 * chance(i, 2, 6),
      s = 0.095 - r * 0.09,
      c = Math.cos(i * 1.9),
      e = Math.sin(i * 1.9)
    const u = x - Math.cos(w) * r,
      v = y - Math.sin(w) * r
    dye(
      Math.max(box(u * c + v * e, v * c - u * e, z - 0.03 - u * c * 0.35, s, s * 0.7, 0.024), -z),
      i % 3 ? tone.clay : tone.rust,
      0.5 + 0.3 * chance(i, 4, 6),
      0.06,
    )
  }
}
const jar = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  band: number,
  shade: number,
  gape = true,
) => {
  const l = Math.hypot(x, y),
    t = z / h,
    w =
      r * (0.62 + 0.42 * Math.sin(Math.min(1, Math.max(0, t)) * 2.7 + 0.25)) + (t > 0.92 ? 0.02 : 0)
  dye(
    Math.max(l - w, -z, z - h, gape ? Math.min(w - 0.045 - l, z - h + 0.1) : -1),
    band,
    shade + (Math.abs(t - 0.62) < 0.05 ? -0.2 : 0),
    0.24,
  )
}
export function pots(x: number, y: number, z: number) {
  jar(x + 0.2, y + 0.08, z, 0.22, 0.52, tone.clay, 0.56)
  jar(x - 0.22, y + 0.14, z, 0.17, 0.36, tone.pallor, 0.5, false)
  dye(Math.max(Math.hypot(x - 0.22, y + 0.14) - 0.14, Math.abs(z - 0.36) - 0.03), tone.linen, 0.6)
  // 横倒しの壺
  jar(z - 0.13, y - 0.24, -x + 0.24, 0.14, 0.32, tone.rust, 0.6)
}
export function bottles(x: number, y: number, z: number) {
  bottle(x + 0.16, y + 0.05, z, 0.062, 0.2, tone.ivy, 0.6)
  bottle(x + 0.02, y + 0.12, z, 0.055, 0.16, tone.rust, 0.5)
  bottle(x - 0.14, y + 0.06, z, 0.062, 0.24, tone.slate, 0.7)
  bottle(x - 0.04, y - 0.08, z, 0.055, 0.14, tone.ivy, 0.4)
  // 転がった瓶と、こぼれた跡
  bottle(z - 0.06, y - 0.2, x + 0.06, 0.06, 0.2, tone.verdigris, 0.7)
  dye(
    Math.max(
      Math.hypot((x - 0.28) * 0.8, y - 0.22) - 0.1 + (cloud(x * 9, y * 9, 1) - 0.5) * 0.1,
      Math.abs(z - 0.01) - 0.022,
    ),
    tone.gore,
    0.4,
  )
}
export const skullAt = (x: number, y: number, z: number, s = 1) => {
  // 顔は +y。
  if (Math.hypot(x, y, z) > 0.5 * s + 0.2) {
    put(Math.hypot(x, y, z) - 0.2 * s, stuff.bone, z, 1)
    return
  }
  const d = Math.min(
    egg(x, y + 0.02 * s, z - 0.12 * s, 0.1 * s, 0.125 * s, 0.1 * s),
    box(x, y - 0.075 * s, z - 0.045 * s, 0.055 * s, 0.05 * s, 0.045 * s),
  )
  const eye = Math.hypot(Math.abs(x) - 0.045 * s, y - 0.115 * s, z - 0.105 * s) - 0.034 * s
  if (eye < 0.012) dye(Math.max(d, -eye), special.cut, 0)
  else dye(Math.max(d, -eye), tone.bone, 0.74, 0.3)
}
export function bones(x: number, y: number, z: number) {
  // 胴の形を残して散った骨。
  for (let i = 0; i < 4; i++) {
    const u = x - (i - 1.5) * 0.12 + 0.02
    dye(
      Math.max(
        Math.hypot(Math.hypot(y * 0.8, z + 0.02) - 0.15 + Math.abs(i - 1) * 0.015, u + y * 0.12) -
          0.028,
        y > 0 && i === 2 ? 0.05 : -1,
      ),
      tone.bone,
      0.7,
      0.3,
    )
  }
  dye(rod(x, y, z, [-0.26, -0.01, 0.045], [0.26, 0.03, 0.045], 0.036), tone.bone, 0.56, 0.3)
  dye(rod(x, y, z, [0.34, -0.1, 0.035], [0.58, 0.14, 0.035], 0.034), tone.bone, 0.8)
  dye(egg(x - 0.6, y - 0.15, z - 0.04, 0.05, 0.05, 0.045), tone.bone, 0.8)
  dye(rod(x, y, z, [0.3, 0.3, 0.035], [0.02, 0.36, 0.035], 0.034), tone.bone, 0.64)
  dye(rod(x, y, z, [-0.1, -0.34, 0.035], [-0.36, -0.24, 0.035], 0.03), tone.bone, 0.6)
  skullAt(...rolled(x + 0.44, y - 0.04), z)
}
const rolled = spin(-0.7)
export function skulls(x: number, y: number, z: number) {
  skullAt(...spin1(x + 0.16, y - 0.02), z)
  skullAt(...spin2(x - 0.12, y - 0.08), z)
  skullAt(...spin3(x + 0.02, y + 0.2), z)
  skullAt(...spin4(x - 0.26, y + 0.12), z, 0.9)
  skullAt(...spin2(x + 0.02, y + 0.02), z - 0.18)
  dye(egg(x, y, z, 0.4, 0.3, 0.05) + (cloud(x * 6, y * 6, 1) - 0.5) * 0.08, tone.earth, 0.4, 0.3)
}
const spin1 = spin(0.3),
  spin2 = spin(-0.35),
  spin3 = spin(2.4),
  spin4 = spin(-1.2)
export function bookPile(x: number, y: number, z: number) {
  for (const [i, [u, v, turn, band, h]] of heapOf.entries()) {
    const [a, b] = turn(x - u, y - v),
      q = z - 0.042 - i * 0.0834
    if (i > 4) break
    // 表紙は上の1段と背、残りの側面は紙。
    const page = q < 0.002 && (a > 0.105 || Math.abs(b) > 0.07)
    dye(box(a, b, q, 0.15, 0.11, 0.0415), page ? tone.linen : band, page ? 0.72 : h, 0.08)
  }
  // 開いたまま落ちた本
  const [a, b] = spin1(x - 0.38, y - 0.14)
  const leafed = 0.05 + 0.03 * Math.cos((Math.abs(a) - 0.09) * 14)
  dye(
    Math.max(z - leafed, -z, Math.abs(a) - 0.18, Math.abs(b) - 0.12),
    tone.linen,
    Math.abs(a) < 0.022 ? 0.3 : a > 0.04 && Math.abs(b) < 0.07 && a < 0.14 ? 0.5 : 0.84,
    0.08,
  )
  dye(Math.max(z - 0.03, -z, Math.abs(a) - 0.21, Math.abs(b) - 0.145), tone.timber, 0.6)
}
const heapOf = [
  [-0.1, 0, spin(0.1), tone.timber, 0.6],
  [-0.08, 0.02, spin(0.5), tone.verdigris, 0.5],
  [-0.12, -0.01, spin(-0.25), tone.cloth, 0.32],
  [-0.09, 0.01, spin(0.9), tone.hay, 0.5],
] as const
