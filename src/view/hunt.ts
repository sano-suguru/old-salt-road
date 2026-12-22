import { sinB, cosB } from './projection'
import { deck, logs } from './surfaces'
import { focusPoint } from '../world/space'
import { thicket } from '../game/hare'
import type { Prop } from '../game/model'
import { type Paint, beam, dark, oak, iron, wood, tau, cream, tone } from './paint'
import { noise, mat } from './palette'

// 丸太の木口、渡し材、たるんだ縄。浅瀬に隣接する北の橋だけに用いる。
export function logBridge(p: Paint) {
  const [x, y] = deck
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
  p.ground(...deck, 0x35251e, mat.wood)
  for (const [n, log] of logs.entries()) {
    const [, v, , len] = log.bark
    p.box(...log.bark, tone(wood, 0.73 + 0.39 * noise(5, n)), mat.wood)
    p.box(...log.top, tone(oak, 0.7 + noise(7, n) * 0.27), mat.wood)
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

function collar(p: Paint, mark: Prop) {
  // 間口7mで左右を逆にしたとき、西の壁芯から寝台の縁までは0.85m。
  // 壁沿いに鉄輪を置き、留め金の南にはつま先を内へ向けた一足。
  const { x, y } = focusPoint(mark)
  const u = x - 0.34,
    v = y - 0.62
  p.box(u, v, 0.07, 0.14, 0.26, 1.85, beam, mat.wood)
  p.box(u + 0.05, v, 1.42, 0.16, 0.34, 0.34, iron)
  p.box(u + 0.15, v, 1.51, 0.13, 0.14, 0.13, 0xd5b37c)
  // 交互に捻った環。暗い壁でも輪の内側に隙間が残るよう両端を別々に光らせる。
  for (let i = 0; i < 6; i++) {
    const t = i / 5,
      a = u + 0.215 + 0.21 * t
    const z = 1.29 - 0.21 * i
    const turn = i % 2 ? 1.89 : 0.32
    for (const side of [-1, 1]) {
      p.box(
        a + 0.088 * side * Math.cos(turn),
        v + 0.088 * side * Math.sin(turn),
        z + 0.026,
        0.067,
        0.08,
        0.246,
        side > 0 ? 0xbcc4b9 : 0x393439,
        0,
        turn,
      )
      p.box(
        a,
        v,
        z + (side > 0 ? 0.244 : 0),
        0.21,
        0.079,
        0.069,
        side > 0 ? 0xede3c2 : 0x868381,
        0,
        turn,
      )
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const cx = x - 0.01 + 0.18 * Math.cos(a),
      cy = v + 0.18 * Math.sin(a)
    p.box(cx, cy, 0.12, 0.093, 0.15, 0.16, iron, 0, a)
    p.box(cx, cy, 0.28, 0.069, 0.14, 0.024, i === 0 ? cream : 0x988b76, 0, a)
  }
  for (const side of [-1, 1]) {
    const a = y + 0.18 * side
    p.box(x, a, 0.084, 0.618, 0.29, 0.079, 0x211813)
    p.box(x + 0.02, a, 0.162, 0.556, 0.261, 0.142, 0x622a18)
    p.box(x + 0.192, a, 0.28, 0.19, 0.226, 0.038, 0xac5c32)
    p.box(x - 0.131, a, 0.296, 0.245, 0.23, 0.32, 0x5b2e21)
    p.box(x - 0.117, a, 0.572, 0.27, 0.262, 0.085, 0xa96737)
    p.box(x - 0.117, a, 0.653, 0.176, 0.17, 0.021, 0x211813)
    p.box(x + 0.005, a, 0.359, 0.072, 0.205, 0.115, cream)
    p.box(x + 0.029, a, 0.308, 0.072, 0.171, 0.042, 0xd8ab76)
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
      // 刈った草のくぼみへ潜る。背と耳を隠し切らず、寝ている獲物の尾も残す。
      const hollow = b.id.startsWith('D-copse-')
      for (let i = 0; i < 6; i++) {
        const a = 2.4 * i
        const height = hollow ? 0.14 + 0.095 * noise(i, b.x) : 0.36 + 0.32 * noise(i, b.x)
        p.sprite(
          brush.x + 0.3 * Math.cos(a),
          brush.y + 0.3 * Math.sin(a),
          0.04,
          hollow ? 0.39 : 0.59,
          height,
          tone(0x657e34, 0.7 + 0.57 * noise(i, b.y)),
          mat.leaf,
        )
      }
    }
    if (!b.id.startsWith('hunt-') || b.hp <= 0) continue
    const { x, y } = b
    if (b.id.startsWith('hunt-kiln')) kiln(p, x, y)
    else if (b.id.startsWith('hunt-chain')) collar(p, b)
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

// 果樹園の縁は薪を切った後のひこばえ。村の北は幹を残し、枝の方を落とした楡。
// 巣から見た奥へ枝を張らせ、手前は兎が隠れる低い下草だけにする。
export function coppice(p: Paint, b: Prop, cut: boolean) {
  const { x, y } = b
  const brush = thicket(b)
  const angle = (b.angle ?? 0) + Math.PI
  const high = y < 1510
  const shoots = high ? 4 : 7
  const h = (high ? 0.9 : 0.36) + noise(x, y) * 0.56
  const leaves = high ? 0x5e843f : 0x76863a
  const top = cut ? 0.42 : h
  p.box(x, y, 0, 0.36, 0.34, top, beam, mat.wood)
  p.box(x, y, top, 0.28, 0.28, 0.052, oak)
  for (let i = 0; i < shoots; i++) {
    const a = angle + (noise(x, i) - 0.5) * 3.7
    const r = 0.38 + noise(y, i) * 0.88
    const dx = Math.cos(a) * r,
      dy = Math.sin(a) * r
    p.rod(x, y, 0.22, -dx * 0.4, -dy * 0.4, -0.21, 0.12, dark)
    if (cut) {
      if (i < 2) {
        p.rod(x, y, 0.28, dx * 0.52, dy * 0.52, 0.19, 0.092, beam)
        p.sprite(
          x + dx * 0.55,
          y + dy * 0.55,
          0.26,
          0.66,
          0.44,
          tone(leaves, 0.81 + i * 0.22),
          mat.leaf,
        )
      }
      continue
    }
    const z = h + 0.2 + noise(x + y, i) * (high ? 1.4 : 0.7)
    p.rod(x, y, h * 0.47, dx * 0.73, dy * 0.73, z - h * 0.47, 0.096, beam)
    for (let j = 0; j < 4; j++) {
      const u = dx * (0.62 + j * 0.13)
      const v = dy * (0.62 + j * 0.13)
      const height = 0.62 + noise(i + x, j) * 0.66
      // 草にかぶる手前の枝葉だけ幅を抑える。兎がいない時も同じ木立になる。
      const foot = z - height * 0.55 + noise(y + j, i) * 0.22
      const bx = x + u - brush.x,
        by = y + v - brush.y
      const front = bx * p.sin + by * p.cos
      let width = 0.88 + noise(i + y, j) * 0.53
      if (
        front > 0 &&
        foot * cosB - front * sinB < 0.49 &&
        (foot + height) * cosB - front * sinB > 0.07
      ) {
        width = Math.min(width, 2 * (Math.abs(bx * p.cos - by * p.sin) - 0.24))
        if (width < 0.3) continue
      }
      p.sprite(
        x + u,
        y + v,
        foot,
        width,
        height,
        tone(leaves, 0.83 + noise(i, j) * 0.48 - u * 0.15 + v * 0.12),
        mat.leaf,
      )
    }
  }
  for (let i = 0; i < 10; i++) {
    const d = 0.42 + noise(i, x) * 0.28
    const u = x + Math.cos(i * 2.4) * d,
      v = y + Math.sin(i * 2.4) * d
    p.ground(u, v, 0.011, 0.38, 0.48, tone(0x72613a, 0.72 + noise(i, x) * 0.32), mat.leaf, i)
    if (i % 2 === 0)
      p.sprite(
        (brush.x + u) * 0.5,
        (brush.y + v) * 0.5,
        0,
        0.57,
        0.29,
        tone(leaves, 0.66 + noise(i, y) * 0.37),
        mat.leaf,
      )
  }
}
