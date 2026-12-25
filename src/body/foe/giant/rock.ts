import type { Field } from '../../core/sculpt.ts'

// 割れた岩の面。升ごとの番号と、割れ目までの距離を返す。
export type Plate = { id: number; edge: number }
const roll = (x: number, y: number, z: number, s: number) => {
  let h =
    Math.imul(x, 0x1f1f1f1f) ^
    Math.imul(y, 0x5bd1e995) ^
    Math.imul(z, 0x27d4eb2d) ^
    Math.imul(s, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
const fract = (v: number) => v - Math.floor(v)
export function plates(x: number, y: number, z: number, size: number, seed: number, out: Plate) {
  const p = x / size + 64.5,
    q = y / size + 64.5,
    r = z / size + 64.5
  const i = Math.floor(p),
    j = Math.floor(q),
    k = Math.floor(r)
  let first = 1e9,
    second = 1e9
  for (let n = 0; n < 8; n++) {
    const a = i + (n & 1),
      b = j + ((n >> 1) & 1),
      c = k + (n >> 2)
    const h = roll(a, b, c, seed)
    const u = p - a - (h - 0.5) * 0.7,
      v = q - b - (fract(h * 251) - 0.5) * 0.7,
      w = r - c - (fract(h * 6007) - 0.5) * 0.7
    const far = u * u + v * v + w * w
    if (far < first) {
      second = first
      first = far
      out.id = h
    } else if (far < second) second = far
  }
  out.edge = (Math.sqrt(second) - Math.sqrt(first)) * size * 0.5
}
// 形の表面を割れた岩に変える。plate には直前に調べた点の面が残り、続けて呼ばれる色の式で使う。
export function crag(field: Field, size: number, seed: number, rough = 0.03, groove = 0.02) {
  const plate: Plate = { id: 0, edge: 1 }
  const rock: Field = (x, y, z) => {
    const d = field(x, y, z)
    if (d > rough * 2 || d < -rough * 3 - groove) {
      plate.edge = 1
      return d
    }
    plates(x, y, z, size, seed, plate)
    const cut = Math.max(0, 1 - plate.edge / groove)
    return d + (plate.id - 0.5) * rough + cut * groove
  }
  return { rock, plate }
}
