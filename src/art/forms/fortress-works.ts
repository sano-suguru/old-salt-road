import { chance, clamp, cloud, fract, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, egg, put, rod, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'
import { ashlar, lay, Mason, TAU, type P } from './fortress-kit.ts'
import { chainAt, D } from './fortress.ts'
import { crust } from './rocks.ts'

const iron = (d: number, s = 0.5) => lay(d, stuff.iron, 0, 0, s)

// 跳ね橋。長さ6 m、幅3 m。-y の端が門に付く。歩ける面は z=0.12。
export function bridgeDown(): Part {
  const m = new Mason(121)
  m.add([-1.55, -3, -0.35], [1.55, 3, 0.2], (x, y, z) => {
    const n = Math.floor((y + 3) / 0.31),
      f = fract((y + 3) / 0.31),
      id = chance(n, 1, 6),
      end = 1.42 + (id - 0.5) * 0.14
    lay(
      box(x, y, z - 0.045 + (id - 0.5) * 0.02, end, 3, 0.075) + (f < 0.1 ? 0.035 : 0),
      stuff.plank,
      x,
      y,
      id * 0.8,
    )
    // 縁を挟む長い骨と、鉄の帯。
    for (const s of [-1, 1])
      lay(rod(x, y, z, [s * 1.36, -3, 0.1], [s * 1.3, 2.95, 0.1], 0.1, 0.085), stuff.bone, y, 1)
    for (const q of [-2.3, 0.1, 2.5]) iron(box(x, y - q, z - 0.12, 1.4, 0.07, 0.03), 0.4)
    for (const s of [-0.75, 0.75])
      lay(box(x - s, y, z + 0.16, 0.1, 2.95, 0.13), stuff.timber, y, x, 0.3)
  })
  for (const s of [-1, 1]) {
    chainAt(m, [s * 1.38, 2.6, 0.2], [s * 1.38, -3.05, 4.3], 0.25, 0.26)
    m.add([s * 1.38 - 0.25, 2.3, 0], [s * 1.38 + 0.25, 2.9, 0.5], (x, y, z) =>
      iron(Math.hypot(Math.hypot(y - 2.6, z - 0.2) - 0.14, x - s * 1.38) - 0.045, 0.7),
    )
  }
  m.floor({ x: 0, y: 0, w: 2.8, d: 6, z: 0.12, stuff: 'wood' })
  return m.part({ moss: 0.22 })
}
// 上がった跳ね橋。原点は下りた姿と同じ。門の口を塞ぐ。
export function bridgeUp(): Part {
  const m = new Mason(123)
  const y0 = -2.85
  m.add([-1.6, -3.1, -0.2], [1.6, -2, 6.2], (x, y, z) => {
    const lean = y - y0 - z * 0.055,
      n = Math.floor(z / 0.31),
      id = chance(n, 1, 6),
      end = 1.42 + (id - 0.5) * 0.14
    lay(
      box(x, lean, z - 2.95, end, 0.075, 3) + (fract(z / 0.31) < 0.1 ? 0.035 : 0),
      stuff.plank,
      x,
      z,
      id * 0.7,
    )
    for (const s of [-0.75, 0.75])
      lay(box(x - s, lean - 0.16, z - 2.95, 0.1, 0.12, 2.9), stuff.timber, z, x, 0.3)
    for (const q of [0.7, 3, 5.4]) iron(box(x, lean - 0.1, z - q, 1.42, 0.05, 0.07), 0.5)
    for (const s of [-1, 1])
      lay(rod(x, lean, z, [s * 1.36, 0, 0], [s * 1.3, 0, 5.9], 0.1, 0.085), stuff.bone, z, 1)
  })
  for (const s of [-1, 1]) chainAt(m, [s * 1.38, -2.5, 5.5], [s * 1.38, -3.05, 4.3], 0.2, 0.26)
  m.block(0, -2.8, 2.9, 0.4, 0, 5.9, { stuff: 'wood', look: true })
  return m.part({ moss: 0.26 })
}
// 落とし格子。幅3 m、高さ3.2 m。格子の先は骨の牙で、一本が折れている。
export function portcullis(): Part {
  const m = new Mason(127)
  m.add([-1.5, -0.15, 0], [1.5, 0.15, 3.2], (x, y, z) => {
    const k = x / 0.32,
      n = Math.round(k),
      u = (k - n) * 0.32,
      bent = n === 2 ? 0.1 * step(1.6, 0.4, z) : 0,
      low = n === 2 ? 0.75 : 0.34
    iron(
      Math.max(box(u, y + bent, z - 1.8, 0.05, 0.05, 1.46), low - z),
      0.35 + 0.3 * chance(n, 2, 2),
    )
    if (n !== 2) lay(Math.max(Math.hypot(u, y) - 0.02 - z * 0.16, z - 0.38), stuff.bone, z, 1)
    for (const q of [0.62, 1.3, 1.98, 2.66]) {
      iron(box(x, y - 0.05, z - q, 1.46, 0.035, 0.05), 0.5)
      iron(egg(u, y - 0.09, z - q, 0.05, 0.04, 0.05), 0.95)
    }
    lay(box(x, y, z - 3.1, 1.5, 0.13, 0.1), stuff.timber, x, z, 0.5)
  })
  m.block(0, 0, 3, 0.16, 0, 3.2, { stuff: 'metal', look: false, open: true })
  return m.part({ moss: 0 })
}
// 二本の肋骨の門。内側の幅は約4.4 m。
export function boneArch(): Part {
  const m = new Mason(131)
  for (const s of [-1, 1]) {
    m.bone(
      [
        [s * 2.65, 0.1, -0.6],
        [s * 2.9, 0.05, 1.2],
        [s * 2.75, 0, 2.9],
        [s * 1.95, -0.05, 4.4],
        [s * 0.8, 0, 5.3 + s * 0.12],
        [s * 0.1, 0.02, 5.5 + s * 0.12],
      ],
      0.5,
      0.24,
      { seed: 2 + s },
    ).block(s * 2.8, 0, 0.85, 0.85, -0.6, 3)
    m.add([s * 2.75 - 0.9, -0.9, -0.6], [s * 2.75 + 0.9, 0.9, 0.55], (x, y, z) => {
      const p = x - s * 2.75,
        l = Math.max(Math.abs(p), Math.abs(y), (Math.abs(p) + Math.abs(y)) * 0.74)
      ashlar(
        Math.max(l - 0.72 - (z < 0.16 ? 0.12 : 0), z - 0.42),
        Math.abs(p) > Math.abs(y) ? y : p,
        z,
        { seed: 8, bone: () => 0, tall: 0.29, wide: 0.6 },
      )
    }).block(s * 2.75, 0, 1.45, 1.45, -0.6, 0.42)
  }
  // 要にはめた背骨と、下げた鎖と灯り。
  m.add([-0.9, -0.8, 4.9], [0.9, 0.8, 6.4], (x, y, z) => {
    const h = z - 5.6
    lay(egg(x, y, h, 0.42, 0.4, 0.34), stuff.bone, h, 1)
    lay(rod(x, y, h, [0, 0, 0.1], [0, 0.05, 0.72], 0.16, 0.07), stuff.bone, h, 1)
    for (const s of [-1, 1])
      lay(rod(x, y, h, [s * 0.2, 0, 0.1], [s * 0.75, 0.1, 0.36], 0.13, 0.07), stuff.bone, h, 1)
  })
  chainAt(m, [0, 0, 5.3], [0, 0, 4.1], 0, 0.2)
  m.add([-0.3, -0.3, 3.5], [0.3, 0.3, 4.2], (x, y, z) => {
    const l = Math.hypot(x, y),
      h = z - 3.85,
      a = fract((Math.atan2(y, x) / TAU) * 5) - 0.5
    iron(
      Math.max(Math.abs(l - 0.17) - 0.02, Math.abs(a) * l * 1.25 - 0.028, Math.abs(h) - 0.24),
      0.6,
    )
    iron(Math.max(l - 0.2 + Math.max(0, h) * 0.5, Math.abs(Math.abs(h) - 0.24) - 0.03), 0.6)
    lay(egg(x, y, h, 0.09, 0.09, 0.15), stuff.fire)
  })
  m.glows.push({ x: 0, y: 0, z: 3.85, kind: 'fire', power: 0.7, reach: 6, flame: 0 })
  return m.part({ moss: 0.34, ivy: 0.08 })
}
// 大腿骨を立てた柱。
export function bonePillar(): Part {
  const m = new Mason(137)
  m.bone(
    [
      [0, 0, 0.3],
      [0.05, 0.03, 1.6],
      [0.02, -0.02, 3.2],
      [-0.04, 0, 4.4],
    ],
    0.36,
    0.33,
    { seed: 3 },
  )
  m.add([-0.9, -0.9, -0.6], [0.9, 0.9, 5.4], (x, y, z) => {
    const h = z - 4.55
    let d = Math.min(
      egg(x - 0.28, y, h, 0.42, 0.42, 0.38),
      egg(x + 0.32, y + 0.04, h - 0.04, 0.38, 0.4, 0.36),
    )
    d = Math.min(
      d,
      egg(x - 0.2, y, z - 0.45, 0.4, 0.44, 0.34),
      egg(x + 0.24, y, z - 0.45, 0.4, 0.42, 0.34),
    )
    lay(d + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.07, stuff.bone, z, Math.abs(x) < 0.03 ? 0.01 : 1)
    const e = Math.max(Math.abs(x), Math.abs(y))
    ashlar(Math.max(e - (z < 0.14 ? 0.78 : 0.66), z - 0.34), Math.abs(x) > Math.abs(y) ? y : x, z, {
      seed: 9,
      bone: () => 0,
      tall: 0.24,
      wide: 0.55,
    })
    // 梁を受ける台。
    ashlar(box(x, y, z - 5.05, 0.66, 0.66, 0.13), Math.abs(x) > Math.abs(y) ? y : x, z, {
      seed: 3,
      bone: () => 0.5,
      tall: 0.5,
      wide: 0.7,
    })
    // 縛った鉄の帯と、挿した釘。
    const l = Math.hypot(x - 0.03, y)
    for (const q of [1.5, 3.5])
      iron(Math.max(Math.abs(l - 0.36) - 0.06, Math.abs(z - q) - 0.06), 0.4)
  })
  m.block(0, 0, 0.72, 0.72, 0, 5.1).block(0, 0, 1.36, 1.36, -0.6, 0.34)
  return m.part({ moss: 0.24, ivy: 0.05 })
}
// 光を返す大きな鏡。+x を向く。表は磨いた銀、裏は板と鉄の十字。
export function mirror(): Part {
  const m = new Mason(139)
  m.add([-1.2, -1.45, -0.3], [1.2, 1.45, 3.05], (x, y, z) => {
    const l = Math.hypot(x, y)
    // 回せる台。
    ashlar(Math.max(l - 0.95, z - 0.26), Math.atan2(y, x) * 0.95, z, {
      seed: 2,
      bone: () => 0,
      tall: 0.3,
      wide: 0.5,
    })
    lay(
      tube(x, y, z - 0.33, 0.72, 0.07) +
        (Math.abs(fract((Math.atan2(y, x) / TAU) * 12) - 0.5) < 0.06 ? 0.03 : 0),
      stuff.timber,
      l,
      0,
      0.5,
    )
    // 表の側へ突き出た、向きを変える取っ手。
    lay(rod(x, y, z, [0.5, 0, 0.36], [1.12, 0, 0.42], 0.05), stuff.timber, x, y, 0.8)
    iron(Math.hypot(x - 1.12, y, z - 0.42) - 0.08, 0.8)
    // 鏡を挟む二本の骨。
    for (const s of [-1, 1]) {
      lay(rod(x, y, z, [0, s * 0.5, 0.35], [-0.02, s * 1.18, 0.95], 0.13, 0.12), stuff.bone, z, 1)
      lay(rod(x, y, z, [-0.02, s * 1.18, 0.95], [0, s * 1.2, 1.85], 0.12, 0.1), stuff.bone, z, 1)
      iron(rod(x, y, z, [0, s * 0.95, 1.78], [0, s * 1.32, 1.78], 0.06), 0.8)
    }
    const h = z - 1.78,
      p = x * 0.985 + h * 0.17,
      q = h * 0.985 - x * 0.17,
      r = Math.hypot(y, q)
    if (r > 1.25 || Math.abs(p) > 0.5) return
    // 縁は小さな歯を並べた輪。
    const a = Math.atan2(q, y) / TAU,
      tooth = Math.abs(fract(a * 26) - 0.5) * 0.24
    lay(Math.max(Math.abs(r - 0.98) - 0.075 + tooth * 0.3, Math.abs(p) - 0.1), stuff.bone, a, 1)
    if (p > 0) {
      const streak = fract((y * 0.7 + q) * 0.62 + 0.18),
        shine = streak < 0.16 ? 0.99 : streak < 0.24 ? 0.72 : 0.92
      lay(
        Math.max(r - 0.94, Math.abs(p - 0.035) - 0.035 + 0.03 * clamp(1 - r)),
        stuff.tint,
        tone.linen,
        shine - r * 0.1,
        1,
      )
    } else
      lay(
        Math.max(r - 0.94, Math.abs(p + 0.035) - 0.035),
        stuff.plank,
        q,
        y,
        chance(Math.floor(y / 0.22), 4, 4) * 0.6,
      )
    iron(
      Math.max(Math.min(Math.abs(y), Math.abs(q)) - 0.05, Math.abs(p + 0.09) - 0.03, r - 0.98),
      0.4,
    )
  })
  m.block(0, 0, 1.5, 1.5, -0.2, 0.4)
  m.block(0, 0, 0.3, 2.4, 0.4, 2.8, { stuff: 'metal', look: true })
  return m.part({ moss: 0.1 })
}
// 骨の三本足に載せた、鉄の籠の篝火。
export function cresset(): Part {
  const m = new Mason(149)
  m.add([-0.65, -0.65, -0.1], [0.65, 0.65, 2.35], (x, y, z) => {
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.5,
        c = Math.cos(a),
        s = Math.sin(a)
      lay(
        rod(x, y, z, [c * 0.55, s * 0.55, 0], [c * 0.1, s * 0.1, 1.25], 0.06, 0.075),
        stuff.bone,
        z,
        1,
      )
      lay(egg(x - c * 0.55, y - s * 0.55, z - 0.04, 0.1, 0.1, 0.07), stuff.bone, z, 1)
    }
    const l = Math.hypot(x, y),
      a = fract((Math.atan2(y, x) / TAU) * 9) - 0.5,
      flare = 0.2 + clamp((z - 1.2) / 0.75) * 0.2
    iron(Math.max(Math.abs(l - 0.24) - 0.03, Math.abs(z - 0.7) - 0.03), 0.4)
    iron(Math.max(l - 0.24, Math.abs(z - 1.24) - 0.04), 0.4)
    iron(
      Math.max(
        Math.abs(l - flare) - 0.022,
        Math.abs(a) * l * 0.7 - 0.024,
        Math.abs(z - 1.62) - 0.42,
      ),
      0.5,
    )
    for (const q of [1.4, 1.72, 1.96])
      iron(
        Math.max(
          Math.abs(l - 0.2 - clamp((q - 1.2) / 0.75) * 0.2) - 0.032,
          Math.abs(z - q) - 0.028,
        ),
        0.6,
      )
    const ember = egg(x, y, z - 1.5, 0.24, 0.24, 0.24) + (cloud(x * 7, y * 7, z * 7) - 0.5) * 0.14
    put(ember, z > 1.52 ? stuff.fire : stuff.amber, 0, 0, 0.3)
  })
  m.block(0, 0, 0.6, 0.6, 0, 1.9, { stuff: 'metal', look: false })
  m.glows.push({ x: 0, y: 0, z: 1.85, kind: 'fire', power: 1.2, reach: 9, flame: 0.55 })
  return m.part({ moss: 0 })
}
// 城壁の大弓。+x を向く。弓は獣の肋骨。
export function ballista(): Part {
  const m = new Mason(151)
  m.add([-1.7, -1.75, 0], [1.75, 1.75, 1.75], (x, y, z) => {
    for (const [a, b] of [
      [-0.55, -0.55],
      [-0.55, 0.55],
      [0.6, -0.5],
      [0.6, 0.5],
    ] as const)
      lay(rod(x, y, z, [a, b, 0], [a * 0.2, b * 0.2, 0.85], 0.075, 0.07), stuff.timber, z, x, 0.6)
    lay(box(x, y, z - 0.28, 0.6, 0.04, 0.05), stuff.timber, x, z, 0.3)
    iron(tube(x, y, z - 0.86, 0.16, 0.06), 0.4)
    // 台木は前が上がる。
    const p = x * 0.985 + (z - 1) * 0.17,
      q = (z - 1) * 0.985 - x * 0.17
    lay(
      Math.max(box(p, y, q, 1.5, 0.13, 0.11), -box(p, y, q - 0.12, 1.6, 0.045, 0.06)),
      stuff.timber,
      p,
      y,
      0.7,
    )
    lay(box(p - 0.95, y, q + 0.02, 0.09, 0.42, 0.13), stuff.timber, y, q, 0.4)
    for (const s of [-1, 1]) {
      const v = y * s
      // 弓の腕。
      lay(rod(p, v, q, [1, 0.3, 0.02], [0.78, 1, 0.03], 0.12, 0.085), stuff.bone, v, 1)
      lay(rod(p, v, q, [0.78, 1, 0.03], [0.32, 1.6, 0.05], 0.085, 0.05), stuff.bone, v, 1)
      // 引かれた弦。
      lay(rod(p, v, q, [0.33, 1.55, 0.05], [-0.55, 0.04, 0.13], 0.024), stuff.rope, p, v)
      iron(
        Math.max(Math.abs(Math.hypot(p - 0.97, v - 0.34) - 0.14) - 0.03, Math.abs(q) - 0.17),
        0.5,
      )
    }
    // 巻き上げの車と太矢。
    lay(rod(p, y, q, [-1.25, -0.4, 0.02], [-1.25, 0.4, 0.02], 0.07), stuff.timber, y, p, 0.3)
    for (const s of [-1, 1])
      for (const k of [0.4, 2])
        lay(
          rod(
            p,
            y,
            q,
            [-1.25 - Math.cos(k) * 0.28, s * 0.4, 0.02 - Math.sin(k) * 0.28],
            [-1.25 + Math.cos(k) * 0.28, s * 0.4, 0.02 + Math.sin(k) * 0.28],
            0.03,
          ),
          stuff.timber,
          p,
          q,
          0.8,
        )
    lay(rod(p, y, q, [-0.5, 0, 0.14], [1.35, 0, 0.14], 0.035), stuff.timber, p, y, 0.9)
    iron(rod(p, y, q, [1.3, 0, 0.14], [1.66, 0, 0.14], 0.075, 0.012), 0.9)
    lay(
      Math.max(Math.abs(y) - 0.02, Math.abs(p + 0.28) - 0.17, Math.abs(q - 0.2) - 0.07),
      stuff.cloth,
      p,
      q,
      0.4,
    )
  })
  m.block(0, 0, 1.2, 1, 0, 1.2, { stuff: 'wood', look: false })
  return m.part({ moss: 0.08 })
}
// 大きな背骨の輪を井筒にした井戸。骨の腕に釣瓶を下げる。
export function boneWell(): Part {
  const m = new Mason(157)
  m.add([-1.75, -1.75, -0.6], [1.75, 1.75, 0.35], (x, y, z) => {
    const l = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.74)
    ashlar(Math.max(l - 1.6, z - 0.14, 0.7 - Math.hypot(x, y)), Math.atan2(y, x) * 1.5, z, {
      seed: 4,
      bone: () => 0.2,
      tall: 0.5,
      wide: 0.7,
    })
  })
  m.add([-1.7, -1.5, 0], [1.7, 1.5, 1.35], (x, y, z) => {
    const l = Math.hypot(x, y),
      a = Math.atan2(y, x),
      lobe = 1.02 + 0.07 * Math.cos(a * 2) + 0.03 * Math.sin(a * 5)
    let d = Math.max(Math.abs(l - lobe + 0.16) - 0.19, Math.abs(z - 0.42) - 0.42)
    d -= 0.05 * step(0.3, 0.42, Math.abs(z - 0.42))
    for (const [t, r, h] of [
      [0.2, 0.55, 0.3],
      [2.9, 0.6, 0.25],
      [-1.5, 0.5, 0.45],
    ] as const) {
      const c = Math.cos(t),
        s = Math.sin(t)
      d = Math.min(
        d,
        rod(
          x,
          y,
          z,
          [c * 0.95, s * 0.95, 0.4],
          [c * (0.98 + r), s * (0.9 + r), 0.4 + h],
          0.24,
          0.12,
        ),
      )
    }
    lay(
      d + (cloud(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.08,
      stuff.bone,
      a,
      Math.abs(cloud(a * 1.2, z * 1.1, 4) - 0.5),
    )
    lay(Math.max(l - 0.86, z - 0.05), stuff.dark)
  })
  m.bone(
    [
      [-0.95, -0.75, 0],
      [-1.05, -0.8, 1.2],
      [-0.7, -0.5, 2.3],
      [0, -0.05, 2.75],
      [0.18, 0.05, 2.7],
    ],
    0.17,
    0.1,
    { seed: 5 },
  )
  chainAt(m, [0.08, 0, 2.62], [0.08, 0, 1.45], 0, 0.16)
  m.add([-0.25, -0.25, 1], [0.35, 0.25, 1.6], (x, y, z) => {
    const l = Math.hypot(x - 0.08, y),
      r = 0.17 + (z - 1.05) * 0.12
    lay(
      Math.max(l - r, Math.abs(z - 1.24) - 0.18, -Math.max(l - r + 0.045, 1.12 - z)),
      stuff.plank,
      z,
      Math.atan2(y, x - 0.08),
      0.5,
    )
    for (const q of [1.12, 1.36])
      iron(Math.max(Math.abs(l - r) - 0.03, Math.abs(z - q) - 0.025), 0.6)
  })
  for (const turn of [0, Math.PI / 4]) m.block(0, 0, 1.75, 1.75, -0.6, 0.85, { turn, look: false })
  return m.part({ moss: 0.36, ivy: 0.05 })
}
// 囚人を下ろす縦穴。鉄の格子で塞ぎ、腕木から鎖を垂らす。
export function shaft(): Part {
  const m = new Mason(163)
  m.drum(0, 0, 1.85, {
    z1: 0.72,
    t: 0.5,
    bone: () => 0.15,
    tall: 0.34,
    wide: 0.7,
    batter: [0.72, 0.18],
  })
  m.add([-1.6, -1.6, -0.6], [1.6, 1.6, 1], (x, y, z) => {
    const l = Math.hypot(x, y)
    lay(Math.max(l - 1.4, z - 0.05), stuff.dark)
    // 格子の一角は曲がり、下から押し上げられている。
    const lift = 0.34 * step(0.2, 1.3, x * 0.7 + y * 0.7),
      h = z - 0.66 - lift
    const bar = Math.min(Math.abs(fract(x / 0.3) - 0.5), Math.abs(fract(y / 0.6) - 0.5) * 2) * 0.3
    iron(Math.max(Math.hypot(bar, h) - 0.045, l - 1.4), 0.4)
    iron(Math.max(Math.hypot(l - 1.4, h) - 0.06), 0.5)
    const e = Math.max(Math.abs(x + 0.35), Math.abs(y + 0.35))
    iron(Math.max(Math.abs(e - 0.48) - 0.045, Math.abs(h) - 0.05), 0.7)
  })
  m.add([-1.9, -1.9, 0.6], [1.9, 1.9, 0.9], (x, y, z) => {
    const l = Math.hypot(x, y),
      n = (Math.atan2(y, x) / TAU) * 11
    lay(
      Math.max(Math.abs(l - 1.62) - 0.3, Math.abs(z - 0.75) - 0.07) + (fract(n) < 0.04 ? 0.03 : 0),
      stuff.dressed,
      n,
      0,
      0.3 + 0.4 * chance(Math.floor(n), 2, 8),
    )
  })
  m.beam([-1.95, 1.2, -0.5], [-1.95, 1.2, 3.4], 0.13)
  m.beam([-2.2, 1.35, 3.25], [0.3, -0.2, 3.45], 0.1)
  m.beam([-1.95, 1.2, 2.3], [-1.1, 0.68, 3.25], 0.075)
  chainAt(m, [-0.05, 0, 3.35], [-0.05, 0, 1.5], 0, 0.2)
  m.add([-0.4, -0.3, 1.1], [0.3, 0.3, 1.6], (x, y, z) => {
    iron(rod(x, y, z, [-0.05, 0, 1.5], [0.12, 0, 1.3], 0.045), 0.8)
    iron(rod(x, y, z, [0.12, 0, 1.3], [-0.08, 0, 1.2], 0.045, 0.02), 0.8)
  })
  m.add([-2.3, 0.7, 0.9], [-1.6, 1.7, 1.5], (x, y, z) => {
    const l = Math.hypot(x + 2.12, z - 1.2)
    lay(Math.max(l - 0.13, Math.abs(y - 1.2) - 0.34), stuff.rope, y, l)
    iron(Math.max(l - 0.2, Math.abs(Math.abs(y - 1.2) - 0.37) - 0.025), 0.4)
  })
  m.block(-1.95, 1.2, 0.3, 0.3, -0.5, 3.4, { stuff: 'wood', look: false })
  for (const turn of [0, Math.PI / 4]) m.block(0, 0, 2.7, 2.7, 0.3, 0.7, { turn, look: false })
  m.gaps.push({ kind: 'hatch', x: -0.35, y: -0.35, z: 0.72, w: 0.96, h: 0.96, turn: 0 })
  return m.part({ moss: 0.4, ivy: 0.05 })
}

// 円い広間の骨の肌。目に見える継ぎ目は浅い波の線だけにする。
const orbit = (d: number, along: number, z: number, seed: number) => {
  const seam = Math.abs(cloud(along * 0.34 + seed, z * 0.3, seed) - 0.5),
    pit = cloud(along * 1.4, z * 1.4, seed + 3)
  crust(
    d + 0.05 * step(0.02, 0.004, seam) + (pit > 0.7 ? 0.05 : 0),
    stuff.tint,
    cloud(along * 0.4, z * 0.4, seed + 6) > 0.52 ? tone.bone : tone.pallor,
    0.72 -
      0.3 * step(0.016, 0.004, seam) +
      (cloud(along * 0.8, z * 0.5, seed) - 0.5) * 0.3 -
      (pit > 0.7 ? 0.22 : 0),
    0,
  )
}
export const orbitR = 11
// 円い広間の内壁の1/12。原点は広間の中央の床で、turn を30°ずつ変えて12枚を並べる。
// 内側の面は半径11 m、高さ6.4 m。上へ行くほど内へ傾く。
export function socketWall(seed = 1): Part {
  const m = new Mason(170 + seed),
    a = 15 * D
  m.add([8.8, -3.35, -0.6], [13, 3.35, 7.2], (x, y, z) => {
    const l = Math.hypot(x, y),
      t = Math.atan2(y, x),
      along = t * orbitR,
      inner = orbitR - 0.045 * Math.max(0, z - 1.5) ** 2
    // 肋のように縦に走る膨らみと、床際の段。
    const rib = 0.16 * Math.cos(t * 24 * 1) * step(0.2, 1.6, z),
      foot = 0.35 * step(0.7, 0.1, z)
    const top =
      z -
      6.4 -
      0.5 * Math.sin(along * 1.1 + seed * 2) * (1 - Math.abs(t) / a) -
      (cloud(along * 0.7, seed, 2) - 0.5) * 0.9 * (1 - (Math.abs(t) / a) ** 4)
    const d = Math.max(
      inner - rib - foot - l,
      l - 12.35 + 0.05 * Math.max(0, z - 1.5) ** 2,
      (Math.abs(t) - a) * l,
      top,
    )
    if (d > 0.7) return
    // 神経の通っていた穴。奥が光る。
    const holes =
      seed === 2
        ? ([
            [-0.9, 3.4, 0.42],
            [1.5, 2.2, 0.24],
          ] as const)
        : ([[1.2, 4.3, 0.3]] as const)
    let hole = 9,
      drip = 9
    for (const [u, h, r] of holes) {
      const e = Math.hypot(along - u, (z - h) * 0.8) - r
      hole = Math.min(hole, e)
      if (z < h && z > 0.3)
        drip = Math.min(
          drip,
          Math.abs(along - u - 0.12 * Math.sin(z * 3.1)) -
            0.05 * (0.4 + (h - z) * 0.2) * (z > h - 1.9 ? 1 : 0),
        )
    }
    const deep = l - inner
    if (hole < 0 && deep < 0.45 && deep > -0.4) {
      lay(Math.max(d, 0.3 - deep), stuff.vein)
      return
    }
    if (hole < 0.1 && deep < 0.4) orbit(d - 0.05, along, z, seed)
    else if (drip < 0 && deep < 0.3) crust(d, stuff.vein)
    else orbit(d, along, z, seed)
  })
  for (const s of [-1, 0, 1]) {
    const t = s * 10 * D
    m.block(Math.cos(t) * 11.6, Math.sin(t) * 11.6, 1.5, 2.15, -0.6, 6.2, { turn: t })
  }
  return m.part({ moss: 0.05 })
}
// 広間の壁を巡る張り出しの1/12。原点は socketWall と同じ。歩ける面は z=3、半径9.2〜11 m。
export function socketLedge(): Part {
  const m = new Mason(177),
    a = 15 * D
  m.add([8.6, -3, 1.4], [11.4, 3, 3], (x, y, z) => {
    const l = Math.hypot(x, y),
      t = Math.atan2(y, x),
      side = (Math.abs(t) - a) * l,
      along = t * 10
    const n = fract(along / 1.05),
      id = chance(Math.floor(along / 1.05), 3, 7)
    lay(
      Math.max(Math.abs(z - 2.87) - 0.13, 9.2 - 0.05 * Math.sin(along * 3) - l, l - 11.3, side) +
        (n < 0.05 ? 0.03 : 0),
      stuff.tint,
      n < 0.05 ? tone.stone : tone.pallor,
      n < 0.05 ? 0.25 : 0.62 + (id - 0.5) * 0.16,
      0,
    )
    // 下から支える曲がった骨。
    const u = (fract(along / 2.6 + 0.5) - 0.5) * 2.6,
      k = clamp((11 - l) / 1.7)
    lay(
      Math.max(Math.hypot(u, z - 1.75 - 0.98 * Math.sin(k * 1.45)) - 0.2 + 0.06 * k, side, 9.3 - l),
      stuff.bone,
      l,
      1,
    )
  })
  for (const s of [-1, 1]) {
    const t = s * 7.5 * D
    m.floor({
      x: Math.cos(t) * 10.1,
      y: Math.sin(t) * 10.1,
      w: 1.9,
      d: 2.95,
      z: 3,
      turn: t,
      stuff: 'stone',
    })
    const p = (q: number) => [Math.cos(q * D) * 9.27, Math.sin(q * D) * 9.27] as const
    m.rail(p(s < 0 ? -14.8 : 0), p(s < 0 ? 0 : 14.8), 3)
  }
  return m.part({ moss: 0.05 })
}
// 広間の床から張り出しへ上がる階段の1/12。-15° の床から +15° の z=3 へ登り、隣の socketLedge に続く。
export function socketStair(): Part {
  const m = new Mason(179)
  m.spiral(0, 0, 9.25, 11.1, 0, 3, -15 * D, 15 * D, { solid: true })
  const rise = (t: number): P => [Math.cos(t * D) * 9.3, Math.sin(t * D) * 9.3, ((t + 15) / 30) * 3]
  for (const [i, t] of [-9, -1, 7, 14].entries()) {
    const [x, y, z] = rise(t)
    m.bone(
      [
        [x, y, z - 0.1],
        [x + 0.03, y, z + 1],
      ],
      0.08,
      0.06,
      { knob: 0.11, seed: i },
    )
  }
  for (const [a, b] of [
    [-9, -1],
    [-1, 7],
    [7, 14],
  ] as const) {
    const [x0, y0, z0] = rise(a),
      [x1, y1, z1] = rise(b)
    chainAt(m, [x0, y0, z0 + 0.9], [x1, y1, z1 + 0.9], 0.16, 0.16)
  }
  return m.part({ moss: 0.05 })
}
// 広間への門。瞼のような骨の縁に、骨の板で囲んだ戸口がある。幅5.8 mで socketWall の一枚と置き換える。+y が広間の外。
export function eyeDoor(): Part {
  const m = new Mason(181)
  // 目の形。上下の弧が左右の尖った角で合う。
  const lens = (x: number, z: number, grow: number) => {
    const h = z - 1.36
    return Math.max(Math.hypot(x * 0.86, h + 1.35), Math.hypot(x * 0.86, h - 1.35)) - 2.85 - grow
  }
  m.add([-2.95, -0.75, -0.6], [2.95, 1.05, 6.6], (x, y, z) => {
    const e = lens(x, z, 0),
      top = z - 6.1 - (cloud(x * 0.8, 3, 1) - 0.5) * 0.9 + Math.abs(x) * 0.1
    const body = Math.max(box(x, y, z - 3, 2.92, 0.6, 3.7), top)
    if (body > 0.8) return
    // 瞼の重なり。外の縁ほど厚い。
    for (const [i, w] of [0, 0.26, 0.52].entries()) {
      const d = Math.max(
        Math.abs(e - 0.13 - w) - 0.14,
        Math.abs(y) - 1.02 + i * 0.13,
        Math.abs(x) - 2.92,
      )
      lay(
        d,
        stuff.tint,
        i === 1 ? tone.pallor : tone.bone,
        0.76 - i * 0.07 + (cloud(x * 1.3, y, z * 1.3) - 0.5) * 0.24,
        0,
      )
    }
    // 縁から放射する細い骨。
    const a = Math.atan2(z - 1.4, x),
      k = fract((a / Math.PI) * 13) - 0.5,
      r = Math.hypot(x, z - 1.4)
    if (z > 1.8)
      lay(
        Math.max(
          Math.abs(k) * r * 0.24 - 0.09 + 0.05 * clamp(e - 0.6),
          0.6 - e,
          e - 1.5 - 0.35 * Math.sin(a * 9),
          Math.abs(y) - 0.72,
        ),
        stuff.bone,
        r,
        1,
      )
    orbit(Math.max(body, 0.02 - e), x, z, 5)
    // 戸口を囲む骨の板。
    const leaf = Math.max(Math.abs(x) - 1.2, z - 2.6)
    const n = Math.floor(x / 0.42)
    lay(
      Math.max(e, Math.abs(y) - 0.13, 0.02 - leaf) + (fract(x / 0.42) < 0.08 ? 0.04 : 0),
      stuff.tint,
      fract(x / 0.42) < 0.08 ? tone.stone : tone.pallor,
      0.5 + 0.2 * chance(n, 2, 6),
      0,
    )
    iron(Math.max(Math.abs(leaf - 0.07) - 0.07, Math.abs(y) - 0.19, -z), 0.5)
  })
  for (const s of [-1, 1]) m.block(s * 2.06, 0, 1.72, 1.2, -0.6, 5.6)
  m.block(0, 0, 2.4, 1.2, 2.6, 5.6)
  m.floor({ x: 0, y: 0, w: 2.6, d: 1.8, z: 0.04, stuff: 'stone' })
  m.add([-1.4, -1, -0.5], [1.4, 1.1, 0.1], (x, y, z) =>
    lay(
      box(x, y, z + 0.2, 1.35, 1, 0.24),
      stuff.tint,
      tone.stone,
      0.4 + (fract(x / 0.9) < 0.04 ? -0.15 : 0),
      0,
    ),
  )
  m.gaps.push({ kind: 'gate', x: 0, y: 0, z: 0, w: 2.4, h: 2.6, turn: Math.PI / 2 })
  return m.part({ moss: 0.08 })
}
