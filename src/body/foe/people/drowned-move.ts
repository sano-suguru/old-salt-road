import { clamp, mix } from '../../../core/math.ts'
import { add, blend } from '../../core/rig.ts'
import { base, shiver, tread, twitch, type Drive } from '../../dead/gait.ts'
import { type Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'
import { strike } from './move.ts'
// 陸では水を吸った体が重い。片足ずつ引き寄せ、そのたびに上体が落ちる。
export function wade(d: Drive, s: Subject): Posed {
  const p: Posed = base(d.hip)
  const deep = Math.max(0, s.form?.['deep'] ?? 0)
  const { phase, go, t, seed } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const land = 1 - clamp(deep / 0.7)
  tread(p, d, { duty: 0.7, lift: 0.045, drags: [0.75 * land, 0.95 * land], wide: 0.11 })
  const sink = clamp(-w) * go
  const drip = Math.sin(t * 0.9 + seed)
  p.hips = [-0.05, 0.05 * u * go, d.hip - 0.07 - 0.08 * sink * land]
  p.hipTurn = [0.1, -0.1 * u * go, 0.14 * w * go]
  p.spine = [0.26 + 0.2 * sink + 0.03 * drip, 0.12 * u * go + 0.05, -0.1 * w * go]
  p.neck = [
    -0.22 + 0.1 * drip - 0.3 * d.hunt,
    0.38 * (seed % 2 ? 1 : -1) + twitch(t, seed, 6) * 0.5,
    d.turn,
  ]
  p.hands = [
    [0.3 + 0.08 * w * go, -0.22, 0.52 + 0.02 * drip],
    [0.26 - 0.08 * w * go, 0.23, 0.5 - 0.02 * drip],
  ]
  // 水の中では腕と髪が浮き、体は波に合わせて揺れる。
  const afloat = clamp((deep - 0.35) / 0.5)
  if (afloat) {
    const high = Math.min(1.24, deep + 0.03)
    const wave = (k: number) => 0.03 * Math.sin(t * 1.3 + k * 2 + seed)
    p.hands = [
      blend(p.hands[0], [0.42 + wave(1), -0.42 + wave(2), high + wave(3)], afloat),
      blend(p.hands[1], [0.36 + wave(4), 0.44 + wave(5), high + wave(6)], afloat),
    ]
    p.hips = add(p.hips, [wave(7), wave(8), 0.03 * afloat])
    p.spine = blend(p.spine, [0.12, wave(9) * 2, wave(10) * 3], afloat)
    p.neck = blend(p.neck, [-0.25, p.neck[1], d.turn], afloat)
  }
  if (d.hunt > 0.01) {
    const s1 = 0.02 * shiver(t, 2)
    p.hands = [
      blend(p.hands[0], [0.62 + s1, -0.15, mix(1.12, 1.24, afloat)], d.hunt * 0.9),
      blend(p.hands[1], [0.5 - s1, 0.2, 0.9], d.hunt * 0.6),
    ]
    p.neck = blend(p.neck, [-0.42, p.neck[1] * 0.7, d.turn], d.hunt)
    p.lock = 0.8 * d.hunt
  }
  return p
}
export const acts = {
  // 足首へ両手を伸ばして掴み、腰を落として後ろへ引きずる。
  drag: (calm: Posed, d: Drive, act: Act) => {
    const tug = Math.sin(d.t * 5.5)
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.16, 0, d.hip * 0.62],
          hipTurn: [0.35, 0, 0],
          spine: [0.35, 0, 0.1],
          neck: [-0.8, 0.2, 0],
          lock: 0,
          hands: [
            [0.3, -0.4, 0.75],
            [0.28, 0.42, 0.85],
          ],
        },
        hit: {
          hips: [0.12, 0, d.hip * 0.5],
          hipTurn: [0.8, 0, 0],
          spine: [0.55, 0, 0],
          neck: [-0.9, 0.1, 0],
          lock: 0,
          hands: [
            [0.98, -0.12, 0.14],
            [0.94, 0.14, 0.18],
          ],
          grip: [true, true],
        },
        follow: {
          hips: [-0.26 - 0.03 * tug, 0, d.hip * 0.5],
          hipTurn: [0.3, 0, 0.08 * tug],
          spine: [0.5 - 0.1 * tug, 0, 0],
          neck: [-0.6, 0.2, 0],
          hands: [
            [0.48 - 0.05 * tug, -0.12, 0.3],
            [0.46 - 0.05 * tug, 0.13, 0.34],
          ],
        },
        stuck: 0.75,
      },
      d.t,
    )
  },
}
