import { chance, clamp, cloud, fract, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import { lay, type P } from './fortress-skin.ts'
import { chainAt, D } from './fortress.ts'
import { crust } from './rocks.ts'

const iron = (d: number, s = 0.5) => lay(d, stuff.iron, 0, 0, s)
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
const post = (q: number) => [Math.cos(q * D) * 9.27, Math.sin(q * D) * 9.27] as const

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
    m.rail(post(s < 0 ? -14.8 : 0), post(s < 0 ? 0 : 14.8), 3)
  }
  return m.part({ moss: 0.05 })
}
const rise = (t: number): P => [Math.cos(t * D) * 9.3, Math.sin(t * D) * 9.3, ((t + 15) / 30) * 3]

// 広間の床から張り出しへ上がる階段の1/12。-15° の床から +15° の z=3 へ登り、隣の socketLedge に続く。
export function socketStair(): Part {
  const m = new Mason(179)
  m.spiral(0, 0, 9.25, 11.1, 0, 3, -15 * D, 15 * D, { solid: true })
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
// 目の形。上下の弧が左右の尖った角で合う。
const lens = (x: number, z: number, grow: number) => {
  const h = z - 1.36
  return Math.max(Math.hypot(x * 0.86, h + 1.35), Math.hypot(x * 0.86, h - 1.35)) - 2.85 - grow
}

// 広間への門。瞼のような骨の縁に、骨の板で囲んだ戸口がある。幅5.8 mで socketWall の一枚と置き換える。+y が広間の外。
export function eyeDoor(): Part {
  const m = new Mason(181)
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
