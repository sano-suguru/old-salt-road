import { thicket } from '../game/hare'
import type { Prop } from '../game/model'
import { type Paint, beam, dark, oak, iron, wood, tau, cream, tone } from './paint'
import { noise, mat } from './palette'

// 丸太の木口、渡し材、たるんだ縄。浅瀬に隣接する北の橋だけに用いる。
export function logBridge(p: Paint) {
  const x = 440,
    y = 468
  for (const s of [-1, 1]) {
    const u = x + 3.6 * s
    p.box(u, y, -0.09, 0.47, 2.7, 0.21, beam, mat.wood)
    for (const j of [-1, 1]) {
      const v = y + j * 1.05
      p.box(u, v, 0, 0.24, 0.24, 1.11, wood, mat.wood)
      p.box(u, v, 1.11, 0.24, 0.24, 0.03, oak)
      for (const z of [0.78, 0.875]) p.box(u, v, z, 0.28, 0.28, 0.066, 0xd8ae63)
    }
  }
  p.ground(x, y, 0.01, 8.4, 2.1, 0x35251e, mat.wood)
  for (let n = 0; n < 6; n++) {
    const v = y + (n - 2.5) * 0.347
    const len = 8.35 + noise(n, 77) * 0.36
    p.box(x, v, 0.011, len, 0.307, 0.125, tone(wood, 0.73 + 0.39 * noise(5, n)), mat.wood)
    p.box(x, v, 0.136, len, 0.204, 0.04, tone(oak, 0.7 + noise(7, n) * 0.27), mat.wood)
    for (const side of [-1, 1]) p.box(x + 3.22 * side, v, 0.175, 0.118, 0.348, 0.058, 0xd9ad64)
    for (const s of [-1, 1]) p.box(x + (s * len) / 2, v, 0.018, 0.03, 0.22, 0.19, 0xc8a06a)
  }
  for (const s of [-1, 1]) {
    const v = y + s * 1.05
    for (let j = 0; j < 8; j++) {
      const z = 0.58 + (j - 4) ** 2 * 0.018
      p.rod(x - 3.6 + j * 0.9, v, z, 0.9, 0, (2 * j - 7) * 0.018, 0.108, 0xd9bc7a)
    }
  }
}

function kiln(p: Paint, x: number, y: number) {
  // 焼き土をかぶせた円窯。窯口と煙抜きの外だけに消し炭を散らす。
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16,
      u = Math.cos(a),
      v = Math.sin(a)
    for (const [radius, z, depth, height] of [
      [1.04, 0, 0.37, 0.71],
      [0.9, 0.71, 0.42, 0.36],
      [0.58, 1.07, 0.49, 0.24],
      [0.28, 1.31, 0.25, 0.13],
    ] as const) {
      p.box(
        x + radius * u,
        y + radius * v,
        z,
        depth,
        0.46 * radius,
        height,
        tone(z ? 0x55483c : 0x45352b, 0.8 + noise(i, x + z) * 0.38),
        mat.stone,
        a,
      )
    }
    if (i !== 4)
      p.box(
        x + 1.18 * u,
        y + 1.18 * v,
        0,
        0.27,
        0.45,
        0.26,
        tone(0x8e7a68, 0.76 + noise(i, y) * 0.4),
        mat.stone,
        a,
      )
    if (i % 3 === 0) p.box(x + 1.22 * u, y + 1.22 * v, 0, 0.13, 0.14, 0.77, beam, mat.wood, a)
  }
  p.box(x, y, 1.19, 0.53, 0.53, 0.14, 0x211a17)
  p.box(x, y + 1.22, 0, 0.59, 0.22, 0.55, 0x211c18)
  p.box(x, y + 1.22, 0.55, 0.88, 0.27, 0.13, 0x6d645a, mat.stone)
  for (const side of [-1, 1])
    p.box(x + 0.325 * side, y + 1.22, 0, 0.14, 0.24, 0.55, 0x524637, mat.stone)
  for (let i = 0; i < 5; i++) {
    const u = x + 0.84 + (i % 3) * 0.22,
      z = i < 3 ? 0 : 0.18
    p.box(u, y + 0.63, z, 0.2, 1.1, 0.19, wood, mat.wood)
    p.box(u, y + 1.19, z, 0.18, 0.03, 0.17, oak)
  }
  for (let i = 0; i < 17; i++) {
    const u = noise(i, 19)
    p.ground(
      x + u * 1.7 - 0.85,
      y + 1.05 + noise(4, i) * 0.61,
      0.007,
      0.05 + u * 0.13,
      0.11,
      0x3e3328,
      0,
      i,
    )
  }
}

function collar(p: Paint, x: number, y: number) {
  const wall = x - 0.68
  p.box(wall, y - 0.76, 0.63, 0.14, 0.37, 0.6, iron)
  for (let i = 0; i < 15; i++) {
    const t = i / 14,
      u = wall + 0.05 + 1.83 * t,
      v = y - 0.76 + 0.58 * t + 0.15 * Math.sin(t * 5)
    const z = 0.136 + 0.84 * Math.max(0, 1 - t * 2) ** 2
    p.box(u, v, z, 0.17, 0.126, 0.11, 0x1c1717, 0, 0.38)
    p.box(u, v, z + 0.11, 0.138, 0.068, 0.036, i % 2 ? 0xc1b7a1 : 0x83776f, 0, 0.38)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8
    p.box(
      x + 1.32 + 0.21 * Math.cos(a),
      y - 0.29 + 0.19 * Math.sin(a),
      0.12,
      0.096,
      0.175,
      0.16,
      iron,
      0,
      a,
    )
  }
  for (const side of [-1, 1]) {
    const u = x + 0.19 * side
    p.box(u, y + 0.21, 0.1, 0.28, 0.61, 0.18, dark, mat.wood)
    p.box(u, y + 0.09, 0.27, 0.27, 0.36, 0.26, wood)
    p.box(u, y + 0.09, 0.53, 0.18, 0.25, 0.021, iron)
    p.box(u, y + 0.29, 0.38, 0.078, 0.06, 0.082, cream)
  }
}

function bucket(p: Paint, x: number, y: number) {
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 12
    p.box(
      x + Math.cos(a) * 0.27,
      y + Math.sin(a) * 0.27,
      0,
      0.084,
      0.136,
      0.42 + noise(y, j) * 0.19,
      wood,
      mat.wood,
      a,
    )
    p.box(x + Math.cos(a) * 0.3, y + Math.sin(a) * 0.3, 0.12, 0.061, 0.19, 0.074, iron, 0, a)
  }
  p.box(x + 0.2, y - 0.36, 0, 0.57, 0.16, 0.08, oak, mat.wood, -0.8)
  p.box(x - 0.71, y + 0.18, 0, 0.52, 0.21, 0.105, 0x91a09e)
  p.box(x - 0.45, y + 0.18, 0, 0.04, 0.21, 0.113, 0x94443b)
  for (const s of [-1, 1])
    p.box(x - 1.04, y + 0.18 + s * 0.081, 0, 0.24, 0.087, 0.087, 0x687673, 0, -0.6 * s)
}

export function huntSigns(p: Paint, visible: Prop[]) {
  for (const b of visible) {
    if (b.kind === 'tree' && b.hp && !b.floor) {
      const brush = thicket(b)
      for (let i = 0; i < 6; i++) {
        const a = 2.4 * i
        p.sprite(
          brush.x + 0.3 * Math.cos(a),
          brush.y + 0.3 * Math.sin(a),
          0.04,
          0.59,
          0.36 + 0.32 * noise(i, b.x),
          tone(0x657e34, 0.7 + 0.57 * noise(i, b.y)),
          mat.leaf,
        )
      }
    }
    if (!b.id.startsWith('hunt-') || b.hp <= 0) continue
    const { x, y } = b
    if (b.id.startsWith('hunt-kiln')) kiln(p, x, y)
    else if (b.id.startsWith('hunt-chain')) collar(p, x, y)
    else if (b.id.startsWith('hunt-weir')) {
      for (let i = 0; i < 9; i++)
        p.box(
          x - 1.69 + i * 0.42,
          y + 0.14 * Math.sin(i),
          -0.06,
          0.46,
          0.49,
          0.28 + noise(i, y) * 0.26,
          tone(0x958475, 0.78 + noise(i, 4) * 0.3),
          mat.stone,
          i,
        )
    } else if (b.id.startsWith('hunt-bucket')) bucket(p, x, y)
    else if (b.name === '兎の巣') {
      p.box(x, y - 0.17, 0, 0.73, 0.45, 0.24, 0x694829, mat.plaster)
      p.box(x, y + 0.02, 0, 0.38, 0.19, 0.2, 0x291f16)
      for (let i = 0; i < 11; i++) {
        const a = (i * tau) / 11
        p.sprite(
          x + 0.46 * Math.cos(a),
          y - 0.27 + 0.27 * Math.sin(a),
          0.13,
          0.48,
          0.43 + 0.28 * noise(x, i),
          tone(0x6f862f, 0.8 + noise(y, i) * 0.6),
          mat.leaf,
        )
      }
      for (let j = 0; j < 6; j++)
        p.ground(
          x - 0.35 + noise(x, j) * 0.7,
          y + noise(y, j) * 0.53,
          0.02,
          0.22,
          0.04,
          cream,
          0,
          j,
        )
    } else if (b.kind === 'sign') {
      const theta = b.angle ?? 0,
        u = Math.cos(theta),
        v = Math.sin(theta)
      for (let i = -2; i < 3; i++) {
        const step = (i % 2 === 0 ? 1 : -1) * 0.12
        const cx = x + u * i * 0.5 - v * step,
          cy = y + v * i * 0.5 + u * step
        p.ground(cx, cy, 0.012, 0.2, 0.143, dark, 0, theta)
        if (b.id.startsWith('hunt-claws') && i < 0)
          p.ground(cx - u * 0.14, cy - v * 0.14, 0.012, 0.085, 0.12, dark, 0, theta)
        else
          for (let j = -1; j <= 1; j++)
            p.ground(
              cx + u * 0.145 - v * j * 0.078,
              cy + v * 0.145 + u * j * 0.078,
              0.012,
              0.083,
              0.06,
              dark,
              0,
              theta,
            )
      }
    }
  }
}
