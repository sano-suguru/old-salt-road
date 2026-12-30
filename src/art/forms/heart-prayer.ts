import { chance, cloud, fract, grain } from '../grain.ts'
import type { Part } from '../part.ts'
import { egg, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import type { P } from './fortress-skin.ts'
import { devout } from './heart-gate.ts'
import { gold } from './heart-flesh.ts'

// 心臓を拝んだ人々の跡。床の石、供物を載せる台、ひれ伏したまま死んだ者。どれも +x が心臓の方。

// 心臓を囲む敷石の一区切り。中心から bow だけ離れて置くと、隣と弧につながる。
// 膝と額の当たった所がくぼみ、欠けた所から肉の床がのぞく。上を歩ける。
export const bow = 17
export const arc = 0.27
export function paving(seed: number): Part {
  const m = new Mason(seed),
    half = (bow * arc) / 2
  m.add([-1.75, -half - 0.35, -0.3], [2.1, half + 0.35, 0.2], (x, y, z) => {
    const out = Math.hypot(bow - x, y) - bow,
      along = Math.atan2(y, bow - x) * bow
    const row = Math.floor((out + 1.5) / 0.75),
      k = along / 0.92 + (row & 1) * 0.5,
      col = Math.floor(k),
      id = chance(row, col & 15, seed)
    const u = (fract(k) - 0.5) * 0.92,
      v = (fract((out + 1.5) / 0.75) - 0.5) * 0.75
    const rim = Math.max(Math.abs(u) - 0.43, Math.abs(v) - 0.345) + 0.02 * grain(x * 7, y * 7, 3)
    // 端の列と両端ほど欠けて、間から肉の床が見える。
    const edge = Math.max(Math.abs(row - 1.5) - 0.5, (Math.abs(along) - half + 1.1) * 0.7, 0)
    if (row < 0 || row > 3 || id < 0.1 + 0.42 * edge) {
      put(Math.max(0.05, Math.abs(rim)), stuff.flesh)
      return
    }
    const lean = (id - 0.5) * 0.1 * u + (chance(col & 15, row, seed + 2) - 0.5) * 0.12 * v
    // 二つの膝と、その前の額。
    const knees = Math.min(Math.hypot((Math.abs(u) - 0.15) / 0.12, (v - 0.12) / 0.15), 2),
      brow = Math.hypot(u / 0.13, (v + 0.22) / 0.1),
      worn = Math.max(0, 1 - Math.min(knees, brow) ** 2) * (row === 1 || row === 2 ? 0.055 : 0.02)
    const top = 0.085 + lean - worn - 0.012 * cloud(x * 5, y * 5, seed)
    const d = Math.max(z - top, rim)
    const crack = Math.abs(cloud(x * 1.4 + id * 9, y * 1.4, seed) - 0.5) < 0.012
    if (d > 0.35) put(d, stuff.stone)
    else if (worn > 0.012) put(d, stuff.tint, tone.sandstone, 0.62 + 3 * worn, 1)
    else
      put(
        d,
        stuff.tint,
        tone.bone,
        crack || rim > -0.02 ? 0.12 : 0.36 + 0.24 * (id - 0.5) + 0.14 * cloud(x * 4, y * 4, 5),
        1,
      )
  })
  return m.part({ moss: 0 })
}

// 供物の台。大きな骨を横たえた上に、布、蝋、椀、祈りに使った手の骨を置く。壁を背にして立てる。
const tapers = [
  [-1.32, 0.02, 0.2],
  [-1.14, 0.16, 0.12],
  [-1.2, -0.15, 0.28],
  [-0.94, 0.05, 0.09],
  [0.98, 0.1, 0.24],
  [1.16, -0.08, 0.14],
  [1.32, 0.12, 0.3],
  [0.82, -0.12, 0.08],
] as const
export function altar(lit: boolean): Part {
  const m = new Mason(lit ? 421 : 423),
    top = 0.6
  // 台は y の向きに長い。
  m.add([-0.6, -1.95, -0.3], [0.95, 1.95, 1.05], (x, y, z) => {
    const sag = 0.05 * Math.cos(y * 1.3),
      flute = 0.03 * Math.sin(Math.atan2(z - 0.42, x) * 6 + y)
    // 長い骨。両端がふくらむ。
    const wide = 0.2 + 0.16 * Math.max(0, Math.abs(y) - 1.1) ** 1.2
    const beam = Math.max(Math.hypot(x, z - 0.4 + sag) - wide + flute, Math.abs(y) - 1.72)
    put(
      Math.max(beam, z - top + 0.02),
      stuff.tint,
      tone.bone,
      0.42 + 0.2 * cloud(y * 2, z * 5, 3),
      1,
    )
    // 上の平らな石。
    const slabEdge = Math.max(
      Math.abs(x) - 0.33 + 0.03 * cloud(y * 4, 1, 3),
      Math.abs(y) - 1.52 + 0.05 * cloud(x * 4, 2, 3),
    )
    put(
      Math.max(slabEdge, Math.abs(z - top) - 0.06),
      stuff.tint,
      tone.stone,
      0.4 + 0.2 * cloud(x * 5, y * 5, 7),
      1,
    )
    // 支える脚の骨。
    for (const s of [-1, 1])
      put(
        melt(
          rod(x, y, z, [0.12, s * 1.05, -0.2], [0.02, s * 0.95, 0.5], 0.12, 0.1),
          egg(x - 0.12, y - s * 1.05, z, 0.24, 0.2, 0.12),
          0.1,
        ),
        stuff.bone,
        z,
        s,
      )
    // 台に掛けた布。前へ垂れ、裾がすり切れている。
    const fold = 0.03 * Math.sin(y * 13) + 0.02 * Math.sin(y * 29),
      hem = 0.16 + 0.14 * cloud(y * 6, 3, 9)
    const drape = Math.min(
      Math.max(Math.abs(z - top - 0.075) - 0.018, Math.abs(x) - 0.36),
      Math.max(Math.abs(x - 0.37 - fold) - 0.018, z - top - 0.08, hem - z),
    )
    put(
      Math.max(drape, Math.abs(y + 0.06) - 0.56) * 0.8,
      stuff.tint,
      tone.linen,
      (z < hem + 0.1 ? 0.12 : 0.34) + 0.16 * Math.sin(y * 13),
      1,
    )
    // 椀。中に血が乾いている。
    for (const [cx, cy, r] of [
      [0.04, -0.3, 0.13],
      [0.1, 0.24, 0.1],
      [0.62, -0.75, 0.12],
    ] as const) {
      const base = cx > 0.4 ? 0.1 : top + 0.17,
        l = Math.hypot(x - cx, y - cy, (z - base) * 1.15)
      put(Math.max(Math.abs(l - r) - 0.022, z - base), stuff.tint, tone.clay, 0.45, 1)
      const pool = Math.max(l - r + 0.02, z - base + 0.045)
      if (cy < 0 && lit) gold(pool, 0.05, 0.1)
      else put(pool, stuff.tint, tone.gore, 0.3, 1)
    }
    // 台の上で組んだままの手の骨。
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        put(
          rod(
            x,
            y,
            z,
            [-0.14 + i * 0.045, -0.04 + s * 0.1, top + 0.11],
            [-0.1 + i * 0.045, -0.04 - s * 0.04, top + 0.17 + i * 0.012],
            0.019,
          ),
          stuff.bone,
          1,
          i,
        )
    // 溶けて垂れた蝋と、燃え残り。
    for (const [cy, cx, tall] of tapers) {
      const foot: P = [cx, cy, top + 0.04]
      put(rod(x, y, z, foot, [cx, cy, top + 0.06 + tall], 0.05, 0.042), stuff.wax, z)
      put(egg(x - cx, y - cy, z - top - 0.06, 0.13, 0.15, 0.045), stuff.wax, z)
      if (Math.abs(cx) > 0.09)
        put(
          Math.max(
            Math.hypot((x - 0.34) / 0.05, (y - cy) / 0.07) - 1,
            z - top - 0.05,
            top - 0.5 * tall - 0.16 - z,
          ) * 0.05,
          stuff.wax,
          z,
        )
      if (lit && tall > 0.1)
        put(egg(x - cx, y - cy, z - top - tall - 0.13, 0.028, 0.028, 0.07), stuff.fire, z)
    }
    // 床に置かれた頭蓋。顔は心臓の方を向く。
    for (const [cx, cy, r] of [
      [0.55, 0.62, 1],
      [0.5, 1.02, 0.9],
      [0.68, -1.3, 1],
    ] as const) {
      const p = (x - cx) / r,
        q = (y - cy) / r,
        w = (z - 0.13) / r
      const eyes = Math.hypot(p - 0.13, Math.abs(q) - 0.055, w - 0.01) - 0.036
      put(
        Math.max(
          melt(egg(p, q, w, 0.15, 0.115, 0.13), egg(p - 0.1, q, w + 0.08, 0.07, 0.065, 0.06), 0.05),
          -eyes,
        ) * r,
        stuff.bone,
        z,
        cy,
      )
    }
  })
  m.block(0, 0, 0.72, 3.4, -0.3, 0.68, { stuff: 'stone', look: false })
  if (lit)
    for (const y of [-1.2, 1.15])
      m.glows.push({ x: 0.1, y, z: 1, kind: 'fire', power: 0.5, reach: 4.6, flame: 0 })
  return m.part({ moss: 0 })
}

// 三人の列。二人は両腕を伸ばして膝をついたまま、一人は額を床に付けて骨になった。
export function kneelers(): Part {
  const m = new Mason(431)
  devout(m, -1.25, 5, true, true)
  devout(m, 1.3, 8, true, true)
  m.add([-0.95, -0.5, -0.05], [1.25, 0.6, 0.85], (x, y, z) => {
    // 伏せた背から裾へ、衣が張り付いている。
    const back = melt(
      egg(x + 0.42, y, z - 0.24, 0.42, 0.29, 0.28),
      egg(x - 0.05, y, z - 0.2, 0.42, 0.22, 0.17),
      0.14,
    )
    const fold = 0.018 * Math.sin(y * 22 + x * 5)
    put(
      Math.max(back + fold, -z),
      stuff.tint,
      tone.linen,
      0.2 + 0.2 * grain(x * 5, y * 11, 4) + 0.16 * z,
      1,
    )
    // 裂けた背から背骨がのぞく。
    for (let i = 0; i < 7; i++) {
      const p = -0.62 + i * 0.13
      put(
        egg(
          x - p,
          y - 0.02 * Math.sin(i),
          z - 0.5 + 0.1 * Math.abs(i - 1.5) * 0.55,
          0.05,
          0.05,
          0.05,
        ),
        stuff.bone,
        z,
        i,
      )
    }
    put(egg(x - 0.5, y, z - 0.12, 0.15, 0.115, 0.125), stuff.bone, z, 2)
    for (const s of [-1, 1]) {
      const elbow: P = [0.62, s * 0.3, 0.07],
        hand: P = [0.92, s * 0.18, 0.04]
      put(rod(x, y, z, [0.2, s * 0.24, 0.16], elbow, 0.045, 0.034), stuff.bone, z, s)
      put(rod(x, y, z, elbow, hand, 0.036, 0.026), stuff.bone, z, s)
      for (let i = 0; i < 4; i++)
        put(rod(x, y, z, hand, [1.14, s * 0.18 + (i - 1.5) * 0.06, 0.035], 0.018), stuff.bone, z, i)
    }
  })
  for (const y of [-1.25, 1.3])
    m.block(-0.15, y, 0.8, 0.5, -0.4, 1.1, { stuff: 'stone', look: false })
  m.block(-0.2, 0, 0.9, 0.5, -0.4, 0.45, { stuff: 'stone', look: false })
  return m.part({ moss: 0 })
}
