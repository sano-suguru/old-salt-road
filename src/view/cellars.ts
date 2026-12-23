import { arch, recess } from './arch'
import { nosings } from './surfaces'
import { imprint } from './sections'
import { cask, lintel, pier, chest } from './woodwork'
import { isChannel } from '../world/space'
import type { Prop } from '../game/model'
import { type Paint, beam, chunk, cream, dark, iron, oak, rock, tau, tone, wood } from './paint'
import { mat, noise } from './palette'

const sides = [-1, 1]
const copper = 0x568c80,
  brass = 0xdba85a,
  soot = 0x292832,
  lime = 0xc4ccb6
const settings: Record<string, { light: number[]; floor: number; line: number; ledge: number }> = {
  A: { light: [0.66, 0.61, 0.57], floor: 0xa98869, line: 0x4a3934, ledge: 0x624c3b },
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
  const tile = rough ? 2 : area === 'E' ? 4 : 1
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
      if (variation > 0.89) stain(p, a, b, -0.018, 1.8, 1.12, line)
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
      if (area === 'A') stain(p, u, v, 0.004, 1.25, 1.84, tone(0x58483f, 0.87 + k * 0.22))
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

// 炭囲いの焦げた口。炭の山の手前に割れた横板、隣の棚には乾かした薪の木口。
function bunker(p: Paint, x: number, y: number, d: number, j: number) {
  p.box(x, y, 0.194, 2.56, 0.143, 2.211, 0x2f2321, mat.wood)
  if (j === -3 || j === 0 || j === 3) {
    const pitch = 0.475
    for (let k = 0; k < 5; k++) {
      const u = x + pitch * (k - 2)
      const height = 2 + Math.floor(noise(k, j) * 4)
      for (let level = 0; level < height; level++) {
        p.box(
          u,
          y - d * 0.132,
          0.247 + level * 0.414,
          pitch - 0.041,
          0.269,
          0.347,
          tone(0xe2a557, 0.66 + noise(k, level + j) * 0.5),
        )
        p.quad(u - 0.142, y - d * 0.269, 0.381 + level * 0.414, 0.283, 0, -0.036, 0, 0, 0.061, wood)
      }
    }
    p.box(x, y - d * 0.236, 0.18, 2.534, 0.127, 0.159, beam)
  } else {
    for (let k = -3; k <= 3; k++) {
      const top = 1.62 - 0.19 * Math.abs(k) + noise(k, j) * 0.47 + noise(j, d) * 0.436
      const u = x + 0.352 * k
      p.box(u, y - d * 0.111, 0.387, 0.378, 0.212, top - 0.387, soot)
      p.box(u, y - d * 0.111, top, 0.347, 0.236, 0.188, tone(0x575460, 0.81 + noise(j, k) * 0.575))
    }
    for (let i = 0; i < 3; i++)
      p.box(
        x,
        y - d * 0.259,
        0.224 + i * 0.281,
        2.642,
        0.136,
        0.221,
        i === 1 ? wood : oak,
        mat.wood,
      )
    for (const s of sides) p.box(x + s * 0.936, y - d * 0.313, 0.1, 0.143, 0.071, 1.071, dark)
  }
}

function lode(p: Paint, x: number, y: number, d: number, j: number) {
  // 突き出す岩盤は梁の奥。崩れた面を横断する一本の鉱脈だけを明るく見せる。
  const tilt = j % 2 ? 1 : -1
  for (let i = -3; i <= 3; i++) {
    const a = x + i * 0.355,
      q = noise(i, j)
    const h = 2.581 + q * 0.873
    p.box(
      a,
      y + d * 0.192,
      0.077,
      0.447,
      0.621,
      h,
      tone(0x8d7166, 0.72 + noise(j, i) * 0.449),
      mat.plaster,
    )
    p.box(a, y, 0.062, 0.397, 0.284, 2.384, tone(0x98776a, 0.711 + q * 0.392), mat.plaster)
    const seam = 1.051 + tilt * i * 0.193 + 0.352 * q
    chunk(p, a, y - d * 0.112, seam, 0.17 + 0.09 * q, q > 0.761 ? 0x7c5439 : 0x4b675d, i)
    if (q > 0.5) chunk(p, a - 0.094, y - d * 0.126, seam - 0.2, 0.09, 0x746549, j)
  }
}

function stock(p: Paint, x: number, y: number, d: number, j: number) {
  p.box(x, y, 0.273, 2.52, 0.259, 1.911, 0x523830, mat.wood)
  // 地上へ転がせるよう、横に寝かせて楔で留めた樽。
  if (j === -4 || j === -1 || j === 3) {
    p.box(x, y - d * 0.071, 0.189, 2.53, 0.476, 0.186, wood)
    for (const side of [-1, 0, 1]) {
      const u = x + side * 0.601,
        z = side ? 0.946 : 1.919
      for (let i = -2; i <= 2; i++) {
        const h = 1.076 - i * i * 0.091
        p.box(u + i * 0.214, y - d * 0.186, z - h / 2, 0.209, 0.257, h, i % 2 ? 0x835338 : 0xb17646)
      }
      for (const k of sides) {
        p.quad(u - 0.461, y - d * 0.319, z + k * 0.221, 0.922, 0, 0, 0, 0, 0.081, iron)
        p.box(u + k * 0.397, y - d * 0.221, z - 0.571, 0.219, 0.203, 0.174, dark)
      }
      p.box(u, y - d * 0.322, z - 0.12, 0.144, 0.043, 0.124, brass)
    }
    return
  }
  for (let row = 0; row < 2; row++) {
    const z = 0.332 + row * 0.899
    p.box(x, y - d * 0.082, z, 2.569, 0.493, 0.146, oak)
    for (let i = -1; i <= 1; i++) {
      const v = noise(2 * j + row, i)
      if (v < 0.162) continue
      const a = x + i * 0.783
      const h = 0.427 + v * 0.224
      p.box(
        a,
        y - d * 0.171,
        z + 0.146,
        0.705,
        0.249,
        h,
        v > 0.62 ? 0x6b4437 : v > 0.45 ? 0x465750 : 0x7d6848,
      )
      p.box(a, y - d * 0.175, z + 0.146, 0.107, 0.258, h + 0.018, cream)
      p.quad(
        a - 0.351,
        y - d * 0.309,
        z + 0.151 + h * 0.52,
        0.704,
        0,
        0,
        0,
        0,
        0.067,
        v > 0.61 ? dark : cream,
      )
    }
  }
  if (j === -3 || j === 2) {
    // 荷を覆う縞布は片端だけが垂れる。
    for (let i = 0; i < 5; i++) {
      const h = 0.462 + 0.051 * i + 0.709 * noise(j, i)
      p.box(
        x + 0.351 + i * 0.163,
        y - d * 0.316,
        2.581 - h,
        0.164,
        0.066,
        h,
        i % 2 ? 0x983c34 : 0xefd8a9,
      )
    }
  }
}

function niche(p: Paint, x: number, y: number, d: number, area: string, j: number) {
  const timber = area === 'A' || area === 'E'
  const mining = area === 'C'
  const base = timber ? beam : mining ? 0x61473c : 0x637772
  const cap = timber ? oak : area === 'F' ? copper : rock
  // 石壁に彫った窪みの内側へ棚を収める。前面は本来の壁面まで。
  const inside = y - d * 0.199
  p.box(x, inside, 0.06, 0.441, 0.475, 2.49, base, timber ? mat.wood : mat.stone)
  p.box(x, inside, 0.054, 0.594, 0.639, 0.314, cap, mat.stone)
  p.box(x, inside, 2.237, 0.609, 0.636, 0.349, cap)
  if (timber || mining) {
    for (const s of sides)
      p.quad(
        x + s * 0.101,
        inside - d * 0.333,
        1.264,
        s * 0.884,
        0,
        1.138,
        0,
        0,
        0.287,
        mining ? 0xc79866 : wood,
      )
    p.box(x, inside, 2.453, 3.067, 0.456, 0.241, base, mat.wood)
    if (area === 'A') p.box(x, inside, 2.694, 0.495, 0.603, 0.265, wood)
  }
  if (j === 4) return
  const u = x + 1.5
  if (area === 'A') bunker(p, u, inside, d, j)
  else if (area === 'C') lode(p, u, inside, d, j)
  else if (area === 'E') stock(p, u, inside, d, j)
  else if (area === 'F') {
    // 塞いだ二つの樋は水位を測った跡だけが残る。
    if (j === -3 || j === 2) {
      p.box(u, inside, 0.045, 2.504, 0.162, 1.721, 0x84a194, mat.stone)
      p.box(u, inside - d * 0.093, 0.045, 2.508, 0.157, 0.651, 0x41716c)
      p.box(u, inside - d * 0.104, 0.696, 2.508, 0.152, 0.115, 0x9ed0a7)
      p.box(u, inside - d * 0.162, 0.089, 0.457, 0.161, 2.101, 0x593a32)
      for (let i = 0; i < 9; i++)
        p.quad(
          u - 0.216,
          inside - d * 0.255,
          0.31 + 0.204 * i,
          i % 2 ? 0.24 : 0.42,
          0,
          0,
          0,
          0,
          0.086,
          lime,
        )
      return
    }
    // 旧水位より上の石は乾き、暗渠の下側に緑青と水垢が残る。
    arch(p, u, y, d, 0.89, 0.944, 0.021, 0x96bcb4)
    for (let i = -3; i <= 3; i++) {
      const n = i * 0.254,
        h = 0.89 + Math.sqrt(0.944 ** 2 - n * n)
      p.box(u + n, inside - d * 0.25, 0.023, 0.077, 0.134, h, i % 3 ? copper : 0xa8724a)
    }
    p.box(u, inside - d * 0.288, 0.687, 1.981, 0.112, 0.096, 0x376b68)
    p.box(u, inside - d * 0.26, 0.034, 1.972, 0.164, 0.124, copper)
    for (const s of sides) {
      p.box(u + s * 1.062, inside - d * 0.246, 0.09, 0.235, 0.134, 0.637, 0x41716c)
      p.box(u + s * 1.062, inside - d * 0.246, 0.728, 0.235, 0.137, 0.073, 0x9ed0a7)
    }
    stain(p, u, inside - d * 0.89, 0.012, 2.01, 2.181, 0x416f69)
  } else {
    // 牢の明かり取り。元の窓を塞いだ漆喰に残る古い鉄輪と鎖。
    if (j === -3 || j === 1 || j === 2) {
      p.box(u, inside, 0.368, 2.482, 0.162, 1.923, 0xaaa897, mat.plaster)
      for (let i = 0; i < 6; i++)
        p.box(
          u + (i - 2.5) * 0.405,
          inside - d * 0.093,
          0.36,
          0.451,
          0.063,
          0.38 + noise(i, j) * 0.636,
          0x6f7774,
          mat.stone,
        )
      const peg = u + d * (0.233 + noise(j, d) * 0.303)
      for (let i = 0; i < 3; i++) {
        const h = 0.478 + 0.718 * noise(j + i, d)
        p.quad(
          peg - 0.149 + i * 0.094,
          inside - d * 0.131,
          1.614 - h,
          0.107,
          0,
          0,
          0,
          0,
          h,
          0x835d44,
        )
      }
      p.box(peg, inside - d * 0.172, 1.54, 0.328, 0.147, 0.322, iron)
      for (let k = 0; k < 9; k++) {
        p.box(
          peg,
          inside - d * 0.196,
          1.503 - 0.126 * k,
          k % 2 ? 0.166 : 0.084,
          0.104,
          0.154,
          k % 2 ? 0x896a55 : iron,
        )
      }
      p.box(peg, inside - d * 0.196, 0.416, 0.311, 0.153, 0.142, iron)
    } else {
      p.box(u, inside, 1.157, 1.617, 0.156, 0.981, 0x111823)
      for (let i = -3; i <= 3; i++)
        p.box(u + i * 0.22, inside - d * 0.129, 1.128, 0.082, 0.111, 1.041, i % 2 ? iron : 0x825d45)
      p.box(u, inside - d * 0.162, 1.516, 1.702, 0.106, 0.105, 0x926846)
      for (const z of [1.034, 2.114]) p.box(u, inside - d * 0.091, z, 2.064, 0.499, 0.191, 0xd6c9a9)
    }
  }
}

function rim(p: Paint, area: string, x: number, y: number, visible: Prop[], cut: Set<string>) {
  const { ledge } = settings[area]!
  for (const b of visible) {
    if (b.name !== '石壁' || !b.hp || !b.id.includes('-cellar-')) continue
    // 外周だけを扱う。北の壁は奥へ抜ける口で三つに分かれている。
    const across = b.h === 0.5 && Math.abs(b.y - y) === 6,
      depth = b.w === 0.5 && b.h === 12
    if (!across && !depth) continue
    const side = Math.sign(across ? b.y - y : b.x - x)
    const front = side * (across ? p.cos : p.sin) > 0
    if (front) cut.add(b.id)
    // 北の壁の裏は奥の区画なので、外側に岩を積まない。
    const shared = across && side < 0
    const n = (across ? b.w : b.h) / 2
    for (let j = -n; j < n - 0.3; j++) {
      const a = across ? b.x + j + 0.5 : x + 14.57 * side
      const v = across ? y + (front ? 6.57 : 7.02) * side : y + j + 0.5
      const q = noise(a, v)
      if (shared) continue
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
      for (let j = -4; j <= 4; j++) {
        const from = x + 3 * j
        if (from - 0.3 >= b.x - b.w / 2 && from + (j === 4 ? 0.3 : 2.9) <= b.x + b.w / 2)
          niche(p, from, b.y + side * recess, side, area, j)
      }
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
  nosings(x, y, (...box) => p.box(...box, cream))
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
      p.box(x, y, 0.038, 1.343, 0.451, 0.171, 0xd29554, mat.wood, -0.18)
      p.rod(x - 0.43, y + 0.069, 0.23, 0.784, -0.114, 0.015, 0.229, 0xe7e5d9)
      for (let i = 0; i < 8; i++)
        p.ground(x - 0.36 + 0.078 * i, y + 0.143 - i * 0.015, 0.256, 0.054, 0.172, soot, 0, -0.47)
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
      // 足枷から石壁の留め具まで途中で途切れない長さにする。
      p.box(x - 0.642, y - 1.249, 0.588, 0.248, 0.503, 0.229, 0xa27856)
      for (let j = 0; j <= 13; j++) {
        const t = j / 13
        p.box(
          x - 0.642 * t,
          y - 1.031 * t,
          0.047 + 0.613 * t * t,
          j % 2 ? 0.161 : 0.096,
          j % 2 ? 0.104 : 0.153,
          j % 2 ? 0.153 : 0.087,
          j % 2 ? 0xa38860 : iron,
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
      p.rod(x + 0.169, y + 0.093, 0.193, 0.349, -0.526, 0, 0.151, 0xc5b897)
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
      stain(p, x + 0.224, y - 0.18, 0.029, 1.081, 0.752, 0xa8967b)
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
      stain(p, x, y, 0.032, 0.942, 0.926, 0x365352)
      for (const s of sides) {
        p.box(x + s * 0.147, y + 0.106, 0.052, 0.235, 0.428, 0.161, 0xa4693a)
        p.box(x + s * 0.147, y - 0.032, 0.13, 0.219, 0.237, 0.281, 0x713e27)
        p.box(x + s * 0.147, y - 0.032, 0.343, 0.259, 0.28, 0.103, 0xcb935f)
        p.box(x + s * 0.147, y - 0.032, 0.447, 0.168, 0.174, 0.03, soot)
        for (let i = 0; i < 3; i++)
          stain(p, x + s * 0.129, y - 0.42 - 0.397 * i - 0.063 * s, 0.025, 0.251, 0.331, copper)
      }
  }
}
function barrels(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w } = b
  const count = Math.max(1, Math.round(w / 1.08))
  for (let i = 0; i < count; i++) {
    const u = x - w * 0.5 + (w * (i + 0.5)) / count
    imprint(p, cask(i % 2 === 1, cut), u, y, 0.047)
  }
}
function supply(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w, h } = b
  if (b.kind === 'sign') {
    traces(p, b)
    return
  }
  if (b.kind === 'post') {
    const pillar = pier(w, h, cut ? 0.51 : 2.44)
    const top = 0.04 + pillar.bounds.top
    imprint(p, pillar, x, y, 0.04)
    if (!cut) {
      imprint(p, lintel, x, y, top)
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
    imprint(p, chest(w, h, false, dye), x, y, 0.04)
    p.box(x, y, 0.843, 0.269, h + 0.097, 0.052, brass)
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
          tone(0x6c5c55, 0.7 + r * 0.46),
          mat.outcrop,
          (r - 0.5) * 0.5,
        )
        // 上端は割れ口のまま。鉱脈の色は、所々に鈍く覗くだけにする。
        chunk(
          p,
          u,
          v,
          z - 0.1,
          0.24 + r * 0.1,
          r > 0.82 ? 0x4b665c : r < 0.14 ? 0x74503a : 0x665750,
          i * 9 + j,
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
