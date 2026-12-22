import { processTime } from '../game/machinery'
import type { Game, House, Pos, Prop } from '../game/model'
import { work } from '../game/items'
import { inside } from '../world/district'
import { mat, noise } from './palette'
import { type Paint, beam, cream, dark, iron, oak, rock, wood, tau } from './paint'

const sides = [-1, 1]
const breadth = 1.24
const mouth = 11.15

export function onGrate(h: House, x: number, y: number) {
  return (
    h.id === 'A-h0' &&
    h.name === '製材所' &&
    x >= h.x - mouth &&
    x <= h.x - h.w / 2 &&
    Math.abs(Math.abs(y - h.y) - breadth) < 0.48
  )
}

// 川に面した一棟だけ。北の取水口と南の落ち口を床下でつなぐ。
// 楡の両側を回り、道を横断するところには目の詰まった踏み板を渡す。
export function raceway(p: Paint, h: House) {
  const bank = h.x - mouth
  const wall = h.x - h.w / 2
  const span = wall - bank
  for (const side of sides) {
    const y = h.y + side * breadth
    // 床を開けずに水槽まで樋を辿れるよう、点検口には古い横板を戻しておく。
    const run = h.w / 2 + 0.19
    const length = run / 7
    p.ground(wall + 0.11 + run / 2, y, 0.077, run, 0.64, dark)
    for (let i = 0; i < 7; i++) {
      const u = wall + 0.11 + (i + 0.5) * length
      p.ground(u, y, 0.079, length - 0.045, 0.59, i % 3 ? 0x936a46 : 0x9c784f, mat.wood)
      if (i % 3 === 0) for (const s of sides) p.ground(u, y + s * 0.22, 0.083, 0.089, 0.06, iron)
    }
    p.ground(bank + span / 2, y, 0.004, span, 0.7, 0x8dcacc, mat.water)
    const blocks = Math.ceil(span / 0.8)
    for (const s of sides) {
      for (let i = 0; i < blocks; i++) {
        const a = noise(i, y + s)
        p.box(
          bank + ((i + 0.5) * span) / blocks,
          y + s * 0.411,
          0,
          span / blocks - 0.018,
          0.19,
          0.012 + a * 0.007,
          a < 0.35 ? 0x7d806b : rock,
          mat.stone,
        )
      }
      p.ground(bank + span / 2, y + s * 0.301, 0.009, span, 0.06, dark)
    }
    const boards = Math.ceil(span / 0.28)
    for (let i = 0; i < boards; i++) {
      const u = bank + ((i + 0.5) * span) / boards
      const path = Math.abs(u - (h.x - 8.12)) < 1.23
      if (path || i === boards - 1) {
        p.box(u, y, 0.009, span / boards - 0.02, 1.03, 0.016, i % 4 ? wood : oak, mat.wood)
        for (const s of sides) p.ground(u, y + s * 0.39, 0.029, 0.069, 0.067, iron)
      } else p.ground(u, y, 0.024, 0.083, 0.73, i % 4 ? beam : oak)
    }
  }
}

// 小さな下掛けの水輪。東に寄せた水槽から出る軸は挽き台の下をくぐって西の腕木へ。
const axle = 0.66
const offset = -0.48
const crankX = -0.84
const eccentric = 0.19
const link = 1.46
const high = Math.acos(-offset / (eccentric + link))
function undershot(p: Paint, x: number, y: number, angle: number, cut: boolean, cropped: boolean) {
  const left = cut ? 0.31 : -0.86
  const right = cropped ? 0.31 : 1
  if (left < right) p.box(x + (left + right) / 2, y, axle - 0.071, right - left, 0.142, 0.142, iron)
  for (const d of [1, 0.31, -0.68]) {
    p.box(x + d, y, 0.08, 0.13, 0.23, 0.54, beam)
    p.box(x + d, y, 0.54, 0.16, 0.24, 0.22, iron)
  }
  if (cropped) return
  p.box(x + 1.068, y, axle - 0.062, 0.059, 0.124, 0.124, 0xd6a564)
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * tau) / 8
    const u = Math.cos(a) * 0.47,
      v = Math.sin(a) * 0.47
    for (const d of [0.88, 0.43]) {
      if (i % 2 === 0) p.rod(x + d, y, axle, 0, u, v, 0.105, d > 0.7 ? oak : wood)
      p.rod(
        x + d,
        y + u,
        axle + v,
        0,
        Math.cos(a + tau / 8) * 0.47 - u,
        Math.sin(a + tau / 8) * 0.47 - v,
        0.095,
        d > 0.7 ? wood : beam,
      )
    }
    if (i % 2 === 0) {
      p.quad(
        x + 0.385,
        y + u * 0.72,
        axle + v * 0.72,
        0.54,
        0,
        0,
        0,
        u * 0.62,
        v * 0.62,
        i === 0 ? cream : oak,
        mat.wood,
        0.09,
        0.05,
      )
      p.rod(x + 0.385, y + u * 1.34, axle + v * 1.34, 0.54, 0, 0, 0.065, i === 0 ? oak : beam)
    }
  }
}

function trough(p: Paint, x: number, y: number, clogged: boolean, lift: number, phase: number) {
  p.ground(x, y, 0.082, 0.76, 3.1, dark)
  p.ground(x, y, 0.088, 0.63, 2.95, 0x94dbdd, mat.water)
  for (const s of sides) {
    p.box(x + s * 0.357, y, 0.079, 0.111, 3.05, 0.078, beam, mat.wood)
    for (let i = 0; i < 3; i++) p.ground(x, y + s * (1.42 - i * 0.21), 0.153, 0.69, 0.066, iron)
  }
  if (clogged) {
    // 枝の叉に葦と葉が掛かり、落ち口が詰まっている。
    for (let i = 0; i < 8; i++) {
      const a = noise(i, 5),
        b = noise(3, i)
      const z = 0.17 + 0.5 * b + lift * 0.17
      const v = y + 0.37 + a * 0.76
      const branch = i % 3 ? 0xe7b258 : beam
      p.rod(x - 0.39, v, 0.16, 0.81, (b - 0.5) * 0.84, z - 0.16, 0.098, branch)
      p.rod(x + 0.24, v + (b - 0.5) * 0.65, z - 0.045, -0.36, 0.21, 0.12, 0.064, branch)
      p.ground(
        x + (a - 0.5) * 0.59,
        v,
        z + 0.04,
        0.53,
        0.5,
        i % 2 ? 0xabb03f : 0x4b722d,
        mat.leaf,
        i,
      )
    }
  } else if (phase) {
    for (let i = 0; i < 6; i++) {
      const f = (Math.floor(phase * 8) * 0.1875 + i / 6) % 1
      p.ground(x + 0.19 * Math.cos(i * 4), y - 0.24 + f * 1.55, 0.101, 0.06, 0.24, 0xc6eeea)
    }
  }
}

function load(p: Paint, x: number, y: number, progress: number) {
  if (progress >= 1) {
    for (let i = -1; i <= 1; i++) {
      const u = x - 0.284 * i,
        v = y + i * 0.16
      p.box(u, v, 0.98, 0.207, 2.19, 0.162, i ? 0xe5ab5d : cream, mat.wood)
      for (const s of sides) p.box(u, v + s * 1.097, 0.98, 0.21, 0.03, 0.148, cream)
    }
  } else {
    const v = y + (progress - 0.5) * 1.19
    p.box(x, v, 0.98, 0.58, 2.16, 0.51, wood, mat.wood)
    for (const s of sides) {
      p.box(x, v + s * 1.09, 1.01, 0.52, 0.03, 0.46, cream)
      p.box(x, v + s * 1.112, 1.11, 0.28, 0.023, 0.25, oak)
      p.box(x - 0.24 * s, v, 1.45, 0.09, 2.12, 0.053, beam)
    }
    for (const d of sides)
      p.ground(x + d * 0.142, y + (v - y + 1.08) / 2, 1.5, 0.067, v - y + 1.08, dark)
  }
}

// 中央まで歩ける。人物の上に重なる部分は台の脚まで、水輪は別に切る。
function cutAt(p: Paint, b: Prop, a: Pos) {
  if (a.floor !== b.floor || Math.abs(a.x - b.x) > 2.8 || Math.abs(a.y - b.y) > 2.8) return 0
  const u = b.x - 0.2 - a.x,
    v = b.y - a.y
  const above =
    u * p.sin + v * p.cos > -0.4 && Math.abs(u * p.cos - v * p.sin) < 0.35 + 0.66 * Math.abs(p.cos)
  const table = above || (Math.abs(u) < 0.75 && Math.abs(v) < 1.14)
  const wheel = Math.abs(u + 0.855) < 0.49 && Math.abs(v + offset) < 0.78
  return Number(table) + 2 * Number(wheel)
}

export function saw(p: Paint, g: Game, b: Prop, phase: number) {
  const { x, y } = b
  const task = work(g)
  const pull =
    task && (task.name === '止め木を外す' || task.name === '水路のごみを払う')
      ? 1 - task.left / task.total
      : 0
  trough(p, x + 0.655, y, (b.stage ?? 0) < 2, b.stage ? pull : 0, phase)
  for (const s of sides) p.box(x - 0.2, y + s * 0.91, 0.08, 1.18, 0.27, 0.078, beam)
  // 何度も挽いた床に残る木屑。通路側を掃き、台の脚に沿って寄せる。
  for (let i = 0; i < 14; i++) {
    const u = noise(i, 11)
    p.ground(
      x - 0.75 + u * 0.38,
      y + (i % 2 ? 1 : -1) * (0.33 + noise(9, i)),
      0.081,
      0.09 + 0.12 * u,
      0.061,
      i % 3 ? 0xc58642 : cream,
      0,
      i * 2,
    )
  }
  let cut = cutAt(p, b, g.player)
  if (inside(g, g.player)?.id === 'A-h0') {
    for (const a of g.actors) {
      if (a.floor === b.floor && Math.abs(a.x - x) < 2.8 && a.hp > 0 && !a.z) cut |= cutAt(p, b, a)
      if (cut === 3) break
    }
  }
  const low = !!(cut & 1)
  // 2秒の製材音に3往復。偏心ピンと鋸枠の腕を一定長の連接棒で結ぶ。
  const angle = high + (phase % 2) * tau * 1.5
  undershot(p, x, y + offset, angle, low, !!(cut & 2))
  for (const s of sides) {
    const a = x - 0.2 + s * 0.515
    p.box(a, y, 0.08, 0.153, 0.24, low ? 0.39 : 2.3, beam, mat.wood)
    if (!low) p.box(a, y, 2.22, 0.17, 0.25, 0.11, iron)
    for (const d of sides)
      p.box(a - 0.17 * s, y + d * 0.91, 0.13, 0.177, 0.19, low ? 0.25 : 0.68, wood)
    if (low) continue
    p.box(a - 0.16 * s, y, 0.78, 0.22, 2.52, 0.2, oak, mat.wood)
    p.box(x - 0.2, y + 1.16 * s, 0.789, 0.93, 0.18, 0.19, wood)
  }
  if (low) return
  const u = offset + eccentric * Math.cos(angle),
    v = axle + eccentric * Math.sin(angle)
  const rise = Math.sqrt(link ** 2 - u * u)
  const top = v + rise
  p.rod(x + crankX, y + offset, axle, 0, u - offset, v - axle, 0.17, oak)
  p.rod(x + crankX, y + u, v, 0, -u, rise, 0.102, iron)
  p.box(x + crankX, y + u, v - 0.054, 0.15, 0.11, 0.11, cream)

  p.box(x - 0.2, y, 2.36, 1.39, 0.294, 0.153, wood, mat.wood)
  for (const z of [top - 1.6, top]) p.box(x - 0.27, y, z - 0.065, 1.208, 0.159, 0.13, oak)
  for (const d of sides) {
    p.box(x - 0.2 + d * 0.142, y, top - 1.6, 0.066, 0.22, 1.6, 0xb1c6ce)
    for (let i = 0; i < 9; i++)
      p.box(x - 0.2 + d * 0.142, y - 0.122, top - 1.47 + i * 0.156, 0.068, 0.1, 0.075, iron)
  }
  if (!b.stage) {
    const face = y + 0.2
    const wedge = x - 0.2 - pull * 0.19
    p.box(wedge, face, 1.32, 1.49, 0.27, 0.31, 0xedaa41, mat.wood)
    for (const s of sides) p.box(wedge + s * 0.49, face, 1.3, 0.087, 0.3, 0.34, 0x8b3521)
  } else if (b.ready) load(p, x - 0.2, y, 1 - (b.ready - g.time) / processTime)
}
