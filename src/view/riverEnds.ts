import type { Land } from '../game/model'
import { water } from '../world/terrain'
import { slab, flake } from './bluffs'
import { tone, type Paint } from './paint'
import { mat, noise } from './palette'

type Point = [number, number, number]

// 濡れた割れ口を暗く、層の上端には苔を残す。高さと割れの向きを対岸と揃えない。
function ledge(p: Paint, x: number, y: number, d: number, w: number, h: number) {
  const stone = noise(x * 5, y * 11) > 0.5 ? 0x827c68 : 0x6f7970
  const skew = noise(y * 7, x * 3) - 0.5
  const a: Point = [x - w, y, -0.09]
  const b: Point = [x + w * 0.89, y + 0.14 * d, -0.09]
  const c: Point = [x - w * 0.74, y + d * (0.95 + skew), -0.09]
  const e: Point = [x + w * 0.72, y + d * (0.83 - skew), -0.09]
  const i: Point = [x - w * 0.48, y + d * 0.12, h * (0.71 + skew * 0.5)]
  const j: Point = [x + w * 0.43, y + d * 0.24, h]
  const k: Point = [x - w * 0.52, y + d * (0.63 + skew * 0.54), h * 0.78]
  const l: Point = [x + w * 0.51, y + d * (0.52 - skew * 0.43), h * (0.72 - skew * 0.4)]
  slab(p, a, b, i, j, tone(stone, 0.79))
  slab(p, c, e, k, l, tone(stone, 0.51))
  slab(p, a, c, i, k, stone)
  slab(p, b, e, j, l, tone(stone, 0.68))
  slab(p, i, j, k, l, tone(stone, 1.31))
  slab(
    p,
    i,
    j,
    [i[0] - 0.14, i[1] + 0.11 * d, i[2] + 0.06],
    [j[0] - 0.09, j[1] + 0.16 * d, j[2] + 0.03],
    0x869043,
  )
}

// 村の湧き口では左から広く、林では反対側の深い割れ目から細く落ちる。
function source(p: Paint, x: number, y: number, woods: boolean) {
  const s = woods ? -0.76 : 1
  ledge(p, x - s * 1.18, y + 0.05, 1, 1.55, woods ? 0.79 : 1.14)
  ledge(p, x + s * 0.66, y + 0.18, 1, 0.92, woods ? 0.57 : 0.83)
  ledge(p, x - s * 1.52, y + 0.76, 1, 0.99, 0.69)
  flake(p, x + s * 1.22, y + 1.11, 0, 1.35, 0.24, 0x697661)
  flake(p, x - s * 0.74, y + 1.04, 0, 0.87, 0.66, 0x88907a)
  p.ground(x, y + 1.23, 0.001, 1.88, 1.05, 0x284c4a, mat.leaf)
  for (let i = 0; i < 11; i++) {
    const n = noise(i, y)
    const u = x + s * (i * 0.072 - 0.39)
    const z = (0.46 + n * 0.29) * (woods ? 0.71 : 1)
    p.rod(
      u,
      y + 0.73,
      z,
      (0.23 + n * 0.12) * s,
      0.55 + n * 0.23,
      -z,
      0.065 + n * 0.058,
      n > 0.52 ? 0xa8d3ca : 0x6da0a2,
    )
    p.ground(
      u + 0.27 * s,
      y + 1.36 + n * 0.48,
      0.013,
      0.1,
      0.09 + n * 0.23,
      0xd7e8d5,
      mat.leaf,
      0.21,
    )
  }
}

// 伏流は石の張り出しに向かって色を深くし、切れた泡の筋を巻き込む。
function sink(p: Paint, x: number, y: number, woods: boolean) {
  const s = woods ? 0.74 : -1
  ledge(p, x - s * 1.52, y - 0.61, -1, 1, 0.93)
  ledge(p, x + s * 0.33, y - 0.08, -1, 1.41, 0.57)
  flake(p, x + s * 1.28, y - 1.26, 0, 1.49, 0.46, 0x757663)
  const u = x - s * 0.29
  p.ground(u, y - 1.27, -0.006, 2.68, 2.29, 0x244547, mat.leaf)
  p.ground(u, y - 1.02, 0.002, 1.59, 0.91, 0x102628, mat.leaf)
  for (let i = 0; i < 18; i++) {
    const t = i * 0.188
    const r = 0.32 + i * 0.046
    p.ground(
      u + Math.cos(t) * r,
      y - 1.21 - Math.sin(t) * r,
      0.015,
      0.08,
      i < 10 ? 0.11 : 0.19,
      i % 4 === 0 ? 0xb1c8b1 : 0x6e9a94,
      0,
      -t,
    )
  }
}

function mouth(p: Paint, x: number, y: number, d: number, woods: boolean, low: boolean) {
  const scale = woods ? 0.73 : 1
  // 苔、湿土と砂礫の扇。陸側は靴底ほどの高さに抑えて野道の続きが読めるようにする。
  for (let i = 0; i < (low ? 20 : 36); i++) {
    const n = noise(i, y),
      r = noise(y, i)
    const u = x + (r - 0.5) * 12 * scale,
      v = y + d * (1.7 - n * (1.5 + 4.7 * r))
    const w = (1.2 - n * 0.54) * 1.96
    p.ground(u, v, -0.007, w, w * 0.87, n > 0.42 ? 0x68703a : 0x655940, mat.leaf, n)
    if (n < 0.7) flake(p, u, v, 0, 0.08 + 0.14 * r, n, 0x959177)
  }
  if (d > 0) source(p, x, y, woods)
  else sink(p, x, y, woods)
  for (const side of [-1, 1]) {
    const s = side * scale
    const reach = side === d ? 2.7 : 1.68
    flake(p, x + s * 2.42, y + d * 0.39, 0, scale * 1.21, 0.66, 0x686856)
    for (let j = 0; j < (low ? 7 : 17); j++) {
      const n = noise(j * side, y)
      const u = x + s * (2.19 + 1.73 * n),
        v = y + d * (0.09 + noise(y, j) * reach)
      const h = (d > 0 ? 0.63 : 1.05) * (1 + n * 0.52)
      p.rod(u, v, 0, 0.24, 0.07, h, 0.074, n < 0.67 ? 0x677737 : 0xb3a259)
      if (n > 0.53) p.rod(u + 0.24, v + 0.07, h, 0.03, 0, 0.16, 0.115, 0x744522)
      if (j < 4) flake(p, x + s * (1.87 + n), v, 0, scale * (0.45 + n * 0.62), n, 0x817e70)
    }
  }
}

const limits = [
  [439, 385, 1],
  [439, 552, -1],
  [561, 1280, 1],
  [561, 1792, -1],
] as const

// 1mの水面タイルの端から中心を得る。村の三案で流路は異なる。
export function riverEnds(
  p: Paint,
  g: Pick<Land, 'template' | 'generatorVersion'>,
  cx: number,
  cy: number,
  radius: number,
  low: boolean,
) {
  for (const [mid, y, d] of limits) {
    if (Math.abs(cx - mid) > radius + 10 || Math.abs(cy - y) > radius + 6) continue
    let x = 0,
      n = 0
    for (let i = mid - 8 + 0.5; i < mid + 8; i++) {
      if (water(i, y + d * 0.5, g.template, g.generatorVersion) === 'river') {
        x += i
        n++
      }
    }
    if (n) mouth(p, x / n, y, d, mid === 439, low)
  }
}
