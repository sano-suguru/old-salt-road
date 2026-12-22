import type { Prop } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, beam, iron, oak, wood } from './paint'

// 裏庭の薪置き。中身を抜いた後は、擦れた桟と両端の支えだけが残る。
// 空にして別の家へ運んだり、建築で九十度回した場合も実物の長辺に沿って積む。
export function woodpile(p: Paint, b: Prop) {
  const turn = b.h > b.w
  function part(
    u: number,
    v: number,
    z: number,
    w: number,
    d: number,
    h: number,
    c: number,
    m = 0,
  ) {
    if (turn) p.box(b.x - v, b.y + u, z, d, w, h, c, m)
    else p.box(b.x + u, b.y + v, z, w, d, h, c, m)
  }
  for (const s of [-1, 1]) {
    part(s * 0.46, 0, 0, 0.16, 0.55, 0.16, beam, mat.wood)
    part(0, s * 0.158, 0.11, 1.4, 0.14, 0.09, 0x91643a, mat.wood)
    part(s * 0.643, 0, 0.09, 0.102, 0.104, 0.56, wood, mat.wood)
    part(s * 0.643, 0, 0.51, 0.113, 0.18, 0.074, iron)
    part(s * 0.643, 0, 0.65, 0.103, 0.16, 0.031, oak)
  }
  let count = 0
  let stored = false
  for (const item of b.items) {
    if (item.item === 'wood') count += item.count
    else stored = true
  }
  // 薪一本を二つ割りの一段で描き、一束四本まで積む。余分な束は太い帯でまとめる。
  const layers = Math.min(4, count)
  for (let i = 0; i < layers; i++) {
    const z = 0.2 + i * 0.233
    for (const s of [-1, 1]) {
      const u = (noise(i + s, b.x) - 0.5) * 0.07
      const v = s * (0.118 + noise(i, b.y + s) * 0.022)
      const width = 0.921 + noise(b.y + s, i) * 0.193
      part(u, v, z, width, 0.186, 0.19, i % 2 ? 0xa35724 : 0x73381c, mat.wood)
      part(u, v, z + 0.094, width - 0.022, 0.232, 0.067, i % 2 ? 0xb06124 : 0x954927, mat.wood)
      part(u, v, z + 0.163, width, 0.137, 0.071, s < 0 ? 0xffcd7b : 0xe69d4a, mat.wood)
      for (const t of [-1, 1])
        part(u + (t * width) / 2, v, z + 0.018, 0.064, 0.165, 0.187, 0xffdc8c)
    }
  }
  if (layers) {
    for (const u of [-0.269, 0.25])
      part(u, 0, 0.198, count > 4 ? 0.118 : 0.051, 0.534, layers * 0.234, 0xffda97)
  }
  if (stored) {
    const z = 0.2 + layers * 0.233
    part(0, 0, z, 0.72, 0.46, 0.27, 0x63928a)
    part(0, 0, z, 0.098, 0.48, 0.29, 0xd8c698)
  }
}
