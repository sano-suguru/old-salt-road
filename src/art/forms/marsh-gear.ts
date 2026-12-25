import { build, join } from '../bits.ts'
import { chance, clamp, cloud, fract, grain } from '../grain.ts'
import type { Part } from '../part.ts'
import { dye, egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { hull } from './marsh-hull.ts'
import { weeds } from './marsh-water.ts'
import { deck, net, poles, ropes, wraps, type P, type Pole } from './timberwork.ts'

const TAU = Math.PI * 2
const half = Math.PI / 2

const trap = (x: number, y: number, z: number, long: number, r: number) => {
  // x の向きへ細くなる籠。口は内側へ絞る。太い輪と縦の骨で形を見せる。
  if (Math.abs(x) > long + 0.4 || Math.hypot(y, z) > r + 0.4) return
  const t = (x + long) / (2 * long),
    w = t < 0.22 ? r * (1 - 1.2 * (0.22 - t)) : r * (1 - 0.82 * ((t - 0.22) / 0.78) ** 1.7),
    l = Math.hypot(y, z),
    a = Math.atan2(z, y)
  const ringed = [0.03, 0.28, 0.52, 0.76, 0.95].some((q) => Math.abs(t - q) * 2 * long < 0.045),
    stave = Math.abs(fract((a * 7) / TAU) - 0.5) > 0.36
  dye(
    Math.max(l - w - (ringed ? 0.045 : stave ? 0.018 : 0), w - 0.075 - l, Math.abs(x) - long) * 0.8,
    tone.hay,
    ringed ? 0.62 : stave ? 0.44 : 0.24,
    0.1,
  )
  put(Math.max(l - w + 0.05, x + long - 0.16, -x - long + 0.1), stuff.dark)
}
// 柳で編んだ鰻の筌。3つを杭へ掛けてある。
export function eelTrap(): Part {
  return build(
    [-1.2, -1.1, -0.8],
    [1.2, 1.2, 2.3],
    [
      {
        form: join(
          (x, y, z) => {
            trap(x * 0.98 + y * 0.2, y * 0.98 - x * 0.2 - 0.55, z - 0.3, 0.85, 0.3)
            trap(-x * 0.96 + y * 0.28, y * 0.96 + x * 0.28 + 0.42, z - 0.29, 0.8, 0.29)
            // 3つ目は竿から下げ、口を下に向ける。
            trap(z - 1.05, x + 0.1, y - 0.02, 0.7, 0.27)
          },
          poles([
            { a: [0.75, 0, -0.8], b: [0.7, -0.02, 2.1], r: 0.08 },
            { a: [-0.85, 0.05, -0.8], b: [-0.78, 0.02, 2], r: 0.075 },
            { a: [-0.95, 0.03, 1.9], b: [0.9, 0, 1.98], r: 0.055 },
          ]),
          ropes([{ a: [-0.1, 0.02, 1.95], b: [-0.1, 0.02, 1.7], r: 0.04 }]),
          wraps([
            { p: [0.7, -0.01, 1.95], r: 0.1, h: 0.18 },
            { p: [-0.78, 0.02, 1.92], r: 0.1, h: 0.18 },
          ]),
        ),
        solids: [{ x: 0, y: 0, w: 1.5, d: 1.1, z0: 0, z1: 0.75, look: false, stuff: 'soft' }],
      },
    ],
    { moss: 0.1 },
  )
}
export function netRack(): Part {
  return build(
    [-1.9, -0.9, -0.6],
    [1.9, 0.9, 2.6],
    [
      {
        form: join(
          poles([
            { a: [-1.6, -0.5, -0.6], b: [-1.45, 0.06, 2.35], r: 0.08 },
            { a: [-1.55, 0.55, -0.6], b: [-1.45, -0.08, 2.3], r: 0.075 },
            { a: [1.55, -0.5, -0.6], b: [1.5, 0.06, 2.15], r: 0.08 },
            { a: [1.62, 0.52, -0.6], b: [1.48, -0.08, 2.2], r: 0.075 },
            { a: [-1.75, 0, 2.15], b: [1.78, 0, 2.02], r: 0.07, bow: 0.04 },
            { a: [-1.55, 0.3, 1.05], b: [1.6, 0.3, 0.95], r: 0.05 },
          ]),
          wraps([
            { p: [-1.46, 0, 2.14], r: 0.12, h: 0.22 },
            { p: [1.49, 0, 2.04], r: 0.12, h: 0.22 },
          ]),
          net({ a: [-1.3, 0.07, 2.12], b: [0.55, 0.07, 2.06], drop: 1.75, sag: 0.16, seed: 2 }),
          net({
            a: [-0.1, -0.08, 2.1],
            b: [1.35, -0.08, 2.03],
            drop: 1.2,
            sag: 0.1,
            seed: 7,
            mesh: 0.2,
          }),
          // 網の浮き。
          (x, y, z) => {
            for (const [a, c] of [
              [-1, 0.45],
              [-0.55, 0.4],
              [-0.05, 0.5],
              [0.4, 0.42],
            ] as const)
              dye(egg(x - a, y - 0.14, z - c, 0.09, 0.07, 0.09), tone.drift, 0.6, 0.2)
          },
        ),
        solids: [
          { x: 0, y: 0, w: 3.1, d: 0.5, z0: 0, z1: 2, look: false, open: true, stuff: 'soft' },
        ],
      },
    ],
    { moss: 0.15 },
  )
}
export function boatWreck(): Part {
  return build(
    [-2.8, -1.7, -0.6],
    [2.8, 1.7, 2],
    [
      {
        form: join(
          hull({
            x: 0,
            y: 0,
            z: 0.72,
            long: 2.45,
            half: 0.92,
            deep: 0.85,
            roll: 0.42,
            turn: 0.12,
            gone: 0.5,
            seed: 8,
          }),
          poles([
            { a: [-0.3, 0.1, 0.2], b: [0.25, -1.5, 1.7], r: 0.07 },
            { a: [1.2, 1.35, 0.06], b: [2.3, 0.75, 0.12], r: 0.05 },
          ]),
          (x, y, z) => {
            // 船底に溜まった泥。
            const d = Math.max(Math.hypot(x / 2.1, (y + 0.1) / 0.75) - 1, 0)
            put(
              Math.max(z - 0.24 - 0.2 * (cloud(x * 1.2, y * 1.2, 4) - 0.5) + d, -0.6 - z, d - 0.1) *
                0.7,
              stuff.rubble,
              x,
              y,
              0.4,
            )
          },
          ropes([{ a: [2.38, 0.3, 0.95], b: [2.45, 1.4, 0.04], r: 0.045, sag: 0.1 }]),
        ),
        solids: [
          {
            x: 0,
            y: 0.1,
            w: 3.9,
            d: 1.5,
            z0: -0.6,
            z1: 0.8,
            look: false,
            stuff: 'wood',
            turn: 0.12,
          },
        ],
      },
    ],
    { moss: 0.6, grass: 0.24, seed: 8 },
  )
}
// 半ば沈んだ杭の列。長さ 3 m。
export function stakeRow(): Part {
  const list: Pole[] = Array.from({ length: 11 }, (_, i) => {
    const q = (k: number) => chance(i, k, 6),
      x = -1.45 + i * 0.29,
      tall = i === 4 || i === 5 ? 0.25 : 0.75 + 0.8 * q(1)
    return {
      a: [x, 0.1 * (q(2) - 0.5), -0.8],
      b: [x + 0.22 * (q(3) - 0.5), 0.3 * (q(4) - 0.5), tall],
      r: 0.1 + 0.03 * q(5),
      s: q(6),
    }
  })
  return build(
    [-1.8, -0.5, -0.8],
    [1.8, 0.5, 1.8],
    [
      {
        form: join(
          poles(list),
          poles([
            { a: [-1.55, 0.14, 0.55], b: [-0.3, 0.16, 0.5], r: 0.05 },
            { a: [0.3, 0.13, 0.42], b: [1.6, 0.14, 0.6], r: 0.05 },
          ]),
          weeds([
            [-1, 0.14, 0.62, 0.6],
            [0.9, 0.13, 0.6, 0.55],
          ]),
          wraps([
            { p: [-1.2, 0.02, 0.55], r: 0.15, h: 0.18 },
            { p: [1.15, 0.02, 0.55], r: 0.15, h: 0.18 },
          ]),
        ),
        solids: [{ x: 0, y: 0, w: 3, d: 0.3, z0: -0.8, z1: 1, look: false, stuff: 'wood' }],
      },
    ],
    { moss: 0.55 },
  )
}
// 刈った葦の束。立てて寄せ合わせ、上を縛る。
export function reedStack(): Part {
  return build(
    [-1.25, -1.2, -0.3],
    [1.25, 1.2, 2.7],
    [
      {
        form: (x, y, z) => {
          for (let i = 0; i < 9; i++) {
            const a = i * 2.4,
              r0 = i < 2 ? 0.12 : 0.62 + 0.18 * chance(i, 1, 4),
              r1 = i < 2 ? 0.05 : 0.18
            const base: P = [Math.cos(a) * r0, Math.sin(a) * r0, -0.1],
              top: P = [
                Math.cos(a + 0.2) * r1,
                Math.sin(a + 0.2) * r1,
                1.75 + 0.35 * chance(i, 2, 4),
              ]
            const d = rod(x, y, z, base, top, 0.27, 0.14)
            if (d > 0.4) {
              put(d, stuff.thatch)
              continue
            }
            const t = Math.atan2(y - base[1], x - base[0])
            put(
              d + (grain(t * 6, z * 0.8, i) - 0.5) * 0.09,
              stuff.thatch,
              z * 0.8,
              t * 0.5 + i,
              0.35 + 0.5 * chance(i, 4, 4),
            )
            // 開いた穂先。
            const e = rod(x, y, z, top, [top[0] * 2.4, top[1] * 2.4, top[2] + 0.42], 0.12, 0.28)
            put(Math.max(e, 0.1 - grain(x * 13, y * 13, z * 2) * 0.24), stuff.thatch, z, t, 0.75)
          }
          const l = Math.hypot(x, y)
          put(
            Math.max(Math.abs(l - 0.42) - 0.06, Math.abs(z - 1.42 - 0.05 * x) - 0.05),
            stuff.rope,
            Math.atan2(y, x) * 0.4,
            0,
          )
          // 1束だけ倒れている。
          const q = rod(x, y, z, [-0.9, 0.95, 0.16], [0.75, 1, 0.2], 0.17, 0.13)
          put(q + (grain(x * 1.2, z * 14, y * 14) - 0.5) * 0.07, stuff.thatch, x, z * 2 + y, 0.5)
          put(Math.max(q - 0.03, Math.abs(x + 0.1) - 0.05), stuff.rope, y, z)
        },
        solids: [{ x: 0, y: 0, w: 1.3, d: 1.3, z0: 0, z1: 1.9, stuff: 'soft' }],
      },
    ],
    { moss: 0.12 },
  )
}
const cask = (x: number, y: number, z: number, i: number) => {
  // x の向きに寝かせた樽。
  const l = Math.hypot(y, z),
    r = 0.27 + 0.05 * Math.cos(x * 2.6)
  if (l > r + 0.4 || Math.abs(x) > 0.95) return
  const a = Math.atan2(z, y)
  put(
    Math.max(l - r + (fract(a * 2.2) < 0.1 ? 0.025 : 0), Math.abs(x) - 0.55),
    stuff.plank,
    x,
    a * 0.35,
    chance(Math.floor(a * 2.2), i, 1) * 0.8,
  )
  for (const q of [-0.4, 0.4])
    put(Math.max(l - r - 0.03, Math.abs(x - q) - 0.04), stuff.iron, 0, 0, 0.5)
}
// 霧の中で鳴る浮き。樽3つの筏に、小さな鐘を吊る。
export function bellBuoy(): Part {
  return build(
    [-1.1, -1.2, -0.6],
    [1.1, 1.2, 2.5],
    [
      {
        form: join(
          (x, y, z) => {
            for (let i = 0; i < 3; i++) {
              const a = (i * TAU) / 3 + 0.3
              const p = x - Math.cos(a) * 0.52,
                q = y - Math.sin(a) * 0.52,
                t = a + half
              cask(p * Math.cos(t) + q * Math.sin(t), q * Math.cos(t) - p * Math.sin(t), z - 0.1, i)
            }
            // 胴の広がった鐘。
            const l = Math.hypot(x + 0.02 * z, y),
              t = (z - 1.12) / 0.56,
              out = 0.34 * (0.52 + 0.48 * (1 - clamp(t)) ** 2.2)
            dye(
              Math.max(l - out, 1.12 - z, z - 1.68, Math.min(out - 0.05 - l, z - 1.6)),
              t < 0.16 ? tone.wax : tone.verdigris,
              t < 0.16 ? 0.4 : 0.72,
              0.3,
            )
            put(rod(x, y, z, [0, 0, 1.55], [0.09, 0.03, 1.02], 0.036), stuff.iron, 0, 0, 0.5)
            put(egg(x - 0.09, y - 0.03, z - 1.0, 0.08, 0.08, 0.09), stuff.iron, 0, 0, 0.4)
          },
          poles([
            { a: [-0.55, -0.4, 0.3], b: [-0.05, -0.04, 2.12], r: 0.06 },
            { a: [0.6, -0.35, 0.3], b: [0.05, -0.04, 2.15], r: 0.06 },
            { a: [0.02, 0.62, 0.3], b: [0, 0.05, 2.18], r: 0.06 },
            { a: [-0.42, -0.28, 0.85], b: [0.45, -0.24, 0.88], r: 0.04 },
          ]),
          wraps([{ p: [0, -0.01, 1.96], r: 0.12, h: 0.26 }]),
          ropes([
            { a: [0, 0, 1.95], b: [0, 0, 1.66], r: 0.045 },
            { a: [0.75, 0.3, 0.2], b: [1, 0.95, -0.5], r: 0.045 },
          ]),
          deck({
            x0: -0.55,
            x1: 0.55,
            y0: -0.5,
            y1: 0.55,
            z: 0.44,
            along: 'x',
            wide: 0.22,
            seed: 3,
            gone: [3],
          }),
          weeds([[0.35, 0.72, 0.25, 0.6]]),
        ),
        solids: [{ x: 0, y: 0, w: 1.2, d: 1.2, z0: -0.4, z1: 1.8, look: false, stuff: 'wood' }],
      },
    ],
    { moss: 0.45 },
  )
}
