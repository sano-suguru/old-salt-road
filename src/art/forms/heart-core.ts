import { chance, cloud, fract, step } from '../grain.ts'
import { type Part, type Solid, wrap } from '../part.ts'
import { egg, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import { type P, TAU } from './fortress-skin.ts'
import { D } from './fortress.ts'
import { gold, pipe, sinew } from './heart-flesh.ts'

// 心臓。高さ約11 m。広間の中央に立ち、根のような血管で床をつかむ。
const trunk: P[] = [
  [0.7, 0.3, 7.6],
  [0.9, 0.1, 9.3],
  [0.1, -0.2, 10.3],
  [-1.6, -0.5, 10.1],
  [-2.6, -0.8, 8.9],
]
const second: P[] = [
  [-0.9, 1.2, 7.8],
  [-0.9, 1.4, 9.2],
  [0.6, 1.6, 10],
  [2.4, 1.3, 9.6],
]
const vena: P[] = [
  [2.4, -1.2, 7],
  [2.5, -1.4, 9.2],
  [2.3, -1.3, 10.7],
]
const roots = Array.from({ length: 13 }, (_, i) => {
  const a = (i / 13) * TAU + chance(i, 1, 4) * 0.35,
    c = Math.cos(a),
    s = Math.sin(a),
    big = 0.3 + 0.42 * chance(i, 5, 4),
    r = 3.7 + 1.3 * chance(i, 2, 4),
    bend = (chance(i, 6, 4) - 0.5) * 1.6
  const path: P[] = [
    [c * 1.5 - 0.6, s * 1.5 + 0.4, 2.7 + 0.8 * chance(i, 3, 4)],
    [c * 2.2 - 0.5, s * 2.2 + 0.3, 1.25],
    [c * 2.9 - 0.2, s * 2.9 + 0.1, 0.42],
    [c * r - s * bend, s * r + c * bend, -0.2],
  ]
  return { path, big }
})
// 楔が抜けた四つの傷。
const wounds = [
  [-0.3, 3.1, 0.55],
  [1.4, 5.9, 0.48],
  [2.9, 3.6, 0.5],
  [-2, 6, 0.46],
] as const
// 胴の形だけの距離。尖った先を左下へ向けて傾く。
function hull(x: number, y: number, z: number) {
  const h = z - 5,
    p = x + h * -0.2,
    q = y + h * 0.1
  let d = egg(p + 0.25, q, h - 0.2, 3.2, 3, 4.5)
  d = melt(d, egg(p - 1.6, q - 0.8, h - 0.9, 2.4, 2.4, 3.3), 0.8)
  const ear = Math.min(
    egg(x + 2.3, y + 0.4, z - 8, 1.75, 1.6, 1.35),
    egg(x - 2.55, y - 0.3, z - 8.1, 1.6, 1.8, 1.25),
  )
  return melt(d, ear, 0.5)
}
// 中心軸から見た向き a と高さ z にある、胴の表面の点。out は浮かせる量。
function skinAt(a: number, z: number, out = 0): P {
  const cx = (z - 5) * 0.2,
    cy = (5 - z) * 0.1,
    c = Math.cos(a),
    s = Math.sin(a)
  let r = 6
  for (let i = 0; i < 40; i++) {
    const d = hull(cx + c * r, cy + s * r, z)
    if (d < 0.01) break
    r -= d * 0.7
  }
  return [cx + c * (r + out), cy + s * (r + out), z]
}
type Tube = { path: P[]; r: number; end: number; at: P; far: number }
const tubeOf = (path: P[], r: number, end: number): Tube => {
  const at = path[path.length >> 1]!
  return {
    path,
    r,
    end,
    at,
    far: Math.max(...path.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]))),
  }
}
// 胴を這う金の管。幹から左右へ枝を出し、先ほど細くする。
const coronary: Tube[] = []
for (const [i, [a, top, bottom, lean]] of (
  [
    [0.95, 8.3, 1.4, -0.5],
    [2.35, 8.2, 2, 0.45],
    [3.5, 8.6, 2.2, 0.3],
    [4.6, 8.4, 1.8, 0.5],
    [5.95, 8.6, 2, -0.4],
  ] as const
).entries()) {
  const at = (k: number): readonly [number, number] => [
    a + lean * k + 0.13 * Math.sin(k * 7 + i * 2),
    top + (bottom - top) * k,
  ]
  coronary.push(
    tubeOf(
      Array.from({ length: 12 }, (_, n) => skinAt(...at(n / 11), 0.03)),
      0.15,
      0.05,
    ),
  )
  for (let b = 0; b < 8; b++) {
    const k = 0.06 + b * 0.115 + 0.05 * chance(b, i, 3),
      [a0, z0] = at(k),
      side = b & 1 ? 1 : -1,
      long = 0.5 + 0.34 * chance(b, i, 5) - k * 0.15
    coronary.push(
      tubeOf(
        Array.from({ length: 6 }, (_, n) => {
          const t = n / 5
          return skinAt(
            a0 + side * long * t,
            z0 - 1.3 * t ** 1.3 + 0.12 * Math.sin(t * 9 + b),
            0.01,
          )
        }),
        0.08 - k * 0.02,
        0.02,
      ),
    )
  }
}
// 胴に食い込んだ、古い籠の骨。背中から脇を抱え、先は肉に沈む。
const grip = [3.3, 4.5, 5.7].map((z, i) =>
  tubeOf(
    Array.from({ length: 8 }, (_, n) => {
      const t = n / 7
      return skinAt(
        -2.4 - i * 0.12 - t * (2 - i * 0.22),
        z + 1.1 * Math.sin(t * 2.4),
        0.16 - 0.34 * t ** 3,
      )
    }),
    0.25,
    0.09,
  ),
)
const reach = (list: readonly Tube[], x: number, y: number, z: number) => {
  let d = 1e9
  for (const t of list) {
    const far = Math.hypot(x - t.at[0], y - t.at[1], z - t.at[2]) - t.far - 0.2
    if (far > 0.4 || far > d) continue
    d = Math.min(d, pipe(x, y, z, t.path, t.r, t.end)[0])
  }
  return d
}
function heartForm(x: number, y: number, z: number) {
  if (z > 11.2 || Math.abs(x) > 6 || Math.abs(y) > 6) return
  let d = hull(x, y, z)
  // 床をつかむ根は、胴となめらかにつながる。
  let foot = 1e9,
    way = 0
  if (z < 4)
    for (const [i, { path, big }] of roots.entries()) {
      const c = path[1]!
      if (Math.hypot(x - c[0], y - c[1], z - c[2]) > 4) continue
      const [e, k] = pipe(x, y, z, path, big, big * 0.3)
      if (e < foot) {
        foot = e
        way = k * 5 + i
      }
    }
  const body = d
  d = melt(d, foot, 0.9)
  if (d < 0.7) {
    const h = z - 5,
      a = Math.atan2(y - (5 - z) * 0.1, x - (z - 5) * 0.2),
      r = Math.hypot(x, y)
    const near = body < 0.5 ? reach(coronary, x, y, z) : 9
    d += (cloud(x * 0.7, y * 0.7, z * 0.7) - 0.5) * 0.36
    let pit = 9
    for (const [t, high, size] of wounds) {
      const u = (a - t - Math.round((a - t) / TAU) * TAU) * r,
        v = z - high
      pit = Math.min(
        pit,
        Math.max(Math.abs(u), Math.abs(v) * 0.8, (Math.abs(u) + Math.abs(v)) * 0.68) - size,
      )
    }
    if (pit < 0.05) gold(d + 0.5 * step(0.05, -0.25, pit), -pit < 0.12 ? 0.06 : 0, 0.1)
    else {
      const deep = d - 0.16 * step(0.4, 0.08, pit),
        fat =
          near +
          0.9 * (0.62 - cloud(x * 0.6 + 2, y * 0.6, z * 0.6)) +
          0.16 * cloud(x * 2, y * 2, z * 2)
      if (near < 0.03) put(deep * 0.9, stuff.vein)
      // 管の両脇にだけ付く、淡い脂。
      else if (fat < 0.3)
        put(
          (deep - 0.06) * 0.9,
          stuff.tint,
          tone.bone,
          0.78 - near * 0.8 + 0.1 * cloud(x * 3, y * 3, z * 3),
          1,
        )
      else if (foot < body) sinew(deep, way, a * 3 + way * 0.2, 7, 0.3, false)
      else sinew(deep, h * 0.8 + a * 1.3, a * 2.1 - h * 0.55, 7, 0.46, false)
    }
    if (near < 0.3 && pit > 0.05) gold(near * 0.9, 0.35 * cloud(x * 2, y * 2, z * 2), 0.6)
  }
  if (body < 0.9) {
    const e = reach(grip, x, y, z)
    if (e < 0.5) put(e * 0.9, stuff.bone, z, 1)
  }
  // 太い血管。口は天井へ向けて開いている。
  for (const [i, path, big, end] of [
    [0, trunk, 0.95, 0.62],
    [1, second, 0.78, 0.5],
    [2, vena, 0.7, 0.62],
  ] as const) {
    if (z < 6.4) break
    const [e, k] = pipe(x, y, z, path, big, end)
    if (e > 0.7) continue
    const ring = 0.05 * Math.cos(k * path.length * 7 + z * 5 + x * 3)
    sinew(
      e + ring,
      (x + y) * 0.7 + z,
      Math.atan2(y - path[1]![1], x - path[1]![0]) * 1.1 + z * 0.4,
      9 + i,
      0.32,
    )
  }
  const cap = Math.hypot(x - 2.3, y + 1.3)
  if (z > 10 && cap < 1) put(Math.max(cap - 0.42, Math.abs(z - 10.95) - 0.2), stuff.vein)
}
// 心臓の四分の一。四つとも原点は心臓の中央の床で、同じ場所に同じ向きで重ねて置く。
// A が -x -y、B が +x -y、C が -x +y、D が +x +y。
export function heartMass(sx: -1 | 1, sy: -1 | 1): Part {
  const solids: Solid[] = []
  // 胴は床から先が浮くが、根の間へは入れない。
  for (const [x, y, w, d, z1] of [
    [1.6, 1.6, 3.2, 3.2, 9],
    [3.6, 0.9, 1, 1.8, 0.9],
    [0.9, 3.6, 1.8, 1, 0.9],
  ] as const)
    solids.push({ x: x * sx, y: y * sy, w, d, z0: -0.6, z1, stuff: 'flesh', look: z1 > 2 })
  return {
    lo: [sx < 0 ? -5.3 : 0, sy < 0 ? -5.3 : 0, -0.4],
    hi: [sx < 0 ? 0 : 5.3, sy < 0 ? 0 : 5.3, 11.2],
    form: wrap(heartForm),
    slack: 0.24,
    growth: { moss: 0 },
    solids,
    glows: [{ x: 2.6 * sx, y: 2.6 * sy, z: 4.2, kind: 'blood', power: 1.3, reach: 9, flame: 0 }],
  }
}

// 心臓を囲む骨の籠の1/8。原点は心臓の中央の床で、turn を45°ずつ変えて並べる。
// open は骨が外へ反って開いた姿。骨の間 (幅約1.5 m) を通れる。
export function cage(open: boolean): Part {
  const m = new Mason(open ? 271 : 269)
  const ribs = [-15, 0, 15]
  for (const [i, t] of ribs.entries()) {
    const c = Math.cos(t * D),
      s = Math.sin(t * D),
      at = (r: number, z: number, side = 0): P => [c * r - s * side, s * r + c * side, z],
      sway = (chance(i, 2, 7) - 0.5) * 0.5
    const path = open
      ? i === 1
        ? [at(9, -0.6), at(9.35, 1, 0.1), at(10, 2.3, 0.3)]
        : [
            at(9, -0.6),
            at(9.5, 1.6, sway * 0.5),
            at(10.3, 3.6, sway),
            at(11.6, 5.3, sway * 2),
            at(13, 6, sway * 3),
          ]
      : [
          at(9, -0.6),
          at(9.4, 1.8),
          at(9.35, 4, sway * 0.4),
          at(8.5, 6.2, sway),
          at(6.9, 8, sway * 0.6),
          at(5.2, 8.9),
        ]
    m.bone(path, 0.46 + 0.05 * i, open && i === 1 ? 0.36 : 0.16, { seed: i * 3 + (open ? 5 : 1) })
    m.block(c * 9.2, s * 9.2, 0.95, 0.9, -0.6, 3, { turn: t * D })
    // 骨の根元を包む肉。
    m.add([c * 9 - 1.1, s * 9 - 1.1, -0.4], [c * 9 + 1.2, s * 9 + 1.2, 1.3], (x, y, z) => {
      const p = x - c * 9.05,
        q = y - s * 9.05,
        a = Math.atan2(q, p)
      sinew(
        egg(p, q, z + 0.1, 0.92, 0.92, 0.85 + 0.35 * Math.sin(a * 3 + i)) +
          (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.16,
        z * 1.4,
        a * 0.7,
        i + 3,
        0.2,
      )
      const g = Math.abs(fract((a / TAU) * 3 + 0.2 + 0.12 * Math.sin(z * 4)) - 0.5) * 2
      if (g < 0.06) gold(egg(p, q, z + 0.1, 0.99, 0.99, 0.95 + 0.35 * Math.sin(a * 3 + i)), g, 0.09)
    })
  }
  if (open) {
    // 折れて落ちた骨と、切れた筋。
    m.bone(
      [
        [10.6, -0.7, 0.15],
        [11.4, 0.3, 0.4],
        [12.5, 0.9, 0.12],
      ],
      0.32,
      0.13,
      { seed: 9 },
    )
    m.add([8.6, -3, 0.4], [11, 3, 3.4], (x, y, z) => {
      for (const [i, t] of [-14, 14].entries()) {
        const c = Math.cos(t * D),
          s = Math.sin(t * D)
        const way = t < 0 ? 1 : -1
        sinew(
          rod(
            x,
            y,
            z,
            [c * 9.6, s * 9.6, 2.4],
            [c * 9.7 - s * way * 0.6, s * 9.7 + c * way * 0.6, 1.5],
            0.1,
            0.03,
          ),
          z,
          x + y,
          i,
          0.1,
        )
      }
    })
  } else {
    // 骨の間を塞ぐ、斜めに張った筋。
    m.add([7.6, -3.75, 0], [10, 3.75, 5.3], (x, y, z) => {
      const t = Math.atan2(y, x) / D,
        l = Math.hypot(x, y),
        r = 9.25 + 0.1 * Math.sin(z),
        off = l - r
      if (Math.abs(off) > 1 || Math.abs(t) > 23.2) return
      const end = (Math.abs(t) - 22.5) * D * 9
      const u = t * D * 9
      for (const [slope, step2, seed] of [
        [0.62, 1.15, 1],
        [-0.5, 1.5, 2],
      ] as const) {
        const k = (z - 0.5 - slope * u + 0.18 * Math.sin(u * 1.4 + seed)) / step2,
          n = Math.round(k),
          e = (k - n) * step2 * 0.86,
          id = chance(n, seed, 8)
        if (z > 4.6 - id || z < 0.1 || id < 0.12) continue
        sinew(
          Math.max(
            Math.hypot(e, off) -
              0.07 -
              0.09 * id -
              0.05 * Math.abs(Math.sin((t / 15) * Math.PI + 1.57)),
            end,
          ),
          u,
          e,
          seed + n,
          0.12,
        )
        if (id > 0.62) {
          const g = Math.hypot(e - 0.06, off + 0.14)
          gold(Math.max(g - 0.045, end), g, 0.07)
        }
      }
    })
    for (const t of [-15, 0, 15])
      m.block(Math.cos(t * D) * 9.25, Math.sin(t * D) * 9.25, 0.5, 2.45, -0.6, 4.4, {
        turn: t * D,
        look: false,
        open: true,
        stuff: 'flesh',
      })
  }
  return m.part({ moss: 0 })
}
// 床から天井へ伸びる太い血管。高さ10 m、上端の太さは約1.5 m。
export function greatVein(): Part {
  const m = new Mason(277)
  m.add([-2.2, -2.2, -0.4], [2.2, 2.2, 10], (x, y, z) => {
    const cx = 0.34 * Math.sin(z * 0.55 + 0.5),
      cy = 0.26 * Math.sin(z * 0.43 + 2),
      p = x - cx,
      q = y - cy,
      l = Math.hypot(p, q),
      a = Math.atan2(q, p)
    // 弁の節ごとに膨らみ、床では根のように広がる。
    const node = fract(z / 2.3 + 0.35),
      foot = step(1.7, -0.2, z)
    const wide =
      0.62 +
      0.14 * Math.sin(node * Math.PI) ** 2 +
      0.05 * Math.sin(a * 3 + z) +
      foot * (0.62 + 0.42 * Math.cos(a * 5 + 0.8))
    const d = (l - wide) * (foot > 0 ? 0.62 : 0.95)
    if (d > 0.6) return
    const twist = a + z * 0.34,
      vein = Math.min(
        ...[0, 2.2, 4.1].map((o) => {
          const e = twist - o + 0.25 * Math.sin(z * 1.3 + o)
          return Math.abs(e - Math.round(e / TAU) * TAU) * wide
        }),
      )
    const thin = 0.018 + 0.06 * step(0.34, 0.66, cloud(z * 0.7, a, 4))
    if (vein < thin) gold(Math.max(d - 0.07 * Math.sqrt(1 - (vein / thin) ** 2), z - 10), vein, 0.1)
    else if (vein < thin + 0.04) put(Math.max(d, z - 10), stuff.vein)
    else sinew(Math.max(d, z - 10), z * 0.8 + a, a * 0.8 - z * 0.24, 6, 0.3)
    // 細い血管が巻き付く。
    const w = z * 1.15 + 1 - a,
      e = Math.abs(w - Math.round(w / TAU) * TAU) * 0.75
    if (z > 0.8) sinew(Math.max(Math.hypot(e, l - wide - 0.04) - 0.085, z - 10), z, e, 3, 0.1)
  })
  m.block(0, 0, 1.3, 1.3, -0.4, 10, { stuff: 'flesh', look: true }).block(
    0,
    0,
    2.2,
    2.2,
    -0.4,
    0.8,
    { stuff: 'flesh', look: false },
  )
  m.glows.push({ x: 0, y: 0.9, z: 3, kind: 'blood', power: 0.7, reach: 6, flame: 0 })
  return m.part({ moss: 0 })
}
