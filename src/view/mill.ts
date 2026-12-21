import type { Game, Prop } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, wood, iron, oak, cream, tau, white } from './paint'
export function machine(p: Paint, g: Game, b: Prop) {
  const { x, y, w, h } = b
  p.box(x, y, 0.09, w, h, 1.09, wood, mat.wood)
  p.box(x, y, 1.17, w + 0.09, h + 0.09, 0.22, iron)
  for (const s of [-1, 1]) p.box(x + s * 0.36, y, 0.24, 0.108, 0.125, 1.41, oak)
  if (b.kind === 'loom') {
    for (let i = 0; i < 7; i++) p.box(x - 0.24 + i * 0.08, y + 0.2, 0.6, 0.046, 0.07, 1.12, cream)
  } else {
    const phase = b.ready && b.ready > g.time ? p.seconds : 0
    p.sprite(x, y + h * 0.55, 0.4, 1.26, 1.42, oak, mat.ring)
    for (let i = 0; i < 6; i++)
      p.rod(
        x,
        y + h * 0.55,
        1.11,
        0.61 * Math.cos(phase + (i * tau) / 6),
        0,
        0.63 * Math.sin(phase + (i * tau) / 6),
        0.094,
        oak,
      )
    if (b.name === 'ふいご' && b.stage) {
      p.ground(x, y + 2, 0.12, 1.2, 3, 0xffbc45, mat.ring)
      if (b.stage === 2)
        for (let i = 0; i < 8; i++)
          p.sprite(x, y + 0.5 + i * 0.38, 0.14, 1.1, 1.4 + noise(i, 2), white, mat.glow)
    }
  }
}
