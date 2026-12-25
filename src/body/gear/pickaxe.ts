import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { at, type Frame, type Vec } from '../core/rig.ts'
import { join, limb, sculpt, slab } from '../core/sculpt.ts'

const ochre = (v: number) => tint(0x5b4322, v, 1)
const gold = (v: number) => tint(0x7a5a26, v, 3)
const iron = (v: number) => tint(0x4c5058, v, 5)

// 片手のつるはし。柄がx、打ち込む先が+y。後ろの端は平たい刃にする。
export const pick = (broken = false) =>
  once('robber-pick' + broken, () => {
    const n = 0.6
    return sculpt(
      grain,
      [-0.17, -0.22, -0.06],
      [0.68, broken ? 0.17 : 0.36, 0.06],
      [
        { field: limb(-0.15, 0, 0, n + 0.03, 0, 0, 0.018, 0.022), ink: tint(0x4a2f22, 1.3, 2) },
        {
          field: limb(-0.12, 0, 0, 0.1, 0, 0, 0.0225),
          ink: (x) => ochre(Math.floor((x + 1) / 0.024) % 2 ? 1.3 : 0.8),
        },
        {
          field: (x, y, z) => {
            const t = y > 0 ? y / 0.34 : -y / 0.2
            const c = n - 0.15 * t * t * (y > 0 ? 1 : 0.45)
            const thick = y > 0 ? 0.036 * (1 - t) + 0.007 : 0.032 - 0.008 * t
            const wide = y > 0 ? 0.026 * (1 - t) + 0.01 : 0.018 + 0.022 * t
            return Math.max(
              t - (broken && y > 0 ? 0.36 : 1),
              Math.abs(x - c) - thick,
              Math.abs(z) - wide,
            )
          },
          ink: (_x, y) => (y > 0.24 || y < -0.16 ? iron(2.2) : iron(y > 0.1 ? 1.35 : 1)),
        },
        { field: slab(n, 0, 0, 0.044, 0.036, 0.036, 0.01), ink: gold(1.3) },
      ],
    )
  })
const arc = (a: number): Vec => [0.2 + Math.sin(a) * 0.075, 0, -0.075 + Math.cos(a) * 0.075]
// 左手に握る鉤。前へ伸びて下へ曲がる。
export const hook = () =>
  once('robber-hook', () => {
    const steps = [0, 0.8, 1.6, 2.4, 3.2, 4].map((a) => arc(a))
    return sculpt(
      grain,
      [-0.07, -0.06, -0.18],
      [0.31, 0.06, 0.05],
      [
        { field: limb(0, -0.045, 0, 0, 0.045, 0, 0.017), ink: ochre(1.2) },
        { field: limb(0, 0, 0, 0.2, 0, 0, 0.017), ink: iron(1.4) },
        {
          field: join(
            0,
            ...steps
              .slice(1)
              .map((p, i) => limb(...steps[i]!, ...p, 0.018 - i * 0.002, 0.016 - i * 0.002)),
          ),
          ink: iron(2.1),
        },
      ],
    )
  })
// 鉤と腰をつなぐ縄。中央を重さで垂らす。
export function rope(hand: Vec, hips: Frame): Vec[] {
  const end = at(hips, [0.02, -0.17, -0.02])
  const far = Math.hypot(end[0] - hand[0], end[1] - hand[1], end[2] - hand[2])
  const sag = Math.max(0.03, 0.42 - far * 0.45)
  return [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [
    hand[0] + (end[0] - hand[0]) * t,
    hand[1] + (end[1] - hand[1]) * t,
    hand[2] + (end[2] - hand[2]) * t - sag * 4 * t * (1 - t),
  ])
}
