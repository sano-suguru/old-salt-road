import { clamp } from '../../../core/math.ts'
import { add, blend, norm, type Vec } from '../../core/rig.ts'
import { base, shiver, tread, twitch, type Drive } from '../../dead/gait.ts'
import { type Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'
import { phases, strike } from './move.ts'
// 右手で竿を持ち、左手はその下を支える。
const both = (right: Vec, aim: Vec, gap = -0.34): Posed['hands'] => {
  const a = norm(aim)
  return [add(right, [a[0] * gap, a[1] * gap, a[2] * gap]), right]
}
export function march(d: Drive, s: Subject): Posed {
  const p: Posed = base(d.hip)
  const { phase, go, t, seed, hunt } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const rage = (s.form?.['phase'] ?? 1) > 1 || s.form?.['flag'] === 0
  tread(p, d, { duty: 0.64, lift: 0.08, wide: 0.13 })
  const land = Math.abs(w) ** 3 * go
  const breath = Math.sin(t * 1.1 + seed)
  p.hips = [-0.01, 0.03 * u * go, d.hip - 0.05 - 0.035 * land - (rage ? 0.05 : 0)]
  p.hipTurn = [0.04, -0.04 * u * go, 0.1 * w * go]
  p.spine = [0.06 + 0.02 * breath + 0.05 * land + (rage ? 0.22 : 0), 0.05 * u * go, -0.1 * w * go]
  p.neck = [-0.06 - (rage ? 0.2 : 0), 0.1 + 0.3 * twitch(t, seed, 5, 3), d.turn]
  // 竿は歩く間だけ地面を離れ、二歩に一度、地を突く。
  const prod = go * (0.1 + 0.05 * u)
  const upright: Vec = [0.07 + 0.05 * w * go, 0.05 + 0.02 * breath, 1]
  const low: Vec = [1, -0.12, 0.42]
  const k = rage ? hunt : hunt * 0.35
  p.aim = norm(blend(upright, low, k))
  const right = blend([0.24 + 0.03 * w * go, 0.42, 1.0 + prod], [0.12, 0.36, 1.08], k)
  p.hands = [
    blend([0.1 - 0.12 * w * go, -0.34, 0.76], both(right, p.aim, 0.36)[0], Math.min(1, k * 2)),
    right,
  ]
  p.elbows = [
    [-0.7, -1, -0.2],
    [-0.8, 1, -0.3],
  ]
  p.lock = 0.5 * hunt
  return p
}
const wideFeet: Posed['feet'] = [
  [0.2, -0.17, 0.065],
  [-0.22, 0.19, 0.065],
]
export const acts: Record<string, (calm: Posed, d: Drive, act: Act) => Posed> = {
  // 旗を地に這わせてから頭上へ跳ね上げ、左右へ大きく振る。
  wave: (calm, d, act) => {
    const [, h, r] = phases(act)
    const swing = Math.sin(clamp(h + r * 0.3) * Math.PI * 2.5) * (1 - r)
    const up: Vec = [0.1, 0.75 * swing, 1]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.1, 0, d.hip - 0.24],
          hipTurn: [0.2, 0, 0.4],
          spine: [0.42, 0.12, 0.5],
          neck: [-0.1, 0, -0.4],
          feet: wideFeet,
          hands: both([0.22, 0.42, 0.72], [-0.35, 1, 0.12]),
          aim: [-0.35, 1, 0.12],
        },
        hit: {
          hips: [0.04, 0.05 * swing, d.hip - 0.03],
          spine: [-0.22, 0.16 * swing, 0.3 * swing],
          neck: [-0.35, 0, 0],
          feet: wideFeet,
          hands: both([0.22, 0.12 + 0.22 * swing, 1.72], up, -0.3),
          aim: up,
        },
        stuck: 0.2,
      },
      d.t,
    )
  },
  // 竿を右後ろまで引き、腰の高さで左へ薙ぐ。
  slash: (calm, d, act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.12, 0.04, d.hip - 0.12],
          hipTurn: [0, 0, 0.55],
          spine: [0.02, 0.1, 0.85],
          neck: [-0.05, 0, -0.95],
          feet: wideFeet,
          hands: both([-0.1, 0.5, 1.22], [-0.6, 1, 0.35], -0.36),
          aim: [-0.6, 1, 0.35],
        },
        through: {
          hips: [0.04, 0, d.hip - 0.15],
          spine: [0.16, 0, 0.1],
          feet: wideFeet,
          hands: both([0.52, 0.3, 1.12], [1, 0.5, 0.02], -0.36),
          aim: [1, 0.5, 0.02],
        },
        hit: {
          hips: [0.1, 0, d.hip - 0.18],
          hipTurn: [0.1, 0, -0.4],
          spine: [0.24, -0.1, -0.7],
          neck: [-0.2, 0, 0.6],
          feet: wideFeet,
          hands: both([0.5, -0.16, 1.02], [0.75, -1, -0.06], -0.3),
          aim: [0.75, -1, -0.06],
        },
        follow: {
          spine: [0.3, -0.12, -1.05],
          hands: both([0.28, -0.32, 0.98], [-0.1, -1, 0.05], -0.26),
          aim: [-0.1, -1, 0.05],
        },
      },
      d.t,
    ),
  thrust: (calm, d, act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.2, 0, d.hip - 0.18],
          hipTurn: [0, 0, 0.5],
          spine: [0.06, 0, 0.4],
          neck: [-0.1, 0, -0.8],
          feet: wideFeet,
          hands: both([-0.3, 0.32, 1.12], [1, -0.08, -0.03], 0.42),
          aim: [1, -0.08, -0.03],
        },
        hit: {
          hips: [0.24, 0, d.hip - 0.2],
          hipTurn: [0.2, 0, -0.3],
          spine: [0.32, 0, -0.35],
          neck: [-0.4, 0, 0.4],
          feet: [
            [0.48, -0.16, 0.065],
            [-0.36, 0.19, 0.065],
          ],
          hands: both([0.42, 0.18, 1.04], [1, -0.02, -0.12], 0.4),
          aim: [1, -0.02, -0.12],
        },
      },
      d.t,
    ),
  // 片足と石突きを同時に落とし、地面を揺らす。
  stamp: (calm, d, act) => {
    const [, h] = phases(act)
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.06, -0.08, d.hip - 0.02],
          spine: [-0.24, -0.1, 0.1],
          neck: [-0.1, 0, 0],
          feet: [
            [-0.05, -0.15, 0.065],
            [0.34, 0.16, 0.46],
          ],
          toes: [
            [0, 0, -0.1],
            [-0.3, 0, 0.1],
          ],
          hands: [
            [0.2, -0.4, 1.0],
            [0.36, 0.34, 1.52],
          ],
          aim: [0.1, 0.05, 1],
        },
        hit: {
          hips: [0.06, 0.02, d.hip - 0.24 + 0.03 * h],
          spine: [0.4, 0.05, 0],
          neck: [-0.1, 0, 0],
          feet: [
            [-0.12, -0.16, 0.065],
            [0.36, 0.17, 0.065],
          ],
          hands: [
            [0.3, -0.36, 0.72],
            [0.44, 0.34, 0.98],
          ],
          aim: [-0.05, 0.02, 1],
        },
      },
      d.t,
    )
  },
  // 両手で旗を高く持ち上げ、全身の重みで地へ突き立てる。
  plant: (calm, d, act) => {
    const s = 0.012 * shiver(d.t, 3)
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.04, 0, d.hip],
          spine: [-0.32, 0, 0],
          neck: [-0.4, 0, 0],
          feet: wideFeet,
          hands: both([0.3 + s, 0.06, 1.78], [-0.05, 0.02, 1], -0.36),
          aim: [-0.05, 0.02, 1],
        },
        hit: {
          hips: [-0.02, 0, d.hip * 0.62],
          hipTurn: [0.35, 0, 0],
          spine: [0.5, 0, 0],
          neck: [0.05, 0, 0],
          feet: [
            [0.3, -0.18, 0.065],
            [-0.42, 0.17, 0.065],
          ],
          toes: [
            [0, 0, -0.1],
            [0.9, 0, 0],
          ],
          hands: both([0.56 + s, 0.05, 0.84], [0.04, 0.03, 1], 0.3),
          aim: [0.04, 0.03, 1],
        },
        stuck: 0.7,
      },
      d.t,
    )
  },
}
