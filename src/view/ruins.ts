import { depthOf, frontWidth, sideways } from '../world/frontage'
import type { Land, Plot, Pos, Prop } from '../game/model'
import { monument } from '../world/monuments'
import { altar, gallows, masonry, pavement } from './monument'
import { mat, noise } from './palette'
import { type Paint, tau, tone } from './paint'

const char = 0x1d1917,
  soot = 0x2b2623,
  stone = 0x5a554c,
  timber = 0x3d3128

// 宅地の地面。家具や壁の判定がない、踏んで通れる物だけをここで描く。
export function plots(p: Paint, g: Land, c: Pos, radius: number) {
  for (const h of g.plots ?? []) {
    if (Math.abs(h.x - c.x) > radius + 6 || Math.abs(h.y - c.y) > radius + 6) continue
    const turned = sideways(h)
    if (turned) p.turn(h)
    ground(p, h, frontWidth(h), depthOf(h))
    if (turned) p.unturn()
  }
}
function ground(p: Paint, h: Plot, w: number, d: number) {
  const { x, y, seed } = h
  const roll = (i: number, j = 0) => noise(seed + i, seed * 3 + j)
  const scatter = (i: number, k = 0.86) => ({
    u: x + (roll(i, 1) - 0.5) * w * k,
    v: y + (roll(i, 2) - 0.5) * d * k,
  })
  const patch = (color: number, count: number, size: number) => {
    for (let i = 0; i < count; i++) {
      const { u, v } = scatter(i + 40, 1.05)
      const r = size * (0.7 + roll(i, 5) * 0.7)
      p.ground(
        u,
        v,
        -0.058 + i * 0.0006,
        r,
        r * 0.8,
        tone(color, 0.8 + roll(i, 6) * 0.4),
        mat.leaf,
        roll(i, 7) * tau,
      )
    }
  }
  const beam = (i: number, length: number, color: number, thick: number, rise = 0) => {
    const { u, v } = scatter(i, 0.7)
    const a = roll(i, 3) * tau
    p.rod(
      u - (Math.cos(a) * length) / 2,
      v - (Math.sin(a) * length) / 2,
      0.02 + roll(i, 4) * 0.1,
      Math.cos(a) * length,
      Math.sin(a) * length,
      rise,
      thick,
      color,
    )
  }
  if (h.use === 'nave' || h.use === 'keep' || h.use === 'square' || h.use === 'bridge')
    pavement(p, h)
  else if (h.use === 'burnt') {
    p.ground(x, y, -0.06, w - 0.4, d - 0.4, 0x4c4643, mat.ash)
    patch(char, 10, 2.4)
    for (let i = 0; i < 9; i++)
      beam(i, 1.3 + roll(i, 8) * 2.9, i % 3 ? char : soot, 0.13, roll(i, 9) * 0.9)
    for (let i = 0; i < 14; i++) {
      const { u, v } = scatter(i + 70)
      p.box(u, v, -0.05, 0.16 + roll(i, 10) * 0.2, 0.13, 0.07, i % 2 ? soot : stone, mat.stone, i)
    }
  } else if (h.use === 'collapsed') {
    p.ground(x, y, -0.05, w - 0.3, d - 0.3, 0x4f463a, mat.boards)
    patch(0x2c2721, 7, 2.6)
    // 屋根の片面が、梁に引っ掛かったまま床へ滑り落ちている。
    const side = roll(1) < 0.5 ? -1 : 1
    const run = d * 0.5,
      width = w * 0.62
    p.quad(
      x - width / 2 + side * w * 0.08,
      y - d * 0.36,
      0.95,
      width,
      0,
      -0.22 * side,
      0.3 * side,
      run,
      -0.88,
      0x453a35,
      roll(2) < 0.5 ? mat.tile : mat.shake,
      width / 8,
      run / 8,
    )
    for (let i = 0; i < 5; i++)
      p.rod(
        x - width / 2 + side * w * 0.08 + (i * width) / 4,
        y - d * 0.4,
        1 - i * 0.05 * side,
        0.3 * side,
        run + 0.5 + roll(i, 11) * 0.5,
        -0.93,
        0.11,
        timber,
      )
    for (let i = 0; i < 7; i++) beam(i, 1 + roll(i, 8) * 1.7, timber, 0.1, roll(i, 9) * 0.5)
    for (let i = 0; i < 16; i++) {
      const { u, v } = scatter(i + 70, 1.15)
      p.box(u, v, -0.04, 0.26, 0.19, 0.04, 0x4a3b35, mat.tile, roll(i, 12) * tau)
    }
  } else if (h.use === 'sunk') {
    // 泥炭に沈んだ家。棟だけが水面から出ている。
    for (let i = 0; i < 9; i++) {
      const { u, v } = scatter(i + 40, 0.9)
      const r = 2.6 + roll(i, 5) * 1.8
      p.ground(u, v, -0.05 + i * 0.0006, r, r * 0.8, 0x171b18, mat.leaf, roll(i, 7) * tau)
    }
    const run = d * 0.36
    for (const s of [-1, 1]) {
      const width = w * (s > 0 ? 0.8 : 0.55)
      p.quad(
        x - width / 2,
        y,
        1.05,
        width,
        0,
        0,
        0,
        s * run,
        -1.05,
        0x47423a,
        mat.straw,
        width / 8,
        run / 8,
      )
    }
    p.rod(x - w * 0.42, y, 1.06, w * 0.84, 0, 0.02, 0.13, timber)
    for (let i = 0; i < 5; i++) beam(i, 1 + roll(i, 8), timber, 0.09, 0.2)
  } else if (h.use === 'field') {
    // 刈り手のいなくなった畝に、黒く病んだ麦が立ち枯れている。
    p.ground(x, y, -0.06, w + 0.6, d - 0.2, 0x8a7c6c, mat.mud)
    const rows = Math.floor(d / 0.85)
    for (let j = 0; j < rows; j++) {
      const v = y - d / 2 + 0.6 + j * 0.85
      p.box(x, v, -0.05, w, 0.32, 0.1, 0x3b3128, mat.plaster)
      for (let i = 0; i < w * 2.2; i++) {
        const n = roll(i, j + 20)
        if (n < 0.3) continue
        const u = x - w / 2 + 0.3 + i * 0.45
        if (u > x + w / 2) break
        const height = 0.55 + n * 0.55,
          a = n * 40
        p.rod(u, v, 0, Math.cos(a) * 0.16, Math.sin(a) * 0.16, height, 0.03, 0x3a3227)
        p.rod(
          u + Math.cos(a) * 0.16,
          v + Math.sin(a) * 0.16,
          height,
          Math.cos(a) * 0.13,
          Math.sin(a) * 0.13,
          0.04,
          0.075,
          n > 0.75 ? 0x14110f : 0x4b3f2f,
        )
      }
    }
  } else if (h.use === 'pen') {
    p.ground(x, y, -0.06, w + 0.6, d - 0.2, 0x7c6b5b, mat.mud)
    patch(0x2a231d, 6, 1.7)
    // 囲いの中で死んだ家畜。皮の残った胴から肋が見えている。
    const n = 1 + Math.floor(roll(3) * 3)
    for (let i = 0; i < n; i++) {
      const { u, v } = scatter(i, 0.62)
      carcass(p, u, v, roll(i, 3) * tau, 0.8 + roll(i, 4) * 0.35)
    }
  } else if (h.use === 'timber') {
    patch(0x54463a, 8, 1.7)
    for (let i = 0; i < 4; i++) beam(i, 1.4 + roll(i, 8) * 2.6, timber, 0.2)
  } else {
    patch(0x241f1a, 9, 2.1)
    for (let i = 0; i < 12; i++) {
      const { u, v } = scatter(i + 70)
      if (i % 3) p.box(u, v, -0.05, 0.2, 0.15, 0.09, i % 2 ? 0x55473a : 0x6a6353, 0, i)
      else beam(i, 0.7, 0x857c68, 0.05)
    }
  }
}
function carcass(p: Paint, x: number, y: number, a: number, s: number) {
  const u = Math.cos(a),
    v = Math.sin(a)
  p.ground(x, y, -0.045, 1.9 * s, 1.3 * s, 0x201713, mat.leaf, a)
  p.box(x, y, -0.04, 1.02 * s, 0.42 * s, 0.24 * s, 0x4a3f36, mat.plaster, a)
  p.box(x - u * 0.2 * s, y - v * 0.2 * s, 0.18 * s, 0.52 * s, 0.3 * s, 0.08, 0x3a302a, 0, a)
  for (let i = 0; i < 5; i++) {
    const t = (i * 0.13 - 0.1) * s
    p.rod(
      x + u * t - v * 0.2 * s,
      y + v * t + u * 0.2 * s,
      0.04,
      v * 0.16 * s,
      -u * 0.16 * s,
      0.3 * s,
      0.035,
      0x8c826c,
    )
  }
  p.box(
    x + u * 0.72 * s,
    y + v * 0.72 * s,
    -0.04,
    0.34 * s,
    0.2 * s,
    0.17 * s,
    0x857b66,
    0,
    a + 0.4,
  )
  for (const t of [-0.36, -0.2, 0.26, 0.4])
    p.rod(
      x + u * t * s,
      y + v * t * s,
      0.05,
      (u * 0.1 - v * 0.5) * s,
      (v * 0.1 + u * 0.5) * s,
      -0.05,
      0.05,
      0x453a31,
    )
}

// 判定のある残骸。上端は石一つずつ高さが違い、同じ壁が続いて見えないようにする。
export function wreckage(p: Paint, b: Prop, cut: boolean) {
  const flat = b.w >= b.h,
    d = flat ? b.w : b.h,
    t = flat ? b.h : b.w
  const part = (
    u: number,
    v: number,
    z: number,
    w: number,
    h: number,
    height: number,
    c: number,
    m = 0,
    a = 0,
  ) => {
    if (flat) p.box(b.x + u, b.y + v, z, w, h, height, c, m, a)
    else p.box(b.x + v, b.y - u, z, h, w, height, c, m, a)
  }
  const key = Math.round(b.x * 8) * 31 + Math.round(b.y * 8)
  const roll = (i: number, j = 0) => noise(key + i, key * 5 + j)
  if (monument(b)) {
    masonry(p, b, cut)
    return true
  }
  switch (b.name) {
    case '祭壇':
      altar(p, b)
      return true
    case '処刑台':
      gallows(p, b)
      return true
    case '焼けた壁':
    case '崩れた壁': {
      const burnt = b.name === '焼けた壁'
      const n = Math.max(3, Math.round(d / 0.5)),
        span = d / n
      const top = burnt ? 1.5 + roll(1) * 1.1 : 0.34 + roll(1) * 0.42
      const hole = burnt && d > 1.8 && roll(2) < 0.5 ? Math.floor(n / 2) : -1
      for (let i = 0; i < n; i++) {
        const u = -d / 2 + span * (i + 0.5)
        const height = cut ? 0.4 : Math.max(0.28, top * (0.62 + roll(i, 3) * 0.5))
        const c = tone(burnt ? 0x3f3a36 : stone, 0.8 + roll(i, 4) * 0.4)
        if (i === hole && !cut) {
          // 焼け抜けた窓。
          part(u, 0, 0, span + 0.01, t, 0.85, c, mat.stone)
          if (height > 1.8) part(u, 0, 1.75, span + 0.01, t, height - 1.75, c, mat.stone)
          continue
        }
        part(u, 0, -0.05, span + 0.01, t * (0.88 + roll(i, 5) * 0.24), height, c, mat.stone)
        if (burnt && !cut && roll(i, 6) < 0.3) {
          // 内側に残った黒い柱。
          part(u, 0.12, 0, 0.14, 0.2, height + 0.2 + roll(i, 7) * 0.5, char, mat.wood)
        }
      }
      for (let i = 0; i < 4; i++)
        part(
          (roll(i, 8) - 0.5) * d,
          (roll(i, 9) < 0.5 ? -1 : 1) * (t / 2 + 0.14 + roll(i, 10) * 0.2),
          -0.05,
          0.2 + roll(i, 11) * 0.2,
          0.18,
          0.1 + roll(i, 12) * 0.1,
          burnt ? soot : stone,
          mat.stone,
          i,
        )
      return true
    }
    case '焼け残った煙突': {
      const top = cut ? 0.5 : 4.1 + roll(1) * 1.1
      const n = cut ? 1 : 5
      for (let i = 0; i < n; i++) {
        const k = 1 - i * 0.12
        part(
          (roll(i, 2) - 0.5) * 0.05,
          0,
          (i * top) / n - 0.05,
          d * k,
          t * k,
          top / n + 0.05,
          tone(0x4b4039, 0.85 + roll(i, 3) * 0.35),
          mat.stone,
        )
      }
      // 火床の口は表を向く。
      part(0, t / 2, 0.04, d * 0.5, 0.05, cut ? 0.36 : 0.72, 0x0c0a09)
      if (!cut) part(0, t / 2 + 0.03, 0.78, d * 0.66, 0.1, 0.13, timber, mat.wood)
      return true
    }
    case '焼けた柱': {
      const h = cut ? 0.4 : 2.1 + roll(1) * 0.9
      p.box(b.x, b.y, -0.05, 0.27, 0.26, h, char, mat.wood, roll(2))
      if (!cut) {
        const a = roll(3) * tau
        p.rod(b.x, b.y, h - 0.4, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.3, 0.13, char)
      }
      return true
    }
    case '瓦礫':
      p.ground(b.x, b.y, -0.05, b.w * 1.6, b.h * 1.7, 0x2b2621, mat.leaf, roll(1))
      for (let i = 0; i < 15; i++) {
        const r = Math.sqrt(roll(i, 1)) * 0.5,
          a = i * 2.4
        const u = Math.cos(a) * r * d,
          v = Math.sin(a) * r * t
        const rise = (0.5 - r) * 1.1
        const s = 0.24 + roll(i, 2) * 0.34
        part(
          u,
          v,
          -0.05,
          s,
          s * 0.8,
          0.1 + rise * (0.7 + roll(i, 3) * 0.5),
          tone(stone, 0.6 + roll(i, 4) * 0.55),
          mat.stone,
          a,
        )
      }
      for (let i = 0; i < 4; i++) {
        const a = roll(i, 5) * tau
        p.rod(
          b.x + (roll(i, 6) - 0.5) * b.w * 0.7,
          b.y + (roll(i, 7) - 0.5) * b.h * 0.7,
          0.2,
          Math.cos(a) * 0.9,
          Math.sin(a) * 0.9,
          0.45,
          0.1,
          timber,
        )
      }
      return true
    case '朽ちた柵': {
      const n = Math.max(2, Math.round(d / 1.1))
      for (let i = 0; i <= n; i++) {
        const u = -d / 2 + (d * i) / n
        part(
          u,
          (roll(i, 1) - 0.5) * 0.12,
          -0.05,
          0.11,
          0.11,
          0.75 + roll(i, 2) * 0.35,
          timber,
          mat.wood,
        )
      }
      for (const z of [0.36, 0.72]) {
        const drop = (roll(Math.round(z * 9), 3) - 0.5) * 0.4
        const from = -d / 2,
          broken = roll(Math.round(z * 9), 4) < 0.35 ? 0.55 : 1
        if (flat) p.rod(b.x + from, b.y, z, d * broken, 0, drop, 0.075, 0x4a3d31)
        else p.rod(b.x, b.y - from, z, 0, -d * broken, drop, 0.075, 0x4a3d31)
      }
      return true
    }
    case '飼葉桶':
      part(0, 0, 0.1, d, t, 0.34, timber, mat.wood)
      part(0, 0, 0.4, d - 0.16, t - 0.16, 0.05, 0x191a17)
      for (const s of [-1, 1]) part(s * d * 0.38, 0, -0.05, 0.12, t + 0.1, 0.2, timber)
      return true
    case '丸太の山': {
      const n = Math.max(2, Math.floor(t / 0.36))
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < n - row; i++) {
          const v = (i - (n - row - 1) / 2) * 0.37,
            z = 0.12 + row * 0.3
          const l = d * (0.86 + roll(i, row) * 0.16),
            o = (roll(i, row + 5) - 0.5) * 0.24
          const c = tone(0x453a30, 0.8 + roll(i, row + 9) * 0.45)
          if (flat) p.rod(b.x + o - l / 2, b.y + v, z, l, 0, 0, 0.33, c)
          else p.rod(b.x + v, b.y + o - l / 2, z, 0, l, 0, 0.33, c)
          part(o + (flat ? l : -l) / 2, v, z - 0.13, 0.03, 0.26, 0.26, 0x7a6a54)
        }
      return true
    }
  }
  return false
}
