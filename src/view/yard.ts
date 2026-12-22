import type { House } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, beam, wood, oak, tone } from './paint'

// 持ち出しに使った手車の両輪。棚が壁際のどちらにあっても戸口でそろい、
// 土間から敷居を越えて沈み、奥の車輪ほど細く途切れながら道へ向かう。
export function ruts(p: Paint, h: House, front: number) {
  if (h.history !== 'moved') return
  const { x, y } = h
  const door = h.h / 2
  const bend = (noise(x + 4, y) < 0.5 ? -1 : 1) * (1.45 + noise(y + 3, x))
  for (const side of [-1, 1]) {
    let a = x + side * 0.39,
      b = y + front * 0.27,
      c = 0.097
    for (let i = 0; i < 7; i++) {
      const t = Math.max(0, i - 1) / 5
      const u = x + side * (0.39 + 0.15 * t) + bend * t * t
      const v = y + front * (door + (i === 0 ? 0 : 0.41 + 3.84 * t))
      const z = i === 0 ? 0.097 : 0.009
      const dx = u - a,
        dy = v - b
      const len = Math.hypot(dx, dy)
      const m = (front * dy) / len,
        n = (-front * dx) / len
      const width = 0.107 - (i === 6 ? 0.038 : 0)
      for (const rim of [false, true]) {
        const offset = (rim ? 0.56 : -0.5) * width
        const w = rim ? width * 0.54 : width
        p.quad(
          a + offset * m,
          b + offset * n,
          c,
          dx,
          dy,
          z - c,
          m * w,
          n * w,
          0,
          rim ? (i === 0 ? 0xd2b27e : 0xc2a168) : i === 0 ? 0x785433 : i > 4 ? 0x805f40 : 0x624329,
        )
      }
      if (i > 0) {
        const r = noise(x + i, y + side)
        p.ground(
          u + side * (0.12 + 0.1 * r),
          v - 0.32 * front,
          z + 0.001,
          0.115,
          0.19 + r * 0.28,
          0x795534,
          mat.leaf,
          bend * t,
        )
      }
      a = u
      b = v
      c = z
    }
  }
}

// 裏木戸へ往復した片足ずつの泥。薪を割った木口と樹皮の欠片は敷居の脇へ。
export function firewood(p: Paint, h: House, side: number, cut: boolean, storage: boolean) {
  const { x, y, w } = h
  const v = y + (side * h.h) / 2
  for (let i = 0; i < 6; i++) {
    const u = x + 0.18 * (i % 2 ? 1 : -1) + noise(i, y) * 0.12,
      b = v + side * (0.12 + i * 0.35)
    p.ground(u, b, 0.093, 0.19, 0.34, 0x5d4532, mat.leaf, (i % 2 ? 1 : -1) * 0.21)
    p.ground(u, b + side * 0.16, 0.094, 0.13, 0.09, 0x775339)
  }
  if (cut && !storage) return
  // 新しい庭の薪は、奥の壁と一緒に隠したり移設後も描いたりしない。割り屑は元の地面に残る。
  const left = x - (storage ? 2 : w * 0.265)
  const count = storage
    ? 0
    : h.history === 'moved'
      ? 2
      : h.history === 'raid'
        ? 4
        : 7 + Math.floor(noise(y, x) * 4)
  for (let i = 0; i < count; i++) {
    const a = left + noise(i, y) * 0.18
    const b = v + side * (0.31 + (i % 2) * 0.232)
    const z = 0.044 + Math.floor(i / 2) * 0.19
    const length = 1.14 + 0.41 * noise(x + 5, i)
    p.box(a, b, z, length, 0.22, 0.2, i % 3 ? wood : beam, mat.wood)
    for (const s of [-1, 1])
      p.box(a + length * s * 0.5, b, z + 0.028, 0.044, 0.19, 0.15, tone(oak, 1.26))
  }
  for (let j = 0; j < 7; j++) {
    const a = left + noise(x - 2, j) - 0.36
    const b = v + side * (0.65 + 0.65 * noise(j, y))
    p.ground(
      a,
      b,
      storage ? 0.075 : 0.026,
      0.16 + noise(j, x) * 0.19,
      0.078,
      j % 3 ? oak : beam,
      0,
      j * 0.87,
    )
  }
}

// 踏み固めた戸前と、木組みを登る豆の蔓。切り取り中は地面と石だけを残す。
export function threshold(p: Paint, h: House, front: number, cut: boolean) {
  const { x, y, w } = h
  const v = y + front * (h.h / 2 + 0.24)
  for (let i = 0; i < 5; i++) {
    const u = x + noise(x, i) * 0.42 - 0.23
    const m = v + front * (i * 0.68 + 0.39)
    p.ground(
      u,
      m,
      -0.004,
      1.54 + noise(i, y) * 0.49,
      1.49,
      i > 2 ? 0x976f48 : 0x805f3d,
      mat.leaf,
      i * 0.41,
    )
  }
  // 板を重ねずに一枚石をずらして敷く。両輪の跡が付く入口は土のまま。
  if (h.history !== 'moved') {
    for (let i = 0; i < 2; i++) {
      const u = x + (i - 0.5) * 0.7
      const b = v + front * (0.18 + 0.07 * i)
      p.box(u, b, -0.014, 0.695, 0.73, 0.089, i ? 0xa99270 : 0xb6a183, mat.stone, 0.044 - 0.081 * i)
      p.ground(u, b, 0.08, 0.54, 0.52, 0xb49c77, mat.leaf, i * 0.55)
    }
  }
  if (cut) return
  const left = noise(y - 1, x) < 0.5 ? -1 : 1
  const root = x + left * (w * 0.5 - 0.53)
  const stems = h.history === 'moved' ? 1 : 2
  const z = (h.history === 'raid' ? 0.71 : 1.43) + noise(y + 1, x) * 0.85
  for (let i = 0; i < stems; i++) {
    const a = root - left * i * 0.87
    const reach = z * (i ? 0.73 : 1)
    const dir = i ? 1 : -1
    p.rod(a, v, 0.017, dir * 0.19, 0, reach, 0.055, 0x4a522c)
    for (let j = 0; j < reach * 5; j++) {
      const b = noise(x + j, y + i) * 0.29 + 0.24
      const u = a + dir * ((0.19 * j) / (reach * 5) + (j % 2 ? 0.145 : -0.12))
      const c = j % 3 ? 0x667529 : 0x93a242
      p.quad(
        u - 0.5 * b,
        v + front * 0.058,
        j * 0.191,
        b,
        0,
        0,
        0,
        -front * 0.084,
        0.35,
        c,
        mat.leaf,
      )
      if (j % 4 === 2)
        p.box(u + 0.11, v + front * 0.087, 0.17 + j * 0.191, 0.101, 0.115, 0.096, 0xf4ce72)
    }
  }
}

export function linen(p: Paint, h: House, u: number, v: number, side: number) {
  const color = noise(h.x, h.y)
  const fillet = color < 0.31 ? 0x3e766d : color < 0.62 ? 0x99624b : 0x52778e
  const dyes = [0xedd5a0, fillet, 0xf3dfb7]
  for (const j of [-1, 0, 1]) {
    if (h.history === 'raid' && j === 1) continue
    const x = u + j * 0.64
    const c = dyes[j + 1]!
    const hem = 1.04 + j * 0.11 + noise(j + 4, h.y) * 0.26
    const top = 2.04 + j * 0.035
    // 折り返しの重みと裾の一筋。手前と奥どちらから見ても竿に掛かる。
    p.box(x, v, hem, 0.55, 0.074, top - hem, c, mat.plaster)
    p.box(x + 0.21, v, hem - 0.046, 0.109, 0.113, top - hem + 0.046, tone(c, 0.75))
    p.box(x, v, hem + 0.08, 0.55, 0.123, 0.082, j ? fillet : 0xe8d7b1)
    p.box(x - 0.15, v, top - 0.048, 0.069, 0.121, 0.14, oak)
    if (j === 0)
      p.box(x - 0.086, v + side * 0.041, hem + 0.28, 0.15, 0.038, 0.139, tone(fillet, 1.24))
  }
}
