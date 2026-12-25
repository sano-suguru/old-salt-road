import { build, join, within, type Shape } from '../bits.ts'
import { chance, cloud, fract, grain, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, dye, face, facet, hull, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { ore, pile } from './mine.ts'
import { blockwork, flags, wall } from './stonework.ts'
import { beam, poles, wraps, type Pole } from './timberwork.ts'

const half = Math.PI / 2

// 石の小さな倉。火花を嫌い、丸い石の屋根を土で半分覆う。
export function powderHouse(): Part {
  const x1 = 1.95,
    y1 = 1.75,
    thick = 0.45,
    tall = 1.6,
    r = y1
  const vault: Shape = (x, y, z) => {
    const l = Math.hypot(y, (z - tall) * 1.08),
      a = Math.atan2(z - tall, y)
    if (z < tall - 0.1) return
    const d = Math.max(Math.abs(l - r + 0.17) - 0.2, Math.abs(x) - x1 - 0.02, tall - 0.05 - z)
    if (d > 0.4) {
      put(d - 0.05, stuff.stone)
      return
    }
    const row = Math.floor((a / Math.PI) * 13),
      e = Math.abs(fract((a / Math.PI) * 13) - 0.5) * 0.42,
      k = x / 0.72 + (row & 1) * 0.5,
      id = chance(Math.floor(k), row, 4),
      f = Math.abs(fract(k) - 0.5) * 0.72
    const seam = e > 0.185 || f > 0.335
    put(d + (seam ? 0.04 : (id - 0.5) * 0.05), stuff.stone, x, a, seam ? -1 : id)
  }
  // 妻の壁は丸い屋根より一段高く立ち上げる。
  const arch = (u: number) => {
    const p = Math.abs(u - y1)
    return Math.max(0, 1.95 - Math.sqrt(Math.max(0, (r + 0.25) ** 2 - p * p)))
  }
  const bank: Shape = (x, y, z) => {
    // 裏と左へ寄せた土。
    const p = Math.max(0, -y - y1),
      q = Math.max(0, -x - x1 + 0.1)
    if (y > 1.4 || z > 2.2 || (y > -y1 && x > -x1)) return
    const h =
      1.75 -
      1.15 * Math.hypot(p, q) +
      (cloud(x * 0.8, y * 0.8, 3) - 0.5) * 0.7 -
      Math.max(0, y - 0.1) * 1.2 -
      Math.max(0, x - 1) * 0.9
    put(Math.max(z - h, -0.6 - z) * 0.62, stuff.earth)
  }
  return build(
    [-4.2, -4, -0.6],
    [2.9, 2.6, 4.2],
    [
      wall({
        a: [-x1, y1 - thick / 2],
        b: [x1, y1 - thick / 2],
        z0: -0.6,
        z1: tall + 0.05,
        thick,
        seed: 3,
        tall: 0.42,
        wide: 0.75,
      }),
      wall({
        a: [x1, -y1 + thick / 2],
        b: [-x1, -y1 + thick / 2],
        z0: -0.6,
        z1: tall + 0.05,
        thick,
        seed: 5,
        tall: 0.42,
        wide: 0.75,
      }),
      wall({
        a: [x1 - thick / 2, y1],
        b: [x1 - thick / 2, -y1],
        z0: -0.6,
        z1: tall + 1.95,
        thick,
        seed: 7,
        tall: 0.42,
        wide: 0.75,
        drop: arch,
        holes: [{ u: y1, z: 0, w: 1.2, h: 2.25, arch: 'round', open: true }],
      }),
      wall({
        a: [-x1 + thick / 2, -y1],
        b: [-x1 + thick / 2, y1],
        z0: -0.6,
        z1: tall + 1.95,
        thick,
        seed: 9,
        tall: 0.42,
        wide: 0.75,
        drop: arch,
        holes: [{ u: y1, z: 2.1, w: 0.4, h: 0.5, fit: 'bars' }],
      }),
      {
        form: join(
          vault,
          bank,
          flags(-x1 + 0.3, x1 + 0.1, -y1 + 0.3, y1 - 0.3, 0.03, 0.6, 4, 0.7),
          blockwork(x1, x1 + 0.6, 0.72, 1.45, -0.6, 1.1, 6, 0.42, 0.7),
          blockwork(x1, x1 + 0.6, -1.45, -0.72, -0.6, 1.35, 8, 0.42, 0.7),
          // 戸の上の、落雷よけの鉄の棒と、火を禁じる赤い印。
          rodIron(-1.4, 0, 3.4, 4),
          (x, y, z) => {
            const q = z - 2.72
            dye(
              Math.max(
                Math.abs(x - x1 - 0.05) - 0.05,
                Math.min(
                  Math.abs(Math.hypot(y, q) - 0.21) - 0.04,
                  Math.max(Math.abs(y - q) - 0.045, Math.hypot(y, q) - 0.22),
                ),
              ),
              tone.cloth,
              0.62,
              0.2,
            )
          },
        ),
        floors: [{ x: 0.1, y: 0, w: 2 * x1, d: 2 * (y1 - thick), z: 0.03, stuff: 'stone' }],
        rooms: [
          { name: '火薬倉', x: 0, y: 0, w: 2 * (x1 - thick), d: 2 * (y1 - thick), z: 0, tall: 2.6 },
        ],
        gaps: [
          { kind: 'door', x: x1 - thick / 2, y: 0, z: 0, w: 1.2, h: 2.1, turn: 0, fit: 'doorIron' },
        ],
        nooks: [-0.95, 0].flatMap((x) => [
          { x, y: -y1 + 0.85, z: 0, turn: half, room: '火薬倉' },
          { x, y: y1 - 0.85, z: 0, turn: -half, room: '火薬倉' },
        ]),
        solids: [
          { x: x1 + 0.3, y: 1.1, w: 0.6, d: 0.75, z0: -0.6, z1: 1.1, stuff: 'stone', look: false },
          {
            x: x1 + 0.3,
            y: -1.1,
            w: 0.6,
            d: 0.75,
            z0: -0.6,
            z1: 1.35,
            stuff: 'stone',
            look: false,
          },
          { x: 0, y: 0, w: 2 * x1, d: 2 * y1, z0: 2.7, z1: 3.3, stuff: 'stone', look: false },
          { x: 0, y: -y1 - 0.4, w: 3, d: 0.8, z0: 0, z1: 1.1, stuff: 'soft', look: false },
        ],
        shelter: (x, y, z) =>
          z > -0.05 && z < 3 && Math.abs(x) < x1 - 0.35 && Math.abs(y) < y1 - 0.35,
      },
    ],
    { moss: 0.5, grass: 0.26, seed: 9 },
  )
}
const rodIron = (x: number, y: number, z0: number, z1: number): Shape =>
  poles([{ a: [x, y, z0 - 0.6], b: [x, y, z1], r: 0.036, t: 0.034, stuff: stuff.iron, s: 0.8 }])

// 坑道の口。岩の面に坑木を組み、奥は暗いまま続く。肉の筋から血が滲む。
// 線路は y の向き。奥の通路は y=-1.9 で地下へつなぐ。
export function minePortal(): Part {
  const wide = 1.35,
    tall = 2.55
  const lumps = [
    { x: -2.7, y: -0.9, z: 0.9, a: 1.9, b: 1.9, c: 2.5, seed: 4 },
    { x: 2.75, y: -1, z: 0.7, a: 1.8, b: 1.8, c: 2.3, seed: 7 },
    { x: 0.35, y: -1.5, z: 3.5, a: 2.9, b: 1.7, c: 1.5, seed: 9 },
    { x: -1.3, y: -2, z: 4.1, a: 1.7, b: 1.4, c: 1.35, seed: 14 },
    { x: 3.9, y: 0.2, z: 0, a: 1, b: 0.9, c: 0.8, seed: 15 },
    { x: -3.9, y: 0.5, z: 0, a: 0.8, b: 0.9, c: 0.75, seed: 19 },
  ].map(({ x, y, z, a, b, c, seed }) => ({
    x,
    y,
    z,
    form: hull(a, b, c, seed, 14),
    far: Math.max(a, b, c),
  }))
  const rock: Shape = (x, y, z) => {
    let d = 1e9
    for (const q of lumps) {
      const e = Math.hypot(x - q.x, y - q.y, z - q.z) - q.far
      d = Math.min(d, e > 0.5 ? e : q.form(x - q.x, y - q.y, z - q.z))
    }
    d = Math.max(d, -3 - y)
    if (d > 0.6) {
      put(d - 0.2, stuff.crag)
      return
    }
    const bore = Math.max(
      Math.abs(x) - wide - 0.05 + 0.1 * Math.sin(y * 3),
      z - tall - 0.1,
      -y - 2.35,
    )
    const chip = facet(x, y, z, 0.95, 5) * 0.14,
      { edge, id } = face
    d = Math.max(d + chip, -bore)
    // 岩の割れ目から出た肉。広い帯を数本だけ通す。
    const seam = Math.abs(x * 0.55 + z * 0.62 - 2.5 + 0.5 * Math.sin(z * 1.7 + x)),
      seam2 = Math.abs(x * 0.8 - z * 0.25 - 1.75 + 0.3 * Math.sin(z * 2.3))
    const meat = Math.min(seam, seam2 + 0.05)
    const thin = cloud(x * 0.7, y * 0.7, z * 0.7),
      width = 0.42 * step(0.36, 0.66, thin)
    if (meat < width * 0.22) put(d + 0.05, stuff.vein)
    else if (meat < width) {
      const line = grain(z * 1.3, (x + y) * 6, 3)
      put(
        d - 0.05 * step(width, width * 0.4, meat),
        stuff.tint,
        line > 0.5 ? tone.flesh : tone.gore,
        0.16 + 0.4 * line,
        1,
      )
    } else put(d, stuff.crag, edge, id)
  }
  const frame = (y: number, lean: number): Pole[] => [
    { a: [-wide - 0.05, y, -0.5], b: [-wide + 0.08 + lean, y, tall], r: 0.17, t: 0.15 },
    { a: [wide + 0.05, y, -0.5], b: [wide - 0.08 + lean, y, tall], r: 0.17, t: 0.15 },
    { a: [-wide - 0.45, y, tall + 0.12], b: [wide + 0.45, y, tall + 0.1 + lean], r: 0.18, t: 0.17 },
  ]
  return build(
    [-5, -3.2, -0.6],
    [5.2, 1.9, 5.7],
    [
      {
        form: join(
          within([-4.9, -3.2, -0.7], [5, 1.4, 5.7], rock),
          poles([
            ...frame(0.62, 0.06),
            ...frame(-0.55, -0.03),
            ...frame(-1.6, 0.02),
            { a: [-wide - 0.1, 0.85, 1.75], b: [-wide + 0.55, 0.62, tall], r: 0.09 },
            { a: [wide + 0.1, 0.85, 1.75], b: [wide - 0.55, 0.62, tall], r: 0.09 },
          ]),
          wraps([
            { p: [-wide + 0.1, 0.62, tall + 0.08], u: [1, 0, 0], r: 0.19, h: 0.3 },
            { p: [wide - 0.05, 0.62, tall + 0.1], u: [1, 0, 0], r: 0.19, h: 0.3 },
          ]),
          // 天井の矢板。
          ...[0, 1, 2, 3, 4, 5].map((i) =>
            beam(
              -1.3 + i * 0.44,
              -2.2,
              tall + 0.24,
              -0.95 + i * 0.44,
              0.95 - 0.3 * chance(i, 1, 3),
              tall + 0.33,
              stuff.plank,
              chance(i, 2, 3) * 0.8,
            ),
          ),
          track(-2.3, 1.7),
          (x, y, z) => {
            put(box(x, y + 2.32, z - 1.2, wide + 0.4, 0.1, 1.6), stuff.dark)
            if (z < 0.4)
              put(
                Math.max(
                  z - 0.02 - 0.05 * cloud(x * 2, y * 2, 1),
                  Math.abs(x) - wide - 0.3,
                  Math.abs(y + 0.6) - 1.8,
                  -0.4 - z,
                ),
                stuff.rubble,
                x,
                y,
                0.2,
              )
          },
          ore(pile(-1.75, 1.15, 0.5, 0.3, 0.3, 9, 6)),
          // 垂れて固まる血。
          (x, y, z) => {
            for (const [a, l] of [
              [0.75, 0.75],
              [0.95, 0.45],
              [0.55, 0.3],
            ] as const)
              put(
                rod(x, y, z, [a, 0.72, tall + 0.05], [a + 0.02, 0.74, tall - l], 0.05, 0.034),
                stuff.vein,
              )
          },
        ),
        solids: [
          { x: -2.75, y: -0.9, w: 2.7, d: 2.7, z0: -0.6, z1: 4, stuff: 'stone' },
          { x: 2.75, y: -0.9, w: 2.7, d: 2.7, z0: -0.6, z1: 3.6, stuff: 'stone' },
          { x: 0, y: -1.4, w: 5, d: 2.2, z0: tall + 0.3, z1: 5, stuff: 'stone' },
          { x: 0, y: -2.6, w: 3.4, d: 0.5, z0: -0.6, z1: 3, stuff: 'stone' },
        ],
        glows: [
          { x: 1.4, y: 0.7, z: 1.9, kind: 'blood', power: 0.8, reach: 4 },
          { x: -0.4, y: 0.6, z: 3.8, kind: 'blood', power: 0.6, reach: 3.4 },
        ],
      },
    ],
    { moss: 0.3, seed: 12 },
  )
}
// 線路。枕木と、幅 0.7 m の鉄の軌条。y の向き。
export function track(y0: number, y1: number): Shape {
  return (x, y, z) => {
    if (z > 0.5) return
    const n = Math.floor(y / 0.6 + 0.5),
      e = y - n * 0.6,
      id = chance(n, 3, 4)
    const ends = Math.max(y0 - y, y - y1)
    put(
      Math.max(
        Math.abs(e + x * 0.06 * (id - 0.5)) - 0.1,
        Math.abs(x + 0.08 * (id - 0.5)) - 0.58,
        Math.abs(z - 0.0) - 0.065,
        ends,
      ),
      stuff.timber,
      x,
      y,
      id,
    )
    const p = Math.abs(x) - 0.35
    put(
      Math.max(
        Math.min(
          Math.max(Math.abs(p) - 0.034, Math.abs(z - 0.12) - 0.06),
          Math.max(Math.abs(p) - 0.06, Math.abs(z - 0.085) - 0.025),
        ),
        ends,
      ),
      stuff.iron,
      0,
      0,
      z > 0.16 ? 1 : 0.4,
    )
  }
}
