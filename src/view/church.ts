import type { House, Pos, Prop } from '../game/model'
import { steeple } from '../game/roofline'
import { arch, recess } from './arch'
import { mat, noise } from './palette'
import { type Paint, beam, cream, iron, oak, rock, tau, tone } from './paint'

// 身廊の両側に低い差し掛け屋根を付ける。鐘楼だけ急勾配の緑青葺き。
const lime = 0xfff4d5
const copper = 0x497775
const slate = 0x495361
const joint = 0x796854
const gold = 0xedb853
const glass = 0x2a4052
const sides = [-1, 1]

function lancet(p: Paint, x: number, y: number, base: number, wide: number, vertical = false) {
  const a = vertical ? Math.PI / 2 : 0
  const panel = (off: number, z: number, w: number, d: number, h: number, c: number) =>
    p.box(
      x + (vertical ? 0 : off),
      y + (vertical ? off : 0),
      base + z,
      w * wide,
      d,
      h * wide,
      c,
      0,
      a,
    )
  panel(0, 0, 1, 0.16, 1.33, glass)
  panel(0, -0.15, 1.26, 0.38, 0.16, joint)
  for (let i = 0; i < 5; i++) panel(0, (1.33 + 0.13 * i) * wide, 1 - i * 0.19, 0.16, 0.13, glass)
  for (const s of sides) {
    panel(s * 0.224, 0.23 * wide, 0.29, 0.21, 0.85, s < 0 ? 0x63999a : 0xbd8943)
    panel(s * 0.57, 0, 0.125, 0.27, 1.35, rock)
    p.rod(
      x + (vertical ? 0 : s * 0.57 * wide),
      y + (vertical ? s * 0.57 * wide : 0),
      base + 1.33 * wide,
      vertical ? 0 : -s * 0.57 * wide,
      vertical ? -s * 0.57 * wide : 0,
      0.72 * wide,
      0.13,
      rock,
    )
  }
  panel(0, 0.69 * wide, 0.96, 0.24, 0.084, iron)
}

function rose(p: Paint, x: number, y: number, z: number, s: number) {
  for (let j = -10; j <= 10; j++) {
    const width = Math.sqrt(1 - (j / 11) ** 2) * 1.91
    p.box(x, y, z + j * 0.09, width, 0.08, 0.09, glass)
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      dx = Math.cos(a),
      dz = Math.sin(a)
    p.rod(
      x + dx * 0.19,
      y + s * 0.08,
      z + dz * 0.19,
      dx * 0.54,
      0,
      dz * 0.54,
      0.15,
      i % 3 ? 0x80aaa6 : gold,
    )
    p.rod(
      x + dx,
      y + s * 0.08,
      z + dz,
      Math.cos(a + tau / 12) - dx,
      0,
      Math.sin(a + tau / 12) - dz,
      0.18,
      joint,
    )
  }
  p.box(x, y + s * 0.13, z - 0.15, 0.29, 0.1, 0.3, cream)
}

// 金具の端と交点に箔を残す。破風では同じ形を壁に固定する。
function cross(p: Paint, x: number, y: number, z: number, angle = 0) {
  const bar = (u: number, v: number, w: number, h: number, d: number, c: number) =>
    p.box(x + u * Math.cos(angle), y + u * Math.sin(angle), z + v, w, d, h, c, 0, angle)
  bar(0, 0, 0.16, 1.52, 0.16, iron)
  bar(0, 0.83, 1.37, 0.17, 0.17, iron)
  for (const s of sides) bar(s * 0.61, 0.78, 0.15, 0.27, 0.22, gold)
  bar(0, 1.36, 0.25, 0.16, 0.23, gold)
  bar(0, 0.78, 0.27, 0.27, 0.24, 0xffda7a)
}

function tower(p: Paint, x: number, y: number) {
  p.box(x, y, 3.5, 3.45, 3.45, 4.13, lime, mat.plaster)
  for (const s of sides) {
    for (const t of sides) {
      p.box(x + s * 1.54, y + t * 1.54, 3.5, 0.46, 0.46, 7.41, lime, mat.plaster)
      for (const z of [7.48, 10.56]) p.box(x + s * 1.54, y + t * 1.54, z, 0.73, 0.73, 0.21, rock)
    }
    for (const u of sides) {
      lancet(p, x + 0.53 * u, y + s * 1.73, 6, 0.54)
      lancet(p, x + s * 1.73, y + 0.53 * u, 6, 0.54, true)
    }
    for (const t of sides) {
      p.rod(x + t * 1.35, y + s * 1.5, 9.93, -t * 0.91, 0, 0.84, 0.17, beam)
      p.rod(x + s * 1.5, y + t * 1.35, 9.93, 0, -t * 0.91, 0.84, 0.17, beam)
    }
  }
  for (const z of [5.7, 7.64, 10.77]) p.box(x, y, z, 3.93, 3.93, 0.16, joint)
  p.box(x, y, 10.93, 4.11, 4.11, 0.18, slate)
  for (let i = 0; i < 23; i++) {
    const width = 4.1 - i * 0.17
    p.box(
      x,
      y,
      steeple.eave + 0.17 * i,
      width,
      width,
      0.171,
      tone(copper, i % 5 === 0 ? 0.74 : 1),
      mat.tile,
    )
  }
  for (const s of sides)
    for (const t of sides)
      p.rod(x + s * 2.08, y + t * 2.08, 11.2, -s * 1.87, -t * 1.87, 3.8, 0.086, 0x72a091)
  p.box(x, y, 15, 0.36, 0.36, 0.2, gold)
  // 腕が四方から同じ幅で見えるよう、屋根の金具は壁面から15度振って留める。
  cross(p, x, y, 15.2, Math.PI / 12)
}

function nave(p: Paint, h: House) {
  const { x, y, w, h: d } = h
  const span = 3.15,
    half = d / 2
  for (const s of sides) {
    // 窓の実際の開口の上にだけ高窓を立ち上げる。
    p.box(x, y + s * half, 2.54, w + 0.25, 0.36, 0.88, lime, mat.plaster)
    p.box(x + (s * w) / 2, y, 2.54, 0.36, d, 0.88, lime, mat.plaster)
    for (let i = 0; i < 4; i++) {
      const v = y - d * 0.375 + (i * d) / 4
      p.box(x + s * (w / 2 + 0.14), v, 0.02, 0.38, 0.44, 3.33, 0xdfd6bf, mat.stone)
    }
    for (const t of sides) {
      const u = x + t * (w / 2 - 0.19)
      p.box(u, y + s * half, 0.04, 0.55, 0.59, 3.22, lime, mat.plaster)
      p.box(u, y + s * half, 3.26, 0.62, 0.67, 0.16, joint)
      lancet(p, x + t * 2.29, y + s * (half + 0.17), 1.08, 1.04)
    }
    const run = w / 2 + 0.43 - span
    p.quad(
      x + s * span,
      y - half - 0.34,
      4.71,
      run * s,
      0,
      -1.36,
      0,
      d + 0.68,
      0,
      tone(0x96523e, s === 1 ? 0.83 : 1.04),
      mat.tile,
      run / 8,
      (d + 0.68) / 8,
    )
    p.box(x + s * span, y, 3.55, 0.24, d, 2.13, lime, mat.plaster)
    for (let j = 0; j < 5; j++)
      lancet(p, x + s * (span + 0.14), y + (j - 2) * d * 0.18, 4.72, 0.43, true)
    // 妻側を細い層で積み、円窓を縁石で囲む。
    for (let i = 0; i < 8; i++)
      p.box(x, y + s * half, 3.41 + i * 0.15, w - 0.76 - i * 0.58, 0.31, 0.151, lime, mat.plaster)
    p.box(x, y + s * half, 4.6, span * 2, 0.34, 1.05, lime, mat.plaster)
    for (let i = 0; i < 16; i++)
      p.box(
        x,
        y + s * half,
        5.64 + i * 0.2,
        ((15.2 - i) * span) / 8,
        0.32,
        0.201,
        lime,
        mat.plaster,
      )
    rose(p, x, y + s * (half + 0.187), 5, s)
    cross(p, x, y + s * (half + 0.206), 6.29)
    for (const t of sides) {
      p.box(x + t * 1.1, y + s * (half + 0.2), 0.08, 0.28, 0.44, 2.05, rock, mat.stone)
      p.rod(x + t * 1.1, y + s * (half + 0.33), 2.11, -t * 1.1, 0, 1.12, 0.24, joint)
    }
    p.quad(
      x,
      y - half - 0.48,
      8.96,
      3.55 * s,
      0,
      -3.56,
      0,
      d + 0.96,
      0,
      tone(0x6e6d70, s > 0 ? 0.77 : 1.08),
      mat.tile,
      0.65,
      (d + 0.96) / 8,
    )
    for (const t of sides) p.rod(x, y + t * (half + 0.48), 8.98, 3.55 * s, 0, -3.56, 0.17, joint)
    // 同じ勾配で古い瓦の上を板で継いだ跡。
    for (let i = 0; i < 6; i++)
      p.quad(
        x + s * 1.75,
        y + s * 1.84 + i * 0.22,
        7.27,
        1.62 * s,
        0,
        -1.62,
        0,
        0.205,
        0,
        tone(oak, 0.72 + noise(i, 3) * 0.25),
        mat.wood,
        0.21,
        0.024,
      )
  }
  p.box(x, y, 8.87, 0.25, d + 1.25, 0.19, slate)
  tower(p, x + steeple.x, y + steeple.y)
}

function floor(p: Paint, h: House) {
  const { x, y, w, h: d } = h
  p.ground(x, y, 0.056, w, d, joint)
  for (let j = 0; j < d; j++)
    for (let i = 0; i < w; i++) {
      const sheen = Math.abs(i + 0.5 - w / 2) < 1.5
      const chalk = tone(
        (j + i) % 2 === 0 ? 0xe2d4b8 : 0xb8b396,
        sheen ? 1 : 0.85 + noise(i, j) * 0.1,
      )
      p.ground(x + i + 0.5 - w / 2, y + j + 0.5 - d / 2, 0.066, 0.956, 0.95, chalk, mat.plaster)
    }
  for (const s of sides) {
    p.ground(x + s * 1.54, y, 0.074, 0.09, d - 0.22, 0x685137)
    for (let j = 0; j < d; j++)
      p.ground(x + s * 1.79, y + j + 0.5 - d / 2, 0.075, 0.22, 0.22, 0x905b36, 0, Math.PI / 4)
  }
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    p.ground(
      x + Math.cos(a) * 0.76,
      y + Math.sin(a) * 0.76,
      0.077,
      0.51,
      0.51,
      0x866347,
      0,
      a + 0.78,
    )
  }
  p.ground(x, y, 0.078, 0.77, 0.77, 0x655949, 0, 0.78)
  p.ground(x, y, 0.079, 0.53, 0.53, 0xe5b16b, 0, 0.78)
}

// 敷石の寸法を足跡の材質判定と共用する。搬入口の轍は石一枚ずつ曲がる。
function paving(h: House) {
  const isChapel = h.name === '教会'
  return [
    h.x,
    h.y,
    isChapel ? 0.002 : 0.005,
    h.w + (isChapel ? 1.82 : 1.64),
    h.h + (isChapel ? 1.85 : 1.61),
  ] as const
}
function porch(h: House) {
  return [h.x, h.y + h.h / 2 + 1.22, 0.026, 3.45, 2.5] as const
}
function slab(h: House, i: number) {
  return [
    h.x + Math.min(1, Math.max(0, (i - 12) / 8)),
    h.y - h.h / 2 - i * 0.25,
    0.015,
    2.12,
    0.31,
  ] as const
}
export function paved(h: House, x: number, y: number) {
  if (h.name !== '教会' && h.name !== '施療棟') return false
  const on = (tile: readonly [number, number, number, number, number]) =>
    Math.abs(x - tile[0]) <= tile[3] / 2 && Math.abs(y - tile[1]) <= tile[4] / 2
  if (on(paving(h))) return true
  if (h.name === '教会') return on(porch(h))
  if (h.h < 10) return false
  const n = (h.y - h.h / 2 - y) * 4
  for (let i = Math.max(0, Math.floor(n)); i <= Math.min(Math.ceil(n), 29); i++)
    if (on(slab(h, i))) return true
  return false
}

export function chapel(p: Paint, h: House, cut: boolean) {
  p.ground(...paving(h), 0xa59579, mat.stone)
  p.ground(...porch(h), 0xb4a78d, mat.stone)
  // 街道から正門へ踏み固められた大判の石。搬入口の深い轍とは分ける。
  for (let j = 0; j < 3; j++) {
    for (const s of sides)
      p.ground(
        h.x + s * 0.45,
        h.y + h.h / 2 + 0.42 + j * 0.81,
        0.033,
        0.837,
        0.744,
        tone(0xc5b795, 0.83 + noise(s, j) * 0.16),
      )
  }
  floor(p, h)
  if (!cut) nave(p, h)
}

export function wardYard(p: Paint, h: House, wet: boolean) {
  p.ground(...paving(h), 0x9c9079, mat.stone)
  if (h.h < 10) return
  // 施療棟から搬入口だけに残る、車輪二本分の擦り減った石。
  for (let i = 0; i < 30; i++) {
    const tile = slab(h, i),
      [u, v] = tile
    p.ground(...tile, wet ? 0x797969 : 0x9c8668, mat.stone)
    for (const s of sides) {
      const r = noise(i, s)
      const wheel = u + s * 0.59 + (r - 0.5) * 0.072
      p.ground(wheel, v, 0.022, 0.26, 0.3, wet ? 0x455051 : 0x795c45)
      if (r > 0.22)
        p.ground(wheel, v, 0.029, 0.12, 0.21, wet ? (r > 0.57 ? 0xafccbd : 0x769d99) : 0xbd9a69)
    }
  }
}

// 視点へ向かう線分と壁の外形を、X・Y・視線の法線の3軸で判定。
// 0.5 m刻みでは戸脇の薄い木壁の角を飛び越える。
export function obscures(p: Paint, player: Pos, h: House, distance: number, margin = 0.18) {
  const dx = h.x - player.x,
    dy = h.y - player.y
  const u = (p.sin * distance) / 2,
    v = (p.cos * distance) / 2
  const w = h.w / 2 + margin,
    d = h.h / 2 + margin
  return (
    Math.abs(dx - u) <= Math.abs(u) + w &&
    Math.abs(dy - v) <= Math.abs(v) + d &&
    Math.abs(dx * p.cos - dy * p.sin) <= Math.abs(p.cos) * w + Math.abs(p.sin) * d
  )
}

export function hidesChapel(p: Paint, player: Pos, h: House) {
  return (
    obscures(p, player, h, 11) ||
    obscures(p, player, { ...h, x: h.x + steeple.x, y: h.y + steeple.y, w: 4, h: 4 }, 23)
  )
}

export function cloister(p: Paint, b: Prop, cut: boolean) {
  const { x, y, w, h } = b
  p.ground(x, y, 0.04, w + 0.12, h + 0.14, 0x9d9681, mat.stone)
  if (cut || b.hp <= 0) return
  for (const s of sides) {
    p.quad(
      x - w * 0.5,
      y,
      3.46,
      w,
      0,
      0,
      0,
      s * (h * 0.5 + 0.24),
      -1.02,
      0x984d33,
      mat.tile,
      w / 8,
      0.21,
    )
    p.box(x, y + s * h * 0.5, 2.28, w, 0.18, 0.24, beam)
    for (const t of sides)
      p.rod(x + t * (w * 0.5 - 0.09), y + s * h * 0.5, 1.63, -t * 0.66, 0, 0.72, 0.118, oak)
  }
}

export function vault(p: Paint, grate: Prop, visible: Prop[], cut: Set<string>) {
  const x = grate.x + 6,
    y = grate.y - 4
  // 他の地下室と同様に手前の外壁を二面だけ低くし、格子と予備庫は残す。
  for (const b of visible) {
    if (b.id.startsWith('D-vault-') && (b.w > b.h ? (b.y - y) * p.cos : (b.x - x) * p.sin) > 0)
      cut.add(b.id)
  }
  p.ground(x, y, 0.04, 26, 20, 0x82948d, mat.stone)
  p.ground(x, y, 0.057, 24.6, 18.68, 0x5d6664, mat.stone)
  // 棺を運んだ道に残る大判の敷石と、縁から侵食する緑青。
  for (let i = -10; i <= 10; i++) {
    for (const s of sides) {
      const u = x + i * 1.08,
        v = y + 3 + s * 0.67
      p.ground(u, v, 0.06, 1.04, 1.29, tone(0x8b9691, 0.8 + noise(i, s) * 0.2), mat.plaster)
      p.ground(u, v + s * 0.75, 0.061, 1.07, 0.11, copper)
    }
  }
  for (let i = 0; i < 17; i++) {
    const sx = x + noise(i, 5) * 23 - 11.5,
      sy = y + noise(i, 33) * 18 - 9
    p.ground(sx, sy, 0.062, 1.4 + noise(i, 22) * 1.56, 1.51, copper, mat.leaf, i)
  }
  // 搬入口へ折れる轍は車輪の幅だけ磨かれ、所々で途切れる。
  for (let i = 0; i < 9; i++) {
    for (const s of sides) {
      const u = x + 10 + s * 0.51,
        v = y + 1 - i
      p.ground(u, v, 0.064, 0.966, 0.975, tone(0x909489, 0.77 + noise(i, s) * 0.22), mat.plaster)
      if (noise(s, i) > 0.17) p.ground(u, v, 0.066, 0.162, 0.971, 0x616562)
    }
  }
  const s = -Math.sign(p.cos)
  const wall = y + s * (10 + recess)
  for (let j = 0; j <= 8; j++) {
    const u = x - 12 + j * 3,
      v = wall - s * 0.286
    p.box(u, v, 0.08, 0.441, 0.446, 1.71, rock, mat.stone)
    p.box(u, v, 1.79, 0.486, 0.52, 0.235, copper)
    if (j === 8) break
    const mid = u + 1.5
    arch(p, mid, wall, s, 1.83, 1.042, 0.34, 0xcec6a9)
    // 空いた一段と、淡い石の蓋の並ぶ壁龕。棚に縁を残し、骨壺の影を受ける。
    for (let row = 0; row < 2; row++) {
      const z = 0.361 + row * 0.667
      p.box(mid, v, z, 2.117, 0.49, 0.126, 0xa19886)
      for (let k = 0; k < 3; k++) {
        const r = noise(j, k + row * 3)
        if (r < 0.24) continue
        const a = mid + (k - 1) * 0.624
        p.box(a, v - s * 0.137, z + 0.126, 0.431, 0.233, 0.362, r > 0.46 ? 0xe4d8b2 : 0xaf7853)
        p.box(a, v - s * 0.137, z + 0.488, 0.292, 0.25, 0.109, lime)
      }
    }
    p.box(mid, v, 1.695, 2.131, 0.478, 0.115, copper)
    if (j % 3 === 0) continue
    p.box(mid, v - s * 0.095, 1.81, 0.146, 0.213, 0.869, 0xdac684)
    p.box(mid, v - s * 0.095, 2.27, 0.647, 0.213, 0.138, 0xdac684)
  }
}
