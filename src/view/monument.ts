import type { Plot, Prop } from '../game/model'
import { tallness } from '../world/monuments'
import { mat, noise } from './palette'
import { type Paint, tau, tone } from './paint'

const stone = 0x565149,
  dressed = 0x676055,
  dark = 0x141210,
  timber = 0x3a2e25

// 市壁、聖堂、主塔の壁。長手方向に分けて積み、上端の欠けを一つずつ変える。
export function masonry(p: Paint, b: Prop, cut: boolean) {
  const flat = b.w >= b.h,
    d = flat ? b.w : b.h,
    t = flat ? b.h : b.w,
    top = cut ? 0.55 : tallness(b)
  const key = Math.round(b.x * 8) * 31 + Math.round(b.y * 8)
  const roll = (i: number, j = 0) => noise(key + i, key * 5 + j)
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
  const shade = 0.86 + roll(1) * 0.24
  if (b.name === '聖堂の柱') {
    // 束ね柱。折れた柱には天井の骨だけが斜めに残る。
    p.box(b.x, b.y, -0.05, d, t, cut ? 0.4 : 0.7, tone(dressed, shade), mat.stone)
    if (cut) return
    p.box(b.x, b.y, 0.65, d * 0.62, t * 0.62, top - 0.65, tone(dressed, shade), mat.stone)
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const)
      p.box(
        b.x + u * d * 0.33,
        b.y + v * t * 0.33,
        0.65,
        0.24,
        0.24,
        top - 0.9 - roll(u + 4, v + 4) * 0.7,
        tone(dressed, shade * 1.12),
        mat.stone,
      )
    if (top > 6.4) p.box(b.x, b.y, top - 0.3, d * 0.95, t * 0.95, 0.42, dressed, mat.stone)
    return
  }
  const tower = b.name === '城壁塔'
  if (tower) {
    p.box(
      b.x,
      b.y,
      -0.05,
      b.w + 0.3,
      b.h + 0.3,
      cut ? 0.5 : 1.1,
      tone(stone, shade * 0.85),
      mat.stone,
    )
    p.box(b.x, b.y, 0, b.w, b.h, top, tone(stone, shade), mat.stone)
    if (cut) {
      p.ground(b.x, b.y, top + 0.01, b.w * 0.7, b.h * 0.7, dark)
      return
    }
    for (const side of [-1, 1]) {
      p.box(b.x, b.y + side * (b.h / 2 + 0.02), top * 0.52, 0.2, 0.05, 0.95, dark)
      p.box(b.x + side * (b.w / 2 + 0.02), b.y, top * 0.52, 0.05, 0.2, 0.95, dark)
    }
    p.box(b.x, b.y, top - 0.25, b.w + 0.34, b.h + 0.34, 0.28, tone(dressed, shade), mat.stone)
    // 胸壁の内側は暗く落ちている。
    p.ground(b.x, b.y, top + 0.04, b.w - 0.7, b.h - 0.7, 0x24211e)
    for (const side of [-1, 1])
      for (let i = -1; i <= 1; i++) {
        const lost = roll(i + 3, side + 3) < 0.28 ? 0.2 : 0.85
        p.box(
          b.x + i * b.w * 0.38,
          b.y + side * (b.h / 2 - 0.1),
          top,
          b.w * 0.22,
          0.5,
          lost,
          tone(stone, shade * 1.05),
          mat.stone,
        )
        if (i === 0)
          p.box(
            b.x + side * (b.w / 2 - 0.1),
            b.y,
            top,
            0.5,
            b.h * 0.24,
            lost,
            tone(stone, shade * 1.05),
            mat.stone,
          )
      }
    return
  }
  const holy = b.name === '聖堂の壁' || b.name === '鐘塔の壁'
  if (holy && d < 1.6) {
    // 側壁を支える控え壁。
    p.box(b.x, b.y, -0.05, b.w, b.h, top * 0.6, tone(stone, shade), mat.stone)
    if (!cut)
      p.box(b.x, b.y, top * 0.6, b.w * 0.86, b.h * 0.62, top * 0.4, tone(stone, shade), mat.stone)
    return
  }
  const color = tone(holy ? dressed : stone, shade)
  const broken = !cut && tallness(b) < 2.5
  const n = cut ? 1 : Math.max(2, Math.round(d / (broken ? 0.7 : 1.05))),
    span = d / n
  p.box(
    b.x,
    b.y,
    -0.05,
    b.w + (flat ? 0 : 0.16),
    b.h + (flat ? 0.16 : 0),
    cut ? 0.5 : 0.75,
    tone(color, 0.82),
    mat.stone,
  )
  // 聖堂の側壁は一区画おきに尖頭窓を抜く。硝子は残っていない。
  const lancet = holy && !cut && top > 5 && d > 2.6
  for (let i = 0; i < n; i++) {
    const u = -d / 2 + span * (i + 0.5)
    const crown = broken
      ? top * (0.35 + roll(i, 2) * 0.65)
      : top - (roll(i, 2) < 0.24 ? roll(i, 3) * Math.min(1.6, top * 0.22) : 0)
    if (lancet && Math.abs(u) < span * 0.55) {
      const sill = top * 0.28,
        head = top * 0.74
      part(u, 0, 0, span + 0.01, t, sill, color, mat.stone)
      part(u, 0, head, span + 0.01, t, Math.max(0.2, crown - head), color, mat.stone)
      part(u, 0, sill, 0.13, 0.13, head - sill, tone(dressed, 0.8), mat.stone)
      continue
    }
    part(u, 0, 0, span + 0.01, t, crown, tone(color, 0.95 + roll(i, 4) * 0.1), mat.stone)
  }
  if (cut) return
  if (lancet)
    for (const s of [-1, 1]) {
      // 窓の頭を二枚の斜めの石で尖らせる。
      part(
        s * span * 0.42,
        0,
        top * 0.66,
        span * 0.32,
        t * 0.9,
        top * 0.09,
        tone(dressed, 0.9),
        mat.stone,
      )
    }
  if (holy) {
    part(0, 0, top * 0.22, d, t + 0.14, 0.16, tone(dressed, 1.1), mat.stone)
    return
  }
  if (broken) {
    for (let i = 0; i < 9; i++)
      part(
        (roll(i, 6) - 0.5) * d,
        (roll(i, 7) < 0.5 ? -1 : 1) * (t / 2 + 0.2 + roll(i, 8) * 0.7),
        -0.05,
        0.3 + roll(i, 9) * 0.4,
        0.34,
        0.16 + roll(i, 10) * 0.24,
        tone(stone, 0.7 + roll(i, 11) * 0.4),
        mat.stone,
        i,
      )
    return
  }
  // 矢狭間と、雨だれの黒い筋。
  if (roll(12) < 0.6)
    for (const s of [-1, 1]) part(d * 0.18, s * (t / 2 + 0.01), top * 0.45, 0.16, 0.04, 0.9, dark)
  if (b.name === '主塔の壁' && top > 6)
    for (const z of [0.36, 0.66])
      for (const s of [-1, 1]) {
        part(0, s * (t / 2 + 0.01), top * z, 0.62, 0.05, 1.15, dark)
        part(0, s * (t / 2 + 0.05), top * z - 0.12, 0.86, 0.14, 0.13, dressed, mat.stone)
      }
  part(0, 0, top - 0.5, d, t + 0.16, 0.16, tone(dressed, 0.9), mat.stone)
  const teeth = Math.max(1, Math.round(d / 1.5))
  for (let i = 0; i < teeth; i++) {
    if (roll(i, 13) < 0.2) continue
    part(
      -d / 2 + (d * (i + 0.5)) / teeth,
      t * 0.3,
      top - 0.05,
      0.8,
      t * 0.34,
      0.72,
      color,
      mat.stone,
    )
  }
}

export function pavement(p: Paint, h: Plot) {
  const { x, y, w, h: d } = h
  const roll = (i: number, j = 0) => noise(h.seed + i, h.seed * 3 + j)
  const slabs = (color: number, step: number, lost: number, z: number) => {
    const nx = Math.round(w / step),
      ny = Math.round(d / step)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const r = roll(i, j)
        if (r < lost) continue
        p.ground(
          x - w / 2 + ((i + 0.5) * w) / nx,
          y - d / 2 + ((j + 0.5) * d) / ny,
          z,
          w / nx - 0.05,
          d / ny - 0.05,
          tone(color, 0.75 + r * 0.4),
          mat.plaster,
        )
      }
  }
  if (h.use === 'square') {
    slabs(0x4e483f, 1.15, 0.2, -0.045)
    return
  }
  if (h.use === 'bridge') {
    // 空堀に渡した跳ね橋。鎖は切れ、板の間から底が見えている。
    p.ground(x, y, -0.057, w + 9, d - 0.8, 0x15130f, mat.leaf)
    p.ground(x, y, -0.053, w + 6, d - 1.6, 0x0d0c0a, mat.leaf)
    for (let i = 0; i < 13; i++) {
      if (roll(i) < 0.08) continue
      p.box(
        x + (roll(i, 1) - 0.5) * 0.2,
        y - d / 2 + 0.2 + i * 0.38,
        -0.05,
        4.3,
        0.31,
        0.05,
        tone(0x4a3a2c, 0.75 + roll(i, 2) * 0.5),
        mat.wood,
      )
    }
    for (const s of [-1, 1]) {
      p.rod(x + s * 2.1, y - d / 2 - 0.4, 2.6, s * 0.1, 1.9, -2.5, 0.06, 0x2c2a2b)
      p.box(x + s * 2.3, y, -0.05, 0.16, d, 0.12, timber, mat.wood)
    }
    return
  }
  p.ground(x, y, -0.062, w, d, 0x3a362f, mat.stone)
  slabs(h.use === 'nave' ? 0x5b554b : 0x4a443b, 1.35, h.use === 'nave' ? 0.12 : 0.3, -0.05)
  // 落ちた梁と垂木、焼けた長椅子。通る所を塞がない高さに伏せる。
  for (let i = 0; i < (h.use === 'nave' ? 20 : 11); i++) {
    const a = roll(i, 21) * tau,
      l = 1.6 + roll(i, 22) * 3.8
    const u = x + (roll(i, 23) - 0.5) * (w - 4),
      v = y + (roll(i, 24) - 0.5) * (d - 3)
    p.rod(
      u,
      v,
      0,
      Math.cos(a) * l,
      Math.sin(a) * l,
      roll(i, 25) * 0.7,
      0.15,
      i % 3 ? timber : 0x1f1b18,
    )
  }
  for (let i = 0; i < 26; i++) {
    const u = x + (roll(i, 31) - 0.5) * (w - 1),
      v = y + (roll(i, 32) - 0.5) * (d - 1)
    p.box(
      u,
      v,
      -0.05,
      0.2 + roll(i, 33) * 0.4,
      0.26,
      0.1 + roll(i, 34) * 0.18,
      tone(stone, 0.7 + roll(i, 35) * 0.5),
      mat.stone,
      i,
    )
  }
  if (h.use !== 'nave') return
  // 中央の通路に、縁の擦り切れた布が内陣まで続く。
  for (let i = 0; i < 14; i++) {
    if (roll(i, 41) < 0.16) continue
    p.ground(
      x - w * 0.42 + i * 2.1,
      y + (roll(i, 42) - 0.5) * 0.12,
      -0.04,
      2.12,
      1.35 - roll(i, 43) * 0.3,
      tone(0x3c2220, 0.8 + roll(i, 44) * 0.4),
      mat.plaster,
    )
  }
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      if (roll(i, 50 + s) < 0.36) continue
      const u = x - w * 0.3 + i * 2.5
      const a = (roll(i, 60 + s) - 0.5) * 0.5
      p.box(u, y + s * 2.6, 0, 0.42, 2.3, 0.4, timber, mat.wood, a)
      p.box(u + 0.24, y + s * 2.6, 0.3, 0.08, 2.3, 0.5, tone(timber, 0.85), mat.wood, a)
    }
}

export function altar(p: Paint, b: Prop) {
  p.box(b.x + 0.4, b.y, -0.05, b.w + 2.4, b.h + 2.2, 0.2, 0x5f594e, mat.stone)
  p.box(b.x, b.y, 0.1, b.w, b.h, 0.86, dressed, mat.stone)
  p.box(b.x, b.y, 0.94, b.w + 0.24, b.h + 0.24, 0.13, 0x757064, mat.stone)
  p.ground(b.x, b.y, 1.08, 0.9, 1.7, 0x2a0f0d, mat.blood, 0.3)
  for (let i = 0; i < 9; i++) {
    const r = noise(i, 7)
    p.box(
      b.x + (r - 0.5) * 1.1,
      b.y + (noise(3, i) - 0.5) * 2.7,
      1.07,
      0.09,
      0.09,
      0.06 + r * 0.22,
      0xa99c7c,
      mat.plaster,
    )
  }
}

// 絞首台。縄の三本のうち一本だけに、袋を被った遺体が残っている。
export function gallows(p: Paint, b: Prop) {
  const { x, y, w, h } = b
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      p.box(x + (s * w) / 2.3, y + (t * h) / 2.3, -0.05, 0.2, 0.2, 0.95, timber, mat.wood)
  p.box(x, y, 0.86, w, h, 0.12, 0x46382c, mat.wood)
  for (let i = 0; i < 4; i++)
    p.box(x - w / 2 - 0.16 - i * 0.24, y + 0.6, -0.05, 0.26, 0.9, 0.78 - i * 0.2, timber, mat.wood)
  for (const s of [-1, 1]) {
    p.box(x + s * 1.35, y - 0.3, 0.9, 0.18, 0.18, 3, timber, mat.wood)
    p.rod(x + s * 1.35, y - 0.3, 3.2, -s * 0.6, 0, 0.62, 0.11, timber)
  }
  p.box(x, y - 0.3, 3.85, 3.2, 0.2, 0.2, timber, mat.wood)
  for (const [i, u] of [-0.85, 0, 0.85].entries()) {
    if (i === 1) {
      p.rod(x + u, y - 0.3, 2.75, 0, 0, 1.1, 0.045, 0x776a52)
      p.box(x + u, y - 0.3, 2.42, 0.25, 0.23, 0.36, 0x5e5442, mat.plaster, 0.5)
      p.box(x + u, y - 0.3, 1.72, 0.42, 0.25, 0.7, 0x37302a, mat.plaster, 0.5)
      for (const s of [-1, 1]) {
        p.rod(x + u + s * 0.09, y - 0.3, 1.12, 0, s * 0.03, 0.64, 0.13, 0x2c2723)
        p.rod(x + u + s * 0.2, y - 0.3, 1.66, s * 0.03, 0.04, 0.66, 0.09, 0x4c4238)
      }
    } else {
      p.rod(x + u, y - 0.3, 3.1, 0, 0, 0.75, 0.04, 0x776a52)
      for (let k = 0; k < 6; k++) {
        const a = (k * tau) / 6,
          c = ((k + 1) * tau) / 6
        p.rod(
          x + u + Math.cos(a) * 0.15,
          y - 0.3,
          2.92 + Math.sin(a) * 0.19,
          (Math.cos(c) - Math.cos(a)) * 0.15,
          0,
          (Math.sin(c) - Math.sin(a)) * 0.19,
          0.04,
          0x776a52,
        )
      }
    }
  }
}
