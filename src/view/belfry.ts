import type { Game, Prop } from '../game/model'
import { weightHeight } from '../game/bell'
import { type Paint, beam, iron, dark, wood, oak, cream, tau, tone } from './paint'
import { mat } from './palette'

const brass = 0xd59842
function gears(p: Paint, x: number, y: number, z: number, angle: number, r: number) {
  const teeth = 14
  for (let i = 0; i < teeth; i++) {
    const a = angle + (tau * i) / teeth,
      u = r * Math.cos(a),
      v = r * Math.sin(a)
    p.rod(
      x + u,
      y,
      z + v,
      Math.cos(a + tau / teeth) * r - u,
      0,
      Math.sin(a + tau / teeth) * r - v,
      0.19,
      wood,
    )
    if (i % 2 === 0) p.rod(x, y, z, u, 0, v, 0.094, oak)
    p.rod(x + u, y, z + v, 0.18 * u, 0, 0.18 * v, 0.113, brass)
  }
  p.box(x, y, z - 0.12, 0.24, 0.41, 0.24, iron)
}

function hanging(p: Paint, x: number, y: number, z: number, k: number, phase: number) {
  const s = Math.sin(phase),
    c = Math.cos(phase)
  const profile = [0.34, 0.47, 0.51, 0.56, 0.6, 0.64, 0.7, 0.82, 1]
  for (const [i, d] of profile.entries()) {
    const down = (i * 0.103 + 0.15) * k,
      r = d * k
    p.box(
      x + s * down,
      y,
      z - down * c - 0.12 * k,
      r,
      r,
      0.15 * k,
      i === 2 || i === 7 ? 0x805531 : i === 8 && k > 1 ? 0xffbd58 : tone(brass, 1 - i * 0.033),
    )
  }
  p.rod(x, y, z, s * k, 0, -c * k, 0.09 * k, iron)
  p.box(x + s * 1.15 * k, y, z - 1.29 * c * k, 0.19 * k, 0.19 * k, 0.22 * k, dark)
}

function counterweight(p: Paint, x: number, y: number, z: number, top: number) {
  p.rod(x, y, z, 0, 0, top - z, 0.091, cream)
  p.box(x, y, z, 0.44, 0.44, 0.69, iron, mat.wood)
  for (const h of [0.08, 0.54]) p.box(x, y, z + h, 0.48, 0.48, 0.079, brass)
}

export function belfry(p: Paint, g: Game, b: Prop, tower: boolean) {
  const { x, y } = b
  const time = 20 - Math.max(0, (b.ready ?? 0) - g.time) / 24
  const swing = 0.55 * Math.sin(6 * time) * Math.exp(-time * 0.26)
  const lift = weightHeight(g, b)
  if (tower) {
    hanging(p, x, y, 10, 1.58, swing)
    p.box(x, y, 9.94, 3.25, 0.24, 0.24, beam)
    for (const s of [-1, 1]) p.box(x + s * 1.47, y, 9.89, 0.18, 0.33, 0.91, iron)
    // 軒の外へ張り出した滑車。地上からも屋根の補修跡の横に錘が見える。
    p.box(x - 2.06, y + 1.56, 9.92, 1.49, 0.19, 0.24, wood)
    p.rod(x - 1.57, y + 1.56, 9.03, -0.75, 0, 0.9, 0.16, beam)
    gears(p, x - 2.5, y + 1.56, 9.94, lift * tau * 2.4, 0.31)
    counterweight(p, x - 2.5, y + 1.56, 5.18 + lift * 3.13, 9.95)
    return
  }
  const base = b.floor ? 1.87 : 2.25
  for (const s of [-1, 1]) p.box(x + 0.63 * s, y, 0.05, 0.155, 0.19, base, beam, mat.wood)
  p.box(x, y, base, 1.68, 0.29, 0.18, wood)
  hanging(p, x, y, base, b.floor ? 0.8 : 0.92, swing)
  if (!b.floor) {
    gears(p, x - 0.67, y + 0.13, 1.73, lift * tau * 1.7, 0.51)
    counterweight(p, x + 0.66, y + 0.29, 0.11 + lift * 1.26, base + 0.09)
    p.rod(x - 0.67, y + 0.29, 2.29, 1.33, 0, 0, 0.077, cream)
    if (!b.barred) p.box(x - 0.68, y + 0.37, 1.31, 0.135, 0.24, 0.123, brass)
  }
  p.rod(x - 0.37, y + 0.37, base, 0, 0, -base + 0.49 + 0.16 * swing, 0.086, cream)
  p.box(x - 0.37, y + 0.37, 0.44 + 0.16 * swing, 0.22, 0.14, 0.14, oak)
}
