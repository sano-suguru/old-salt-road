import type { Prop } from '../game/model'
import { type Paint, beam, dark, wood, oak, cream, rock, iron, tau, tone } from './paint'
import { mat, noise } from './palette'

const moss = 0x767b3a,
  lime = 0xd5cba8

// 片輪が空を向いたまま、道の外で荷台が横倒しになった。外れた方は塩袋のそば。
function wheel(p: Paint, x: number, y: number, z: number, broken: boolean) {
  p.box(x, y, z - 0.13, 0.26, 0.26, 0.28, beam)
  p.box(x, y, z + 0.15, 0.18, 0.18, 0.07, iron)
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16,
      b = (tau * (i + 1)) / 16
    const u = Math.cos(a),
      v = Math.sin(a)
    if (broken && i > 9 && i < 14) continue
    for (const r of [0.61, 0.51]) {
      p.rod(
        x + r * u,
        y + r * v,
        z,
        r * (Math.cos(b) - u),
        r * (Math.sin(b) - v),
        0,
        0.125,
        r > 0.6 ? iron : oak,
      )
    }
    if (i % 2 === 0) p.rod(x, y, z, u * 0.5, v * 0.5, 0, 0.075, wood)
  }
}

function wreck(p: Paint, x: number, y: number, cut: boolean) {
  const h = cut ? 0.46 : 1.36
  p.ground(x, y, 0.006, 3.6, 1.6, 0x695038, mat.plaster, 0.04)
  for (let i = 0; i < 5; i++) {
    const z = (i * h) / 5
    p.box(x + 0.15, y - 0.4 + z * 0.22, z, 2.3, 0.13, h / 5 - 0.02, i % 2 ? oak : wood, mat.wood)
  }
  for (const side of [-1, 1]) {
    p.rod(x + 0.87 * side, y - 0.48, 0, 0, 0.3, h, 0.18, beam)
    p.rod(
      x - 0.68,
      y - 0.36 + h * (side + 1) * 0.12,
      side === 1 ? h : 0.12,
      -1.7,
      0.03,
      side === 1 ? -h + 0.08 : -0.09,
      0.16,
      wood,
    )
    for (let i = 0; i < 3; i++) {
      const u = x - 0.53 + i * 0.72
      const base = side === 1 ? h : 0.08
      p.box(u, y + 0.26, base, 0.69, 0.85, 0.115, i === 1 ? 0xb7753f : oak, mat.wood)
    }
    p.box(x + 1.3, y + 0.15, Math.max(0, h / 2 + 0.1 * side), 0.15, 0.96, 0.15, oak)
  }
  p.box(x + 0.36, y - 0.45, 0, 0.19, 0.19, h + 0.15, iron)
  if (!cut) wheel(p, x + 0.36, y - 0.44, h + 0.18, false)
  wheel(p, x - 1.6, y + 0.95, 0.1, true)
  // 灰布の赤い縫い目と、口を割った袋からこぼれた塩。
  for (const n of [0, 1, 2]) {
    const u = x + n * 0.53 - 0.55,
      v = y + 0.6 + n * 0.26
    p.box(u, v, 0.08, 0.54, 0.73, 0.29, 0xd4b684, mat.plaster, -0.25)
    p.box(u, v, 0.37, 0.44, 0.6, 0.084, 0xefd69e, 0, -0.25)
    p.box(u, v, 0.454, 0.105, 0.61, 0.023, 0xa33828, 0, -0.25)
  }
  for (let i = 0; i < 30; i++) {
    const s = noise(i, 2)
    p.ground(
      x + 0.61 + noise(i, 7) * 1.12,
      y + 1.1 + noise(i, 6) * 0.76,
      0.024,
      0.04 + s * 0.14,
      0.087,
      0xffefd6,
      0,
      s * 3,
    )
  }
}

// 詰所の窓と同じ赤。紋章の旗が裂け、横道側には外した柵が残る。
function watchpost(p: Paint, x: number, y: number, cut: boolean) {
  if (!cut) {
    p.box(x, y, 1.82, 0.11, 0.11, 1.63, beam)
    p.box(x, y, 3.42, 0.18, 0.18, 0.22, 0xdfb353)
    p.rod(x, y, 3.31, 1.25, 0, 0, 0.087, wood)
    for (let i = 0; i < 7; i++) {
      const u = x + 0.22 + i * 0.14,
        v = y + Math.sin(i * 0.87) * 0.082
      const z = i % 3 === 0 ? 2.42 : 2.13 + noise(i, y) * 0.28
      p.box(u, v, z, 0.144, 0.044, 3.3 - z, tone(0x923c32, 0.87 + i * 0.04))
      p.box(u, v, 2.76, 0.148, 0.061, 0.132, cream)
      if (i === 3) p.box(u, v, 2.48, 0.146, 0.068, 0.67, cream)
    }
  }
  for (const n of [0, 1]) {
    p.box(
      x - 0.69 + n * 0.07,
      y + 0.22 + n * 0.11,
      0.025 + n * 0.11,
      1.79,
      0.13,
      0.11,
      n === 0 ? beam : wood,
      mat.wood,
      n === 0 ? -0.15 : 0.15,
    )
  }
  for (const d of [-1, 1]) {
    p.rod(x + d * 0.2, y + 0.17, 0.19, 0.05, 0.07, 0.37, 0.11, oak)
  }
}

function fence(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w, h } = b,
    vertical = h > w,
    length = Math.max(w, h)
  const n = Math.ceil(length / 1.1),
    step = length / n
  if (b.id === 'D-toll-west') watchpost(p, x - length / 2 + step / 2, y, cut)
  for (let i = 0; i < n; i++) {
    const r = noise(x + i, y),
      d = step * (i + 0.5) - length / 2
    const u = x + (vertical ? 0 : d),
      v = y + (vertical ? d : 0)
    const tall = i === 0 || i === n - 1
    const z = cut ? 0.32 : (tall ? 1.6 : 1.28) + r * 0.12
    const a = vertical ? Math.PI / 2 : 0
    p.box(u, v, 0, step, 0.42, z, 0x9a9580, mat.stone, a)
    p.box(u, v, z, step - 0.018, 0.55, 0.145, r > 0.49 ? 0x9b9957 : 0xb4a98c, mat.plaster, a)
    if (r > 0.52) {
      for (const offset of [-0.28, 0, 0.28])
        p.box(
          u + (vertical ? 0 : offset),
          v + (vertical ? offset : 0),
          z - 0.2 * r,
          0.28,
          0.45,
          0.24 * r,
          moss,
          mat.leaf,
          a,
        )
    }
    if (!cut && tall) p.box(u, v, z + 0.15, 0.4, 0.4, 0.19, rock)
  }
}

function grave(p: Paint, b: Prop) {
  const { x, y } = b
  const r = noise(x, y)
  const base = b.open ? y - 0.83 : y
  const stone = tone(rock, 0.84 + 0.4 * r)
  const height = 0.8 + r * 0.61
  p.box(x, base, 0, 0.71, 0.46, 0.18, 0x767458, mat.stone)
  p.box(x, base, 0.18, 0.53, 0.37, 0.16, stone)
  if (r < 0.33 && !b.open) {
    p.box(x, base, 0.34, 0.56, 0.24, height - 0.34, stone, mat.plaster)
    p.box(x, base, height, 0.39, 0.21, 0.16, lime)
    p.box(x, base, height - 0.31, 0.077, 0.25, 0.34, dark)
    p.box(x, base, height - 0.21, 0.3, 0.26, 0.07, dark)
  } else {
    p.box(x, base, 0.34, 0.27, 0.23, height - 0.24, stone, mat.plaster)
    p.box(x, base, height - 0.31, 0.79, 0.25, 0.24, stone)
    p.box(x, base, height - 0.07, 0.32, 0.26, 0.06, lime)
  }
  if (!b.open) {
    for (let n = 0; n < 4; n++) {
      const t = noise(n, x + y)
      p.ground(
        x - 0.06 + t * 0.11,
        y + 0.39 + n * 0.29,
        0.011,
        0.69 + t * 0.13,
        0.32,
        r > 0.43 ? 0x79613c : 0x797537,
        mat.plaster,
        r * 0.08,
      )
    }
    if (r > 0.58)
      for (let n = -1; n <= 1; n++) {
        p.rod(x, y + 0.42, 0, n * 0.18, 0.38, 0.07, 0.073, moss)
        p.box(x + n * 0.18, y + 0.83, 0.063, 0.118, 0.14, 0.085, n === 0 ? cream : 0xd89053)
      }
    return
  }
  // 墓穴内側の段差と片側に積み上げた土、穴に落ちたままの布の切れ端。
  p.ground(x, y + 0.21, 0.018, 1.27, 1.79, 0x583521, mat.plaster)
  p.ground(x, y + 0.23, 0.026, 1.02, 1.58, 0x492a1d)
  p.ground(x, y + 0.23, 0.033, 0.85, 1.31, 0x1c1414)
  p.ground(x + 0.22, y + 0.59, 0.046, 0.18, 0.39, 0xc5ae89, mat.plaster, 0.42)
  p.ground(x + 0.12, y + 0.69, 0.05, 0.34, 0.11, 0x978574, 0, -0.14)
  for (const side of [-1, 1]) {
    p.box(x + side * 0.56, y + 0.19, 0.031, 0.11, 1.68, 0.1, wood, mat.wood)
    p.box(x, y + side * 0.82 + 0.19, 0.031, 1.19, 0.09, 0.12, beam)
  }
  for (let i = 0; i < 16; i++) {
    const s = noise(i, x),
      t = noise(i, y)
    p.box(
      x + 0.7 + t * 0.38,
      y - 0.52 + i * 0.1,
      0,
      0.15 + s * 0.34,
      0.25,
      s * 0.27 + 0.061,
      0x835432,
      mat.plaster,
      t,
    )
  }
  p.box(x - 0.73, y + 0.15, 0.016, 0.37, 0.14, 0.42, iron, 0, -0.33)
  p.rod(x - 0.73, y + 0.15, 0.31, -0.32, 0.14, 1.04, 0.093, oak)
  p.rod(x - 1.23, y + 0.29, 1.35, 0.33, 0, 0, 0.1, beam)
}

// 水輪の下手。両端の石積みは水路と粉屋の壁まで続き、横板の下だけに水が抜ける。
function weir(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w } = b
  const height = cut ? 0.45 : 1.52
  const bay = w / 2 - 0.21
  p.ground(x, y - 0.36, 0.021, 2.69, 2.22, 0x659ca0, mat.water)
  p.ground(x - 0.61, y + 0.92, 0.019, 2.61, 1.35, 0x6d9891, mat.water, -0.18)
  for (const side of [-1, 1]) {
    const u = x + side * bay
    p.box(u, y, 0, 0.49, 0.69, height, 0x88826c, mat.stone)
    p.box(u, y, height, 0.58, 0.75, 0.14, 0xb8ad91, mat.plaster)
    p.box(u, y + 0.05, height + 0.13, 0.41, 0.54, 0.075, moss, mat.leaf)
    const brace = x + side * 1.05
    p.box(brace, y, 0, 0.25, 0.58, height + 0.25, beam, mat.wood)
    p.box(brace, y, height + 0.11, 0.29, 0.63, 0.079, iron)
    if (!cut)
      for (const face of [-1, 1]) {
        p.rod(brace, y + face * 0.22, height - 0.12, u - brace, 0, -height + 0.24, 0.15, wood)
        p.box(brace, y + face * 0.31, 1.22, 0.12, 0.07, 0.12, iron)
      }
  }
  const count = cut ? 2 : 6
  for (let i = 0; i < count; i++) {
    const step = (height - 0.12) / count
    p.box(
      x,
      y,
      0.12 + step * i,
      w - 0.52,
      0.34,
      step - 0.01,
      i < 2 ? 0x574636 : i % 2 ? oak : wood,
      mat.wood,
    )
  }
  p.box(x, y, height, w - 0.58, 0.46, 0.09, beam)
  for (let j = 0; j < 18; j++) {
    const u = x - 0.9 + noise(j, y) * 1.6
    const t = noise(j, x)
    p.ground(
      u - t * 0.66,
      y + 0.22 + t,
      0.032,
      0.056,
      0.3,
      noise(x, j) > 0.45 ? 0xafd1bf : 0x79b6ba,
      0,
      0.47,
    )
    p.sprite(u, y + 0.3 + t * 0.3, 0.06 + t * (1 - t) * 0.7, 0.08, 0.08, 0xf2f1d5)
  }
}

export function bridgehead(p: Paint, b: Prop, cut: boolean) {
  if (b.kind === 'grave') grave(p, b)
  else if (b.id === 'D-lane-weir') weir(p, b, cut)
  else if (b.id === 'D-wreck') wreck(p, b.x, b.y, cut)
  else if (b.name === '墓地の石塀' || b.name === '橋番の石垣') fence(p, b, cut)
  else return false
  return true
}
