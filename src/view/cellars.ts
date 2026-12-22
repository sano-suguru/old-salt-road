import { isChannel } from '../world/space'
import type { Prop } from '../game/model'
import { type Paint, beam, cream, dark, iron, oak, rock, tau, tone, wood } from './paint'
import { mat, noise } from './palette'

const sides = [-1, 1]
const copper = 0x568c80,
  brass = 0xdba85a,
  soot = 0x292832,
  lime = 0xc4ccb6
const settings: Record<string, { light: number[]; floor: number; line: number; ledge: number }> = {
  A: { light: [0.66, 0.61, 0.57], floor: 0x94755c, line: 0x4a3934, ledge: 0x624c3b },
  B: { light: [0.51, 0.59, 0.7], floor: 0x8a959a, line: 0x53635d, ledge: 0x535957 },
  C: { light: [0.58, 0.65, 0.65], floor: 0x80726b, line: 0x6b5445, ledge: 0x523d37 },
  E: { light: [0.67, 0.64, 0.58], floor: 0xa68765, line: 0x65503e, ledge: 0x675046 },
  F: { light: [0.48, 0.67, 0.75], floor: 0x809795, line: 0x3e6968, ledge: 0x465754 },
}

// 輪郭の欠けた一枚を床へ貼る。小さな煤や水染みにも模様を丸ごと使う。
function stain(p: Paint, x: number, y: number, z: number, w: number, h: number, color: number) {
  p.quad(x - w / 2, y - h / 2, z, w, 0, 0, 0, h, 0, color, mat.leaf, 1, 1)
}

function path(p: Paint, area: string, x: number, y: number) {
  const { floor, line } = settings[area]!
  // 坑道の軌道は炉屋の描画と共有し、ここでは道床だけを敷く。
  const rough = area === 'C' || area === 'A'
  p.ground(x, y, -0.056, 28, 12, line, mat.stone)
  const tile = rough ? 2 : 1
  for (let row = 0; row < 12; row++)
    for (let i = 0; i < 28; i += tile) {
      const a = x + i - 14 + tile / 2,
        b = y + row - 5.5
      const variation = noise(a, b)
      p.ground(
        a,
        b,
        -0.031,
        tile - (rough ? 0 : 0.04),
        rough ? 1 : 0.96,
        tone(floor, 0.83 + variation * 0.21),
        area === 'E' ? mat.wood : mat.plaster,
      )
      if (variation > 0.81) stain(p, a, b, -0.018, 1.8, 1.12, line)
    }
  for (const s of sides) {
    p.ground(x, y + s * 5.32, -0.012, 27.6, 0.95, line, mat.stone)
    p.ground(x + s * 13.39, y, -0.011, 0.74, 11, line, mat.stone)
  }
  if (area === 'E' || area === 'A') {
    const offset = area === 'A' ? -1.42 : 0
    const start = area === 'A' ? -8 : 0
    for (let j = -22; j <= 22; j++) {
      const u = x + j * 0.5,
        v = y + offset * Math.min(1, (22 - Math.abs(j)) / 4)
      const k = noise(j, 117)
      if (area === 'A') stain(p, u, v, 0.004, 1.25, 1.84, tone(0x453b37, 0.87 + k * 0.22))
      if (j > start || area === 'E')
        for (const s of sides)
          p.ground(
            u,
            v + s * 0.551,
            0.009,
            0.541,
            0.157,
            k > 0.32 ? line : 0x86654c,
            0,
            Math.abs(j) > 18 ? Math.sign(j) * (-offset * 0.36) : 0,
          )
      if (k < 0.44)
        p.ground(
          u,
          v + (k - 0.25) * 2,
          0.012,
          0.113,
          0.248,
          area === 'A' ? soot : 0x594a3d,
          0,
          -0.43,
        )
    }
  }
  if (area === 'B') {
    for (let j = 0; j < 31; j++) {
      const u = x + 8 + noise(139, j) * 4,
        v = y + noise(93, j) * 0.6
      p.ground(u, v - 1.48, 0.011, 0.231, 0.52, 0x404143, 0, 0.12)
      if (j % 3 === 0) p.ground(u, v - 1.49, 0.022, 0.097, 0.38, 0x789083, 0, 0.12)
    }
    for (const s of sides)
      for (let j = 0; j < 56; j++) {
        const u = x + s * (6 + noise(j, 7) * 2),
          v = y + s * (3.53 + noise(29, j) * 1.31)
        p.ground(
          u,
          v,
          0.003 + 0.0004 * j,
          0.448,
          0.066,
          j % 3 === 0 ? cream : 0xc59e59,
          0,
          noise(j, 9) * tau,
        )
      }
  }
  if (area === 'F') {
    // 鎖は mill.ts で上下する。両端の竪枠は鎖を下げたあとも渡り板に残る。
    for (const s of sides) {
      const u = x - 5 + s * 0.72
      p.box(u, y + 2, 0.032, 0.137, 0.162, 1.267, copper)
      for (const z of [0.052, 1.139]) p.box(u, y + 2, z, 0.203, 0.211, 0.15, brass)
      p.box(u, y + 2, 1.287, 0.108, 0.126, 0.156, iron)
    }
    for (const u of [-5, 0, 5]) {
      for (let j = -4; j <= 4; j++) {
        p.ground(x + u, y + 2.4 + j * 0.251, 0.017, 1.921, 0.239, j % 3 ? 0x966746 : oak, mat.wood)
        for (const s of sides)
          p.ground(x + u + s * 0.811, y + 2.4 + j * 0.251, 0.023, 0.077, 0.077, iron)
      }
    }
    for (let j = -11; j <= 11; j++) {
      p.ground(x + j, y - 1.48, 0.003, 0.979, 1.11, 0x96a29c, mat.stone)
      for (const s of sides) p.ground(x + j, y - 1.48 + s * 0.544, 0.011, 0.99, 0.084, copper)
    }
  }
}

function niche(p: Paint, x: number, y: number, d: number, area: string, j: number) {
  const timber = area === 'A' || area === 'E'
  const mining = area === 'C'
  const base = timber ? beam : mining ? 0x61473c : 0x637772
  const cap = timber ? oak : area === 'F' ? copper : rock
  const inside = y - d * 0.323
  p.box(x, inside, 0.06, 0.441, 0.475, 2.49, base, timber ? mat.wood : mat.stone)
  p.box(x, inside, 0.054, 0.594, 0.639, 0.314, cap, mat.stone)
  p.box(x, inside, 2.237, 0.609, 0.636, 0.349, cap)
  if (timber || mining) {
    for (const s of sides)
      p.rod(x + s * 0.11, inside, 1.46, s * 0.74, 0, 0.918, 0.193, timber ? oak : wood)
    p.box(x, inside, 2.453, 3.067, 0.456, 0.241, base, mat.wood)
  }
  if (j === 4) return
  const u = x + 1.5
  if (area === 'A') {
    p.box(u, inside, 0.316, 2.62, 0.153, 1.783, 0x413539, mat.wood)
    for (let n = -3; n <= 3; n++) {
      const h = 1.134 + noise(j, n) * 0.467
      p.box(
        u + n * 0.349,
        inside - d * 0.123,
        0.271,
        0.322,
        0.106,
        h,
        tone(wood, 0.73 + noise(n, j) * 0.5),
        mat.wood,
      )
      if (n % 2) p.box(u + n * 0.349, inside - d * 0.21, h + 0.099, 0.066, 0.072, 0.071, iron)
    }
    p.box(u, inside - d * 0.182, 0.362, 2.612, 0.122, 0.156, dark)
    p.box(u, inside - d * 0.182, 1.419, 2.619, 0.126, 0.119, beam)
  } else if (area === 'C') {
    for (let n = 0; n < 7; n++) {
      const h = 0.45 + 1.77 * noise(n, j)
      const u1 = u - 1.11 + n * 0.365
      p.box(
        u1,
        inside,
        0.076,
        0.506,
        0.493,
        h,
        tone(0x786154, 0.71 + 0.6 * noise(j, n)),
        mat.plaster,
      )
      p.box(u1, inside - d * 0.241, h * 0.63, 0.407, 0.218, 0.238, n % 3 ? copper : 0xc47839)
    }
  } else if (area === 'E') {
    p.box(u, inside, 0.411, 2.52, 0.389, 1.619, 0x523830, mat.wood)
    for (let shelf = 0; shelf < 3; shelf++) {
      const z = 0.525 + shelf * 0.544
      p.box(u, inside - d * 0.093, z, 2.553, 0.635, 0.11, oak)
      for (let i = -2; i <= 2; i++) {
        const k = noise(j * 3 + shelf, i)
        if (k < 0.26) continue
        const col = k > 0.75 ? 0xca6335 : k > 0.55 ? 0x57766b : 0xc7a666
        p.box(u + i * 0.453, inside - d * 0.253, z + 0.111, 0.394, 0.256, 0.265, col, mat.wood)
        p.box(u + i * 0.453, inside - d * 0.253, z + 0.111, 0.077, 0.274, 0.276, cream)
      }
    }
  } else {
    // 錠の掛かる換気口と、緑青の溜まる暗渠。奥は透明にせず黒く塞ぐ。
    const h = area === 'F' ? 1.16 : 0.724,
      z = area === 'F' ? 0.029 : 1.299
    p.box(u, inside, z, 1.788, 0.147, h, 0x15272b)
    for (let i = -3; i <= 3; i++) {
      p.box(
        u + i * 0.245,
        inside - d * 0.113,
        z,
        0.081,
        0.102,
        h + 0.265,
        area === 'F' ? copper : iron,
      )
      if (i % 2 !== 0 && area === 'F')
        p.box(u + i * 0.245, inside - d * 0.097, 0.05, 0.129, 0.241, 0.48, 0x38635d)
    }
    for (const s of sides) {
      p.box(u + s * 0.921, inside, z, 0.223, 0.356, h, rock, mat.stone)
      p.rod(u + s * 0.977, inside, z + h, -s * 0.47, 0, 0.293, 0.27, rock)
    }
    p.box(u, inside, z + h + 0.214, 0.974, 0.428, 0.232, rock)
    p.box(u, inside - d * 0.107, z + 0.226, 1.934, 0.159, 0.081, iron)
    if (area === 'F') stain(p, u, inside - d * 0.89, 0.012, 2.01, 2.181, 0x416f69)
  }
}

function rim(p: Paint, area: string, x: number, y: number, visible: Prop[], cut: Set<string>) {
  const { ledge } = settings[area]!
  for (const b of visible) {
    if (b.name !== '石壁' || !b.hp) continue
    const across = b.w === 28,
      depth = b.h === 12
    if (!across && !depth) continue
    const side = Math.sign(across ? b.y - y : b.x - x)
    const front = side * (across ? p.cos : p.sin) > 0
    if (front) cut.add(b.id)
    const n = across ? 14 : 6
    for (let j = -n; j < n; j++) {
      const a = across ? x + j + 0.5 : x + 14.57 * side
      const v = across ? y + 6.57 * side : y + j + 0.5
      const q = noise(a, v)
      const top = front ? 0.573 : 2.28
      p.box(
        a,
        v,
        -0.055,
        across ? 1.1 : 1.05 + q,
        across ? 0.81 + q : 1.08,
        top * (0.74 + 0.25 * q),
        tone(ledge, 0.67 + 0.47 * q),
        mat.stone,
      )
      const outward = side * (0.667 + q * 0.682)
      p.box(
        a + (depth ? outward : 0),
        v + (across ? outward : 0),
        -0.07,
        0.69 + q,
        0.752 + q,
        0.182 + q * (front ? 0.29 : 0.89),
        tone(ledge, 0.55),
        mat.plaster,
      )
    }
    if (cut.has(b.id)) continue
    if (across) {
      for (let j = -4; j <= 4; j++) niche(p, x + 3 * j, b.y, side, area, j)
    } else {
      for (const j of [-4.5, -1.6, 1.6, 4.5]) {
        p.box(b.x - side * 0.283, y + j, 0.03, 0.511, 0.437, 2.59, ledge, mat.stone)
        p.box(b.x - side * 0.283, y + j, 2.28, 0.627, 0.585, 0.336, rock)
      }
    }
  }
}

function lamp(p: Paint, x: number, y: number, z: number) {
  p.box(x, y, 0.05, 0.105, 0.105, z - 0.05, iron)
  p.box(x, y, z - 0.28, 0.335, 0.335, 0.131, iron)
  p.box(x, y, z - 0.151, 0.264, 0.264, 0.324, 0xffcb68)
  for (const s of sides) {
    p.box(x + s * 0.153, y - 0.133, z - 0.161, 0.037, 0.055, 0.34, dark)
    p.box(x + s * 0.153, y + 0.133, z - 0.161, 0.037, 0.055, 0.34, dark)
  }
  p.box(x, y, z + 0.17, 0.358, 0.358, 0.086, brass)
  p.box(x, y, z + 0.25, 0.211, 0.211, 0.114, iron)
}
function stairs(p: Paint, x: number, y: number, s: number) {
  p.ground(x, y, -0.003, 2.75, 2.58, 0x706454, mat.stone)
  for (const j of sides) {
    p.box(x + j * 0.706, y + 0.548, 0.105, 0.184, 0.191, 1.21, beam, mat.wood)
    p.box(x + j * 0.706, y + 0.548, 1.287, 0.24, 0.224, 0.085, brass)
    p.rod(x + j * 0.706, y - 0.591, 0.663, 0, 1.14, 0.566, 0.112, oak)
  }
  for (let j = 0; j < 5; j++)
    p.box(x, y - 0.602 + j * 0.28, 0.153 + j * 0.089, 1.289, 0.06, 0.038, cream)
  lamp(p, x + 0.72 * s, y + 0.548, 1.71)
}
function ring(p: Paint, x: number, y: number, z: number, r: number, color: number) {
  for (let j = 0; j < 10; j++) {
    const a = (j * tau) / 10
    p.rod(
      x + Math.cos(a) * r,
      y + Math.sin(a) * r,
      z,
      (Math.cos(a + tau / 10) - Math.cos(a)) * r,
      (Math.sin(a + tau / 10) - Math.sin(a)) * r,
      0,
      0.062,
      color,
    )
  }
}

function traces(p: Paint, b: Prop) {
  const { x, y } = b
  stain(p, x, y, 0.02, 1.389, 0.961, 0x56483b)
  const id = b.id.slice(9, -6)
  switch (id) {
    case 'saw':
      p.box(x, y, 0.038, 1.22, 0.355, 0.16, oak, mat.wood, -0.18)
      p.rod(x - 0.43, y + 0.069, 0.23, 0.784, -0.114, 0.015, 0.127, 0xafb2ad)
      for (let i = 0; i < 8; i++)
        p.ground(x - 0.36 + 0.078 * i, y + 0.143 - i * 0.015, 0.245, 0.047, 0.129, soot, 0, -0.47)
      p.box(x + 0.41, y - 0.054, 0.212, 0.223, 0.167, 0.115, beam)
      break
    case 'sled':
      for (const d of sides)
        for (let i = 0; i < 9; i++)
          p.ground(
            x - 0.317 + i * 0.239,
            y + d * 0.252 - i * 0.064,
            0.024,
            0.225,
            0.083,
            soot,
            0,
            -0.242,
          )
      break
    case 'cuffs':
      for (let j = 0; j < 9; j++) {
        const t = j / 8
        p.box(
          x - 0.634 * t,
          y - 0.181 * t,
          0.047 + 0.613 * t * t * t,
          j % 2 ? 0.159 : 0.107,
          j % 2 ? 0.092 : 0.158,
          j % 2 ? 0.153 : 0.087,
          j % 2 ? 0x988267 : iron,
        )
      }
      for (const s of sides) ring(p, x + 0.09, y + 0.21 * s, 0.078, 0.206, 0xc79d5c)
      break
    case 'days':
      p.ground(x, y, 0.023, 1.044, 0.832, 0xa19a89, mat.plaster)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 7; i++)
          p.ground(
            x - 0.392 + i * 0.127,
            y - 0.246 + j * 0.251,
            0.049,
            0.063,
            0.186,
            0x393432,
            0,
            i === 6 ? 0.59 : 0.118,
          )
      break
    case 'pick':
      p.rod(x - 0.271, y - 0.103, 0.131, 0.497, 0.234, 0.076, 0.092, oak)
      p.rod(x + 0.169, y + 0.093, 0.193, 0.349, -0.526, 0, 0.128, iron)
      p.rod(x + 0.191, y + 0.075, 0.183, -0.244, 0.187, -0.077, 0.12, 0xbb9d7d)
      p.rod(x - 0.51, y + 0.253, 0.048, -0.304, -0.091, 0.068, 0.119, wood)
      break
    case 'meal':
      p.box(x, y, 0.043, 0.43, 0.381, 0.149, oak)
      p.box(x, y, 0.19, 0.325, 0.289, 0.019, dark)
      p.rod(x + 0.24, y - 0.25, 0.116, 0.187, 0.426, 0.01, 0.055, cream)
      p.box(x + 0.437, y + 0.187, 0.087, 0.114, 0.17, 0.062, cream)
      break
    case 'seal':
      for (let i = 0; i < 19; i++)
        p.ground(x + noise(i, 8) - 0.5, y + noise(32, i) * 0.723 - 0.36, 0.038, 0.078, 0.097, lime)
      for (const s of sides)
        p.box(x + s * 0.131, y + s * 0.048, 0.039, 0.219, 0.355, 0.042, 0xb53a28, 0, -0.196 * s)
      break
    case 'spill':
      stain(p, x, y, 0.023, 1.83, 1.47, 0x592831)
      for (let j = 0; j < 10; j++)
        stain(p, x + noise(j, 8) - 0.5, y + noise(j, 45), 0.025, 0.248, 0.296, 0x452935)
      break
    case 'level':
      p.box(x, y, 0.052, 0.971, 0.261, 0.059, copper)
      for (let i = 0; i < 7; i++)
        p.ground(
          x - 0.388 + i * 0.126,
          y,
          0.117,
          0.052,
          i % 2 ? 0.12 : 0.216,
          i % 3 ? cream : brass,
        )
      break
    case 'boots':
      for (const s of sides) {
        p.box(x + s * 0.147, y + 0.106, 0.052, 0.217, 0.395, 0.161, beam)
        p.box(x + s * 0.147, y - 0.032, 0.13, 0.199, 0.221, 0.281, dark)
        p.box(x + s * 0.147, y - 0.032, 0.343, 0.255, 0.273, 0.078, wood)
        p.box(x + s * 0.147, y - 0.032, 0.417, 0.165, 0.162, 0.028, soot)
        for (let i = 0; i < 3; i++)
          stain(p, x + s * 0.129, y - 0.42 - 0.397 * i - 0.063 * s, 0.025, 0.251, 0.331, copper)
      }
  }
}
function barrels(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w, h } = b
  const count = Math.max(1, Math.round(w / 1.08))
  const size = Math.min(w / count, h) * 0.427
  for (let i = 0; i < count; i++) {
    const u = x - w * 0.5 + (w * (i + 0.5)) / count
    const height = cut ? 0.37 : 1.069 - 0.099 * (i % 2)
    const dye = i % 2 ? oak : 0x976241
    for (let j = 0; j < 10; j++) {
      const a = (tau * j) / 10
      p.box(
        u + Math.sin(a) * size * 0.802,
        y + Math.cos(a) * size * 0.802,
        0.047,
        size * 0.644,
        size * 0.341,
        height,
        tone(dye, 0.78 + 0.41 * noise(i, j)),
        mat.wood,
        -a,
      )
    }
    for (const sign of sides)
      ring(p, u, y, 0.044 + height * (0.5 + 0.301 * sign), size * 1.036, iron)
    for (let j = -2; j <= 2; j++) {
      const offset = j * 0.349
      p.box(
        u + size * offset,
        y,
        height,
        size * 0.352,
        size * 2 * Math.sqrt(0.856 - offset * offset),
        0.046,
        j % 2 ? dye : tone(dye, 0.87),
        mat.wood,
      )
    }
    p.box(u - 0.089, y + 0.038, height + 0.052, 0.119, 0.156, 0.035, brass)
  }
}
function supply(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w, h } = b
  if (b.kind === 'sign') {
    traces(p, b)
    return
  }
  if (b.kind === 'post') {
    const top = cut ? 0.55 : 2.49
    p.box(x, y, 0.04, w, h, top, beam, mat.wood)
    for (const z of [0.172, top - 0.18]) p.box(x, y, z, w + 0.052, h + 0.051, 0.109, iron)
    if (!cut) {
      p.box(x, y, top, 1.73, 0.484, 0.25, wood, mat.wood)
      for (const s of sides) p.rod(x, y, top - 0.705, s * 0.754, 0, 0.763, 0.161, oak)
    }
    return
  }
  if (b.name === '荷樽' || b.name === '荷樽の列') {
    barrels(p, b, cut)
    return
  }
  if (b.kind === 'crate') {
    const dye = b.name === '鉱石箱' ? 0x725442 : b.name === '炭箱' ? 0x674938 : oak
    p.box(x, y, 0.041, w, h, 0.66, dye, mat.wood)
    for (const j of sides) p.box(x + j * w * 0.384, y, 0.039, 0.117, h + 0.034, 0.711, iron)
    p.box(x, y, 0.716, w + 0.048, h + 0.042, 0.092, tone(dye, 1.23), mat.wood)
    p.box(x, y, 0.791, 0.269, h + 0.097, 0.052, brass)
    p.box(x, y + h * 0.553, 0.537, 0.193, 0.088, 0.244, brass)
    p.box(x, y + h * 0.603, 0.62, 0.052, 0.064, 0.079, iron)
    return
  }
  if (b.name === '監房の格子') {
    const horizontal = w > h,
      n = Math.ceil((horizontal ? w : h) / 0.257)
    const z = cut ? 0.592 : 2.131
    for (let j = 0; j <= n; j++) {
      const k = j / n - 0.5
      const edge = j === 0 || j === n
      const width = edge ? 0.143 : 0.081
      p.box(
        x + (horizontal ? w * k : 0),
        y + (horizontal ? 0 : h * k),
        0.021,
        width,
        width,
        z,
        edge ? 0x55525a : iron,
      )
    }
    for (const v of [0.109, z * 0.611, z - 0.04]) p.box(x, y, v, w, h, 0.117, 0x63513f)
    return
  }
  if (isChannel(b)) {
    p.ground(x, y, 0.027, w, h, 0x142d2e)
    for (const s of sides) {
      p.box(x, y + s * h * 0.431, 0.043, w, 0.183, 0.262, 0x162934, mat.stone)
      p.box(x, y + s * h * 0.442, 0.303, w, 0.192, 0.064, 0x9ca994)
      p.box(x, y + s * h * 0.395, 0.366, w, 0.068, 0.035, copper)
      p.box(x + s * (w / 2 - 0.062), y, 0.041, 0.123, h, 0.218, iron)
    }
    for (let j = 0; j < 3; j++) p.box(x - w * 0.43 + 0.241 * j, y, 0.267, 0.078, h, 0.092, copper)
    return
  }
  if (b.name === '坑道の岩盤') {
    const nx = Math.ceil(w / 0.58),
      ny = Math.ceil(h / 0.63)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const u = x - w / 2 + (w * (i + 0.5)) / nx,
          v = y - h / 2 + (h * (j + 0.5)) / ny
        const r = noise(i + 47, j + 12)
        const z = (cut ? 0.367 : b.id.includes('rib') ? 1.73 : 1.14) * (0.76 + r * 0.52)
        p.box(
          u,
          v,
          0.018,
          w / nx + 0.08,
          h / ny + 0.09,
          z,
          tone(0x886e60, 0.72 + r * 0.46),
          mat.plaster,
        )
        p.box(
          u,
          v,
          z,
          (w / nx) * 0.83,
          (h / ny) * 0.71,
          0.144,
          r > 0.78 ? 0x60ac92 : r < 0.2 ? 0xba6c39 : 0x6c5c55,
        )
      }
    return
  }
  if (b.name === '板材の束') {
    const stack = cut ? 2 : 6
    for (let n = 0; n < stack; n++)
      p.box(
        x,
        y,
        0.066 + n * 0.181,
        w - 0.149 * noise(n, x),
        h,
        0.168,
        n % 2 ? wood : oak,
        mat.wood,
      )
    for (const s of sides)
      p.box(x + s * w * 0.29, y, 0.03, 0.134, h + 0.063, stack * 0.181 + 0.072, 0x603c28)
    return
  }
  const charcoal = b.name === '炭俵の山'
  const n = Math.round(w / 0.753)
  for (let i = 0; i < n; i++)
    for (let layer = 0; layer < (cut ? 1 : 2 + (i % 2)); layer++) {
      const u = x - w * 0.5 + (w * (i + 0.5)) / n,
        v = y + (i % 2 ? 0.031 : -0.054)
      const z = 0.037 + layer * 0.402,
        dye = charcoal ? 0x705844 : 0xd5b67d
      p.box(u, v, z, 0.684, h * 0.84, 0.362, tone(dye, 0.83 + 0.29 * noise(i, layer)), mat.plaster)
      p.box(u, v, z + 0.339, 0.561, h * 0.79, 0.087, dye)
      for (const s of sides)
        p.box(u, v + h * 0.263 * s, z, 0.704, 0.074, 0.43, charcoal ? 0x987756 : beam)
      if (charcoal)
        for (let k = 0; k < 4; k++)
          p.box(
            u + 0.243 - k * 0.13,
            v + 0.412,
            z + 0.372,
            0.143,
            0.261,
            0.134,
            k % 2 ? 0x24272b : 0x36363c,
          )
    }
}

function ripple(p: Paint, b: Prop) {
  const { x, y, w, h } = b
  p.ground(x, y, 0.082, w - 0.051, h - 0.081, 0x80eaff, mat.water)
  // 水紋は地上と同じ西向き毎秒0.5 m。長い光を数本に分けて石床から区別する。
  const stream = w - 0.69
  const t = Math.floor(p.seconds * 8) / 16
  for (let j = 0; j < Math.ceil(2.8 * w); j++) {
    const start = noise(j, x) * stream + t
    const u = x + stream * 0.5 - (start % stream)
    const v = y + (noise(x, j) - 0.5) * 0.714
    p.ground(u, v, 0.128, 0.179 + noise(y, j) * 0.328, 0.087, j % 3 ? 0x6cd9e5 : 0xcff7ed)
    if (j % 2 === 0) p.ground(u + 0.18, v + 0.074, 0.132, 0.116, 0.083, 0x83bccf)
  }
}

// 木箱を動かしても地下の原点が動かないよう、固定された二つの踊り場の中点を使う。
export function cellars(bg: Paint, p: Paint, visible: Prop[], cut: Set<string>, rebuild: boolean) {
  const [first, second] = visible.filter(
    (b) => b.floor === -1 && b.kind === 'stairs' && b.id.includes('-cellar-'),
  )
  if (!first || !second || first.id[0] !== second.id[0]) return undefined
  const area = first.id[0]!,
    theme = settings[area]
  if (!theme) return undefined
  const x = (first.x + second.x) / 2,
    y = (first.y + second.y) / 2
  for (const s of sides) p.lamp(x + s * 11.72, y + 0.548, 1.71, 1.08)
  // 手すりと奥の壁の灯りを低画質でも優先する。補助灯は設備の傍に置く。
  function lantern(dx: number, dy: number, z: number, power: number) {
    if (rebuild) lamp(bg, x + dx, y + dy, z)
    p.lamp(x + dx, y + dy, z, power)
  }
  if (area !== 'C') lantern(0, -4.94, 1.55, 1.12)
  if (area === 'B') {
    for (const side of sides) lantern(side * 9.74, side * 3.07, 1.51, 0.68)
  } else if (area === 'F') {
    lantern(-5.72, 2, 1.763, 0.72)
    // 背景を再利用する間も水だけは地上の流れと同じ速度で動かす。
    for (const b of visible) if (b.hp && isChannel(b)) ripple(p, b)
  } else if (area === 'E') lantern(4.608, 1.17, 1.73, 0.77)
  else if (area === 'A') lantern(-4.312, 0.207, 1.56, 0.66)
  if (rebuild) {
    path(bg, area, x, y)
    rim(bg, area, x, y, visible, cut)
    for (const s of sides) stairs(bg, x + s * 11, y, s)
  }
  // 固有の収納も地上の木箱と同じく動かせる。床を再構築しない間も位置を更新する。
  for (const b of visible) {
    if (!b.id.startsWith('cellar-') || !b.hp || b.kind === 'door') continue
    if (b.kind === 'crate') supply(p, b, false)
    else if (rebuild) supply(bg, b, cut.has(b.id))
  }
  return theme.light
}
