import type { House, Prop } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, iron, oak, rock, wood, beam, cream, dark } from './paint'

export function furniture(p: Paint, b: Prop, home?: House) {
  const { x, y, w, h } = b
  switch (b.kind) {
    case 'shelf':
      for (const s of [-1, 1]) p.box(x + s * (w - 0.09) * 0.5, y, 0, 0.108, h, 1.69, beam)
      for (let i = 0; i < 4; i++) p.box(x, y, 0.2 + i * 0.47, w, h, 0.089, oak, mat.wood)
      for (const [i, item] of b.items.slice(0, 9).entries()) {
        const z = 0.3 + Math.floor(i / 3) * 0.47
        const u = x + w * ((i % 3) - 1) * 0.292
        p.box(
          u,
          y,
          z,
          0.26,
          0.31,
          0.215,
          item.item === 'bread' ? 0xe59439 : item.item === 'clean' ? cream : rock,
        )
        p.box(u, y, z + 0.217, 0.19, 0.26, 0.075, cream)
      }
      break
    case 'bed': {
      const blanket = home?.name === '兵舎' ? 0x474f61 : noise(x, y) < 0.5 ? 0x56756a : 0x903c2e
      for (const s of [-1, 1]) {
        for (const t of [-1, 1])
          p.box(x + s * w * 0.44, y + t * h * 0.45, 0.08, 0.109, 0.115, t < 0 ? 0.74 : 0.45, beam)
        p.box(x + s * w * 0.45, y, 0.22, 0.081, h, 0.17, oak, mat.wood)
      }
      p.box(x, y - h * 0.46, 0.26, w, 0.086, 0.45, wood, mat.wood)
      p.box(x, y, 0.27, w - 0.09, h - 0.11, 0.17, 0xcda861)
      p.box(x, y - h * 0.31, 0.44, w * 0.76, 0.32, 0.15, cream)
      p.box(x, y + h * 0.18, 0.44, w + 0.01, h * 0.61, 0.096, blanket)
      for (const i of [0, 1]) p.ground(x, y + h * 0.34 + i * 0.108, 0.55, w, 0.052, cream)
      break
    }
    case 'crate':
      p.box(x, y, 0.08, w, h, 0.75, oak, mat.wood)
      for (const s of [-1, 1]) p.box(x + s * w * 0.32, y, 0.08, 0.08, h + 0.036, 0.789, iron)
      p.box(x, y, 0.69, w + 0.06, h + 0.06, 0.078, dark)
      break
  }
}
