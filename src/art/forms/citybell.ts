import { cloud, fract } from '../grain.ts'
import { wrap, type Parts, type Solid } from '../part.ts'
import { box, egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { beam, type Shape } from './city.ts'
import { bell } from './cityadd.ts'

// 鐘楼の中の大鐘。太い枠に、一本の綱だけで吊られている。
const frame: Shape = (x, y, z) => {
  for (const e of [-2.1, 2.1]) {
    for (const f of [-1.15, 1.15]) {
      beam(x, y, z, [e, f, -0.3], [e * 0.92, f * 0.42, 4.5], 0.16, e + f)
      put(box(x - e, y - f, z - 0.02, 0.27, 0.27, 0.16), stuff.iron, 0, 0, 0.5)
    }
    beam(x, y, z, [e * 0.97, -0.85, 1.3], [e * 0.97, 0.85, 1.3], 0.1, e)
  }
  beam(x, y, z, [-2.35, 0, 4.55], [2.35, 0, 4.55], 0.22, 7)
  // 綱を巻く胴と、留め金。
  put(Math.max(Math.hypot(y, z - 1.3) - 0.24, Math.abs(x - 1.98) - 0.24), stuff.rope, x * 9, 0, 0.5)
  for (const e of [-0.27, 0.27])
    put(Math.max(Math.hypot(y, z - 1.3) - 0.34, Math.abs(x - 1.98 - e) - 0.035), stuff.iron)
}
const twist = (d: number, along: number) =>
  put(d + (fract(along / 0.17) < 0.45 ? 0.022 : 0), stuff.rope, along, 0, 0.6)
const hung: Shape = (x, y, z) => {
  frame(x, y, z)
  const l = Math.hypot(x, y)
  bell(x, y, z - 1.55, 1.2, tone.verdigris)
  // 縁に固まった神の血と、舌。
  if (l < 1.5 && z < 2) {
    const drip = 0.3 * Math.max(0, cloud(x * 3, y * 3, 5) - 0.45)
    put(Math.max(Math.abs(l - 1.13) - 0.09, Math.abs(z - 1.55) - 0.05 - drip), stuff.gore)
    put(rod(x, y, z, [0, 0, 1.35], [0, 0, 3.2], 0.05), stuff.iron)
    put(egg(x, y, z - 1.4, 0.17, 0.17, 0.22), stuff.iron, 0, 0, 0.7)
  }
  twist(rod(x, y, z, [0, 0, 4.05], [0, 0, 4.4], 0.09), z)
  twist(rod(x, y, z, [0.1, 0, 4.72], [1.98, 0, 4.72], 0.07), x)
  twist(rod(x, y, z, [2.02, 0.1, 4.7], [2, 0.14, 1.4], 0.07), z)
}
// 落ちた後。鐘は床板を割って傾き、切れた綱が垂れる。
const dropped: Shape = (x, y, z) => {
  frame(x, y, z)
  const a = 0.42,
    c = Math.cos(a),
    n = Math.sin(a),
    u = x * c + z * n,
    w = z * c - x * n
  bell(u, y, w + 0.28, 1.2, tone.verdigris)
  for (let i = 0; i < 9; i++) {
    const t = i * 0.7 + 0.2,
      r = 1.25 + 0.2 * fract(i * 0.37)
    beam(
      x,
      y,
      z,
      [Math.cos(t) * r, Math.sin(t) * r * 0.9, -0.1],
      [Math.cos(t + 0.2) * (r + 0.35), Math.sin(t + 0.2) * (r + 0.1), 0.35 + 0.3 * fract(i * 0.61)],
      0.055,
      i,
    )
  }
  twist(rod(x, y, z, [2.02, 0.1, 4.7], [1.6, 0.3, 3.3], 0.07), z)
  twist(rod(x, y, z, [1.95, 0.2, 1.3], [1.3, 0.8, 0.08], 0.07), x)
}
const legs: readonly Solid[] = [
  { x: -2.05, y: 0, w: 0.4, d: 2.5, z0: 0, z1: 3, look: false, stuff: 'wood' },
  { x: 2.05, y: 0, w: 0.5, d: 2.5, z0: 0, z1: 3, look: false, stuff: 'wood' },
]
export const bells: Parts = {
  bellGreat: {
    lo: [-2.5, -1.5, -0.5],
    hi: [2.5, 1.5, 4.9],
    form: wrap(hung),
    growth: { moss: 0.12, seed: 81 },
    solids: legs,
  },
  bellGreatFallen: {
    lo: [-2.5, -1.9, -0.6],
    hi: [2.5, 1.9, 4.9],
    form: wrap(dropped),
    growth: { moss: 0.12, seed: 81 },
    solids: [...legs, { x: 0, y: 0, w: 2.2, d: 2.2, z0: 0, z1: 1.6, stuff: 'metal' }],
  },
}
