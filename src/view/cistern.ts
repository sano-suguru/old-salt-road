import type { Prop } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, tau, tone, white, beam, wood, cream, oak, iron } from './paint'

// 炭焼きの割板、砦の石板、クプファー鉱山の継いだ銅板、村の焼瓦、町の釉瓦、リート沼の茅。
// 汲み口の大きさと横木はどの土地でも同じ形にする。
type Source = { stone: number; roof: number; skin: number; rim: number }
const village: Source = { stone: 0xc5b48d, roof: 0xc0562c, skin: mat.tile, rim: 0xe5be8c }
const local: Record<string, Source> = {
  A: { stone: 0x928e75, roof: 0x82704f, skin: mat.shake, rim: 0xbf9153 },
  B: { stone: 0x90969a, roof: 0x546678, skin: mat.tile, rim: 0xa7b4b9 },
  C: { stone: 0xa78c78, roof: 0x528074, skin: mat.wood, rim: 0xca8e55 },
  D: village,
  E: { stone: 0xb2ab93, roof: 0x405d65, skin: mat.tile, rim: 0xd9b56c },
  F: { stone: 0x9e9777, roof: 0xc7a250, skin: mat.straw, rim: 0xe1c481 },
}
function cap(p: Paint, x: number, y: number, id: string, t: Source) {
  const rise = id === 'F' ? 0.78 : id === 'B' || id === 'E' ? 0.68 : 0.52
  const eave = id === 'F' ? 0.9 : 0.8
  const ridge = 2.21 + rise
  // 銅と茅の屋根は片側が落ち、骨だけが残る。
  const fallen = id === 'C' ? 1 : id === 'F' ? -1 : 0
  for (const s of [-1, 1]) {
    p.quad(
      x - 1.19,
      y,
      ridge,
      s === fallen ? 0.8 : 2.38,
      0,
      0,
      0,
      s * eave,
      -rise,
      tone(t.roof, s > 0 ? 1.1 : 0.77),
      t.skin,
      (s === fallen ? 0.8 : 2.38) / 8,
      Math.hypot(eave, rise) / 8,
    )
    p.box(x, y + eave * s, 2.07, 2.45, 0.155, 0.154, beam, mat.wood)
    if (id === 'F') p.box(x, y + eave * s, 2.13, 2.45, 0.134, 0.15, t.roof, mat.straw)
    for (const side of [-1, 1]) {
      p.rod(x + 1.19 * side, y, ridge, 0, s * eave, -rise, 0.132, t.rim)
      p.rod(x + 0.73 * side, y, 1.71, 0, s * 0.55, 0.45, 0.093, oak)
    }
    if (id === 'C' || id === 'F' || id === 'A')
      for (const u of [-0.76, 0, 0.76])
        p.rod(x + u, y, ridge + 0.034, 0, s * eave, -rise, 0.093, id === 'C' ? 0x9c6738 : beam)
  }
  p.box(x, y, ridge - 0.05, 2.53, 0.21, 0.16, id === 'B' ? iron : t.rim, mat.wood)
}
function grass(p: Paint, x: number, y: number, high: boolean) {
  for (let j = 0; j < 6; j++) {
    const u = noise(j, 31) - 0.5,
      v = noise(j, 48) - 0.5
    p.rod(
      x + u * 0.42,
      y + v * 0.42,
      0,
      u * 0.52,
      v * 0.52,
      (high ? 0.32 : 0.1) + noise(2, j) * 0.33,
      0.072,
      j % 2 ? 0x4c4838 : 0x6a644d,
    )
  }
}
function spring(p: Paint, x: number, y: number, id: string, t: Source) {
  // 抉った木の樋を石に挟み、湿った所にだけ草を残す。
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 0.27,
      h = [0.32, 0.55, 0.71, 0.59, 0.31][i]!
    p.box(
      x + u,
      y - 0.56,
      0.14,
      0.35,
      0.41,
      h,
      tone(t.stone, 0.65 + 0.23 * noise(84, i)),
      0,
      0.21 * u,
    )
    p.box(x + u, y - 0.56, h + 0.14, 0.29, 0.3, 0.044, i === 2 ? t.rim : 0x565243, 0, 0.21 * u)
  }
  const pipe = id === 'B' || id === 'C' || id === 'E'
  p.box(x, y - 0.333, 0.624, 0.233, 0.59, 0.17, pipe ? 0x53716a : wood, mat.wood)
  p.box(x, y - 0.054, 0.645, 0.265, 0.093, 0.207, pipe ? 0x99693d : beam)
  p.box(x, y, 0.691, 0.15, 0.045, 0.112, iron)
  grass(p, x - 0.73, y - 0.58, id === 'F')
  grass(p, x + 0.6, y - 0.78, id === 'A' || id === 'F')
  if (id === 'F' || id === 'A') grass(p, x - 0.95, y - 0.13, true)
  if (id === 'F')
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const u = x + side * (0.57 + i * 0.15),
          v = y - 0.53 - i * 0.11,
          h = 0.45 + noise(44, side * i) * 0.44
        p.rod(u, v, 0, side * 0.13, 0, h, 0.063, 0x776d56)
        p.rod(u + side * 0.13, v, h, side * 0.067, 0, 0.21, 0.103, 0x774732)
      }
  if (id === 'B' || id === 'D' || id === 'E')
    for (let i = 0; i < 3; i++)
      p.box(
        x + 0.41 * (i - 1),
        y + 0.87,
        0.011,
        0.4,
        0.365,
        0.035,
        tone(t.stone, i === 1 ? 0.65 : 0.85),
      )
}
// 水面は既存の水描画に残し、時刻で変わる流れと波紋だけを毎回作る。
export function jet(p: Paint, b: Prop) {
  const { x, y } = b
  const n = (Math.floor(p.seconds * 8) + Math.floor(noise(x, y) * 8)) % 4
  p.rod(x, y, 0.74, 0, 0.071, -0.09, 0.107, 0x689999)
  p.rod(x, y + 0.071, 0.65, 0, 0.061, -0.481, 0.088, 0x97c5b7)
  p.sprite(x, y + 0.097 + n * 0.014, 0.582 - 0.102 * n, 0.075, 0.144, 0xe4f0d3)
  const w = 0.223 + n * 0.131
  p.ground(x, y + 0.14, 0.195, w, w, 0xbdd5bd, mat.hoop)
  p.ground(x, y + 0.14, 0.193, 0.172, 0.14, white, mat.hoop)
}

function bucket(p: Paint, x: number, y: number) {
  p.box(x, y, 0.179, 0.377, 0.383, 0.354, oak, mat.wood)
  for (const z of [0.192, 0.486]) p.box(x, y, z, 0.417, 0.42, 0.063, iron)
  p.ground(x, y, 0.551, 0.295, 0.31, 0x78a9a3)
}
// 屋根のない井戸の汲み上げ。森は丸太のはねつるべ、砦は吊るし具を流用した鉄の腕、町は錆びた鉄の飾り枠。
function hoist(p: Paint, x: number, y: number, id: string, t: Source) {
  p.box(x, y, 0.55, 0.05, 0.05, id === 'A' ? 1.5 : 1.35, cream)
  if (id === 'A') {
    const px = x - 1.5,
      py = y - 0.5
    p.rod(px, py, -0.06, 0.06, 0, 2.15, 0.2, 0x5d5141)
    p.rod(px, py, 1.7, 0.24, 0.1, 0.55, 0.12, 0x5d5141)
    p.rod(px - 1.5, py - 0.5, 2.62, 3.05, 1.02, -0.62, 0.13, 0x6f6250)
    // 重りの石を縄で縛り付けてある。
    p.box(px - 1.35, py - 0.45, 2.1, 0.44, 0.4, 0.46, t.stone, 0, 0.4)
    p.box(px - 1.35, py - 0.45, 2.24, 0.47, 0.43, 0.06, 0x8d7a58, 0, 0.4)
    return
  }
  if (id === 'B') {
    p.box(x - 1.05, y, 0, 0.34, 0.36, 0.7, t.stone, mat.stone)
    p.rod(x - 1.05, y, 0.6, 0, 0, 2.2, 0.17, iron)
    p.rod(x - 1.05, y, 2.72, 1.35, 0, 0.08, 0.13, iron)
    p.rod(x - 1.05, y, 2, 0.78, 0, 0.72, 0.08, iron)
    for (let i = 0; i < 6; i++)
      p.box(x, y, 1.9 + i * 0.14, i % 2 ? 0.1 : 0.045, i % 2 ? 0.045 : 0.1, 0.12, 0x3b3834)
    return
  }
  const n = 7
  for (const turn of [0, Math.PI / 2])
    for (let i = 0; i < n; i++) {
      // 片側の一本は途中で折れている。
      if (turn && i > 3) continue
      const a = (Math.PI * i) / n,
        b = (Math.PI * (i + 1)) / n,
        r = 0.78
      p.rod(
        x - Math.cos(a) * r * Math.cos(turn),
        y - Math.cos(a) * r * Math.sin(turn),
        0.75 + Math.sin(a) * 1.55,
        (Math.cos(a) - Math.cos(b)) * r * Math.cos(turn),
        (Math.cos(a) - Math.cos(b)) * r * Math.sin(turn),
        (Math.sin(b) - Math.sin(a)) * 1.55,
        0.085,
        iron,
      )
    }
  p.box(x, y, 2.28, 0.24, 0.24, 0.12, iron)
  p.rod(x, y, 2.36, 0.05, 0, 0.44, 0.07, iron)
  for (const [u, v, h] of [
    [1.15, 0.2, 0.32],
    [0.95, 0.75, 0.22],
    [1.4, 0.62, 0.17],
  ] as const)
    p.box(x + u, y + v, -0.05, 0.42, 0.34, h, tone(t.stone, 0.8), mat.stone, u * 2)
}
export function cistern(p: Paint, b: Prop, cut: boolean) {
  const { x, y } = b,
    id = b.id[0]!,
    t = local[id] ?? village
  const pool = b.name === '湧水'
  const layers = pool ? 1 : cut ? 3 : 4
  const pieces = pool ? 12 : 14
  for (let layer = 0; layer < layers; layer++)
    for (let i = 0; i < pieces; i++) {
      const a = (tau * (i + 0.5 * (layer % 2))) / pieces
      const rim = layer + 1 === layers,
        wear = noise(i, layer)
      const r = (pool ? 664 : 707) / 1000
      const c = pool && i > 6 ? 0x7f8761 : t.stone
      p.box(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
        0.177 * layer,
        rim ? 0.325 : 0.274,
        pool ? 0.36 : 0.315,
        pool ? 0.23 + wear * 0.026 : 0.176,
        tone(c, (rim ? 0.94 : 0.63) + wear * 0.235),
        0,
        a,
      )
    }
  p.ground(x, y, 0.17, pool ? 1.15 : 1.26, pool ? 1.15 : 1.26, white, mat.water)
  if (pool) {
    spring(p, x, y, id, t)
    return
  }
  if (id === 'A' || id === 'B' || id === 'E') {
    bucket(p, x, y)
    if (!cut) hoist(p, x, y, id, t)
    return
  }
  // 滑車の足元は濡れて減った石。井戸を透かすときは低い縁と支柱の根だけを残す。
  for (const s of [-1, 1]) {
    p.box(x + s * 0.745, y, 0, 0.184, 0.234, cut ? 0.592 : 2.35, beam, mat.wood)
    p.box(x + s * 0.745, y, 0.225, 0.205, 0.241, 0.132, iron)
    p.box(
      x + s * 0.233,
      y + 0.837,
      0.008,
      0.46,
      0.344,
      0.031,
      tone(t.stone, s === 1 ? 0.697 : 0.802),
    )
    if (cut) continue
    p.box(x + s * 0.745, y, 1.48, 0.235, 0.258, 0.276, iron)
    p.rod(x + s * 0.745, y, 1.91, -s * 0.365, 0, 0.466, 0.108, oak)
  }
  // 桶は水際。屋根を外したときも紐を除いた同じ桶と箍が見える。
  bucket(p, x, y)
  if (cut) return
  p.box(x, y, 1.567, 2.18, 0.149, 0.145, oak, mat.wood)
  for (let j = 0; j < 5; j++)
    p.box(x - 0.168 + j * 0.084, y, 1.46, 0.077, 0.32, 0.36, j % 2 ? 0xd7b16b : 0x9f6735)
  p.box(x, y, 0.702, 0.083, 0.083, 0.84, cream)
  for (const s of [-1, 1]) p.rod(x, y, 0.717, 0.183 * s, 0, -0.19, 0.069, iron)
  p.box(x + 1.084, y, 1.18, 0.104, 0.103, 0.516, iron)
  p.box(x + 1.186, y, 1.121, 0.332, 0.109, 0.133, t.rim)
  cap(p, x, y, id, t)
}
