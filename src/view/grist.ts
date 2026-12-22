import { processTime } from '../game/machinery'
import type { Game, Prop } from '../game/model'
import { mat } from './palette'
import { type Paint, beam, dark, wood, oak, cream, iron, tau, tone } from './paint'

const sides = [-1, 1]

// 水輪の軸の端。臼床の下で大歯車を回す。
function cog(p: Paint, x: number, y: number, phase: number) {
  for (let i = 0; i < 12; i++) {
    const a = phase + (i * tau) / 12
    const u = Math.cos(a),
      v = Math.sin(a)
    const j = a + tau / 12
    if (i % 2 === 0) p.rod(x, y, 1.54, 0, u * 0.54, v * 0.54, 0.089, wood)
    p.rod(
      x,
      y + u * 0.54,
      1.54 + v * 0.54,
      0,
      (Math.cos(j) - u) * 0.54,
      (Math.sin(j) - v) * 0.54,
      0.108,
      beam,
    )
    p.rod(x, y + u * 0.5, 1.54 + v * 0.5, 0, u * 0.14, v * 0.14, 0.081, oak)
  }
}

// 八角に削った石臼。上石の掻き溝が水輪より速く巡る。
function stone(p: Paint, x: number, y: number, phase: number) {
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    const u = Math.cos(a),
      v = Math.sin(a)
    const dx = -v * 0.169,
      dy = u * 0.169
    if (p.sin * u + p.cos * v > 0) {
      const px = x + u * 0.407 - dx,
        py = y + v * 0.407 - dy
      p.quad(
        px,
        py,
        2.57,
        2 * dx,
        2 * dy,
        0,
        0,
        0,
        0.39,
        tone(0xb6a791, 0.75 - 0.2 * u + 0.1 * v),
        mat.stone,
      )
      p.quad(px + u * 0.006, py + v * 0.006, 2.71, 2 * dx, 2 * dy, 0, 0, 0, 0.041, dark)
    }
    if (i < 4) p.ground(x, y, 2.96, 0.815, 0.338, 0xd4c5a9, mat.stone, a)
  }
  for (let i = 0; i < 3; i++) {
    const a = -phase * 3 + (i * tau) / 3
    p.ground(x + Math.cos(a) * 0.298, y + Math.sin(a) * 0.298, 2.97, 0.21, 0.058, iron, 0, a + 0.31)
  }
}

function grain(p: Paint, x: number, y: number, left: number) {
  p.box(x, y, 3.122, 0.181, 0.181, 0.21, oak)
  p.box(x, y, 3.25, 0.52, 0.52, 0.2, wood, mat.wood)
  p.box(x, y, 3.44, 0.762, 0.762, 0.2, 0x984824, mat.wood)
  p.ground(x, y, 3.642, 0.66, 0.66, dark)
  for (const s of sides) {
    p.box(x + s * 0.338, y, 3.64, 0.081, 0.766, 0.059, oak)
    p.box(x, y + s * 0.338, 3.64, 0.607, 0.081, 0.059, oak)
    p.box(x + s * 0.22, y + 0.23, 2.88, 0.058, 0.062, 0.67, iron)
  }
  if (left <= 0) return
  const w = 0.27 + left * 0.35
  p.box(x, y, 3.646, w, w, 0.031 + left * 0.091, 0xe9a22b)
  for (let i = 0; i < 8; i++) {
    const u = Math.cos(i * 2.4) * w * 0.273,
      v = Math.sin(i * 2.4) * w * 0.273
    p.ground(x + u, y + v, 3.681 + left * 0.091, 0.073, 0.052, i % 3 ? cream : 0x9d5423, 0, i)
  }
  p.box(x, y, 3.68 + left * 0.09, 0.48 * w, 0.46 * w, 0.07, 0xffcf48)
  p.rod(x, y, 2.97, 0, 0, 0.28, 0.108, 0xffc035)
}

// 投入直後はまず樋を満たす。全工程の1/40で白い筋が受け皿に届く。
const filling = 1 / 40
function flour(p: Paint, x: number, y: number, left: number | undefined, phase: number) {
  const z = 2.442
  p.box(x, y, z - 0.14, 0.86, 0.631, 0.14, beam, mat.wood)
  p.ground(x, y, z + 0.003, 0.77, 0.525, 0x6f472e)
  for (const s of sides) {
    p.box(x + s * 0.398, y, z, 0.07, 0.64, 0.115, oak)
    p.box(x, y + s * 0.29, z, 0.754, 0.063, 0.115, wood)
  }
  if (left === undefined || left > 1 - filling) return
  if (left > 0) {
    const q = 1 - left
    p.box(x, y, z + 0.009, 0.621, 0.42, 0.079 + 0.114 * q, 0xead29e)
    p.box(x, y, z + 0.08 + 0.11 * q, 0.24 + 0.15 * q, 0.23, 0.081, 0xffeed0)
    p.rod(x, y - 0.225, z + 0.227, 0, 0.195, -0.105, 0.059 + 0.04 * Math.sin(phase * 10), cream)
  } else {
    // 粉を入れた麻袋は口を絞り、使い古した赤い紐を見せる。
    for (const s of sides) {
      const u = x + s * 0.196,
        v = y - s * 0.022
      p.box(u, v, z + 0.005, 0.327, 0.321, 0.41, s < 0 ? 0xf3e2b8 : 0xe8c495)
      p.box(u, v, z + 0.386, 0.241, 0.254, 0.112, cream)
      p.box(u, v, z + 0.492, 0.192, 0.169, 0.071, 0x942e1e)
      p.box(u, v, z + 0.557, 0.235, 0.186, 0.102, 0xfbe9bf, 0, 0.46 * s)
    }
  }
}

export function grist(p: Paint, g: Game, b: Prop, phase: number) {
  const mill = g.houses.find((h) => h.id === 'D-h6')
  const { x, y } = b
  // 地割りで幅が変わる粉屋の西壁に梁を渡し、軸受けと壁の間は歩けるようにする。
  const wall = mill ? mill.x - mill.w / 2 : x + 1.5
  const span = wall - x - 0.6
  const u = x + 1.005
  const left = b.ready === undefined ? undefined : Math.max(0, (b.ready - g.time) / processTime)
  cog(p, x + 0.651, y, phase)
  p.box(x + 0.6 + span / 2, y, 2.19, span, 0.356, 0.228, beam, mat.wood)
  p.box(u, y - 0.2, 2.408, 0.74, 1.02, 0.162, wood, mat.wood)
  p.box(x + 0.657, y, 1.692, 0.157, 0.267, 0.537, wood)
  p.rod(x + 0.631, y, 1.778, 0, 1.47, 0.654, 0.132, wood)
  stone(p, u, y - 0.25, phase)
  grain(p, u, y - 0.25, left ?? 0)
  // 南へ延びる粉樋。穀物入れから落ちた粒を挽いて受け皿まで送る。
  p.quad(u - 0.137, y + 0.14, 2.824, 0.274, 0, 0, 0, 1.194, -0.16, oak)
  for (const s of sides) {
    p.rod(u + s * 0.142, y + 0.14, 2.846, 0, 1.194, -0.16, 0.094, beam)
    p.rod(u + s * 0.233, y + 0.14, 2.51, 0, 1.375, -0.118, 0.147, wood)
  }
  if (left && left < 1) {
    const flow = Math.min(1, (1 - left) / filling)
    p.quad(u - 0.067, y + 0.14, 2.84, 0.134, 0, 0, 0, 1.194 * flow, -0.16 * flow, cream)
  }
  flour(p, u, y + 1.56, left, phase)
}
