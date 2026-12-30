import { clamp, mix } from '../../../core/math.ts'
import { approach, type Puppet } from '../../core/puppet.ts'
import { blend, norm, type Vec } from '../../core/rig.ts'
import { base, shiver, tread, twitch, type Drive } from '../../dead/gait.ts'
import { type Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'
import { strike, type Strike } from './move.ts'
// 盾の表が向く方向と、盾を持つ手。ward は構えの深さ、wall は隣と肩を寄せる度合い。
export function march(d: Drive, s: Subject, m: Puppet): Posed {
  const p: Posed = base(d.hip)
  const { phase, go, t, seed } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  m.ward = approach(m.ward, s.guard || s.form?.['wall'] ? 1 : 0, 7, m.dt)
  const g = m.ward,
    wall = clamp(s.form?.['wall'] ?? 0)
  // 重い鎧で、踵を落とすたびに体が沈んで止まる。
  tread(p, d, { duty: 0.66, lift: 0.075, wide: mix(0.12, 0.13, g) })
  const land = Math.abs(w) ** 3 * go
  const breath = Math.sin(t * 1.3 + seed)
  // 気づく前は、首が折れたように垂れ、立てた槍に寄り掛かる。生きた番兵に見せない。
  const slump = 1 - Math.max(g, d.hunt),
    lean = seed % 2 ? 1 : -1
  p.hips = [-0.02, 0.035 * u * go, d.hip - 0.06 - 0.04 * land - 0.07 * g]
  p.hipTurn = [0.06, -0.05 * u * go, 0.1 * w * go - 0.3 * g * (1 - wall * 0.6)]
  p.spine = [
    0.16 + 0.42 * slump + 0.02 * breath + 0.05 * land + 0.12 * g,
    0.06 * u * go + 0.2 * slump * lean,
    -0.1 * w * go - 0.18 * g * (1 - wall),
  ]
  p.neck = [
    0.5 * slump - 0.18 + 0.06 * land,
    0.75 * slump * lean + 0.4 * twitch(t, seed, 8, 3.1),
    d.turn + 0.4 * g * (1 - wall * 0.7),
  ]
  // 前に出した盾は胴を隠し、下ろした盾は脇で揺れる。
  const low: Vec = [0.17 + 0.02 * u * go, -0.4, 0.77 + 0.012 * breath]
  const high: Vec = [mix(0.4, 0.36, wall), mix(-0.13, -0.06, wall), 0.98 + 0.01 * breath]
  const tilt = Math.max(g, d.hunt * 0.35)
  p.hands = [
    blend(low, high, tilt),
    blend([0.2, 0.34, 0.94], [0.02, 0.33, mix(1.16, 1.3, wall)], g),
  ]
  p.elbows = [
    [-0.4, -1, -0.2],
    [-1, 0.6, -0.1],
  ]
  // 立てた槍は歩みで揺れ、構えると盾の縁から前へ出る。
  p.aim = norm(
    blend(
      blend([0.18 + 0.04 * w * go, 0.06, 1], [0.8, 0, 0.55], d.hunt),
      [1, mix(-0.1, 0, wall), mix(-0.12, -0.2, wall)],
      g,
    ),
  )
  p.aim2 = norm(blend([0.45, -1, 0.05], [1, mix(-0.12, 0, wall), 0.05], tilt))
  p.lock = 0.7 * Math.max(g, d.hunt)
  return p
}
const planted: Posed['feet'] = [
  [0.26, -0.13, 0.065],
  [-0.3, 0.17, 0.065],
]
export const acts: Record<string, (calm: Posed, d: Drive, act: Act) => Posed> = {
  // 槍を肩の高さで引き絞り、腰から踏み込んで突く。
  thrust: (calm, d, act) => {
    const k: Strike = {
      coil: {
        hips: [-0.16, 0, d.hip - 0.14],
        hipTurn: [0.02, 0, 0.55],
        spine: [0.04, 0.05, 0.45],
        neck: [-0.1, 0, -0.75],
        feet: planted,
        hands: [
          [0.4, -0.2, 1.08],
          [-0.42, 0.4, 1.24],
        ],
        aim: [1, -0.06, -0.06],
        aim2: [1, -0.25, 0],
      },
      hit: {
        hips: [0.2, 0, d.hip - 0.18],
        hipTurn: [0.22, 0, -0.35],
        spine: [0.3, 0, -0.5],
        neck: [-0.4, 0, 0.6],
        feet: [
          [0.46, -0.13, 0.065],
          [-0.34, 0.17, 0.065],
        ],
        toes: [
          [0, 0, 0],
          [0.6, 0, 0.3],
        ],
        hands: [
          [0.12, -0.42, 0.98],
          [0.78, 0.06, 1.1],
        ],
        aim: [1, -0.02, -0.12],
        aim2: [0.5, -1, 0],
      },
      follow: { hips: [0.24, 0, d.hip - 0.22] },
    }
    return strike(calm, act, k, d.t)
  },
  // 盾の陰へ肩を入れて沈み、体ごと押し当てる。
  bash: (calm, d, act) =>
    strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.18, 0, d.hip - 0.2],
          hipTurn: [0.15, 0, -0.5],
          spine: [0.2, 0, -0.45],
          neck: [-0.2, 0, 0.8],
          feet: planted,
          hands: [
            [0.14, -0.18, 0.98],
            [-0.2, 0.42, 0.9],
          ],
          aim: [0.5, 0.4, 0.8],
          aim2: [1, -0.1, 0.12],
        },
        hit: {
          hips: [0.26, 0, d.hip - 0.08],
          hipTurn: [0.18, 0, 0.35],
          spine: [0.14, 0, 0.4],
          neck: [-0.2, 0, -0.5],
          feet: [
            [0.44, -0.13, 0.065],
            [-0.26, 0.17, 0.065],
          ],
          hands: [
            [0.74, -0.04, 1.2],
            [-0.25, 0.4, 0.86],
          ],
          aim: [0.4, 0.5, 0.8],
          aim2: [1, 0.05, 0.4],
        },
        follow: { hips: [0.3, 0, d.hip - 0.13] },
      },
      d.t,
    ),
  // 槍を立て、盾の横から手甲で掴む。
  grab: (calm, d, act) => {
    const s = 0.02 * shiver(d.t, 4)
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.1, 0, d.hip - 0.12],
          spine: [-0.18, 0, 0.35],
          neck: [-0.1, 0, -0.3],
          hands: [
            [0.05, -0.55, 1.3 + s],
            [-0.15, 0.45, 1.05],
          ],
          aim: [-0.2, 0.3, 1],
          aim2: [0.3, -1, 0.3],
        },
        hit: {
          hips: [0.18, 0, d.hip - 0.12],
          spine: [0.42, 0, -0.1],
          neck: [-0.4, 0, 0],
          hands: [
            [0.72, -0.05, 1.2],
            [0.55, 0.22, 1.12],
          ],
          aim: [0.1, 0.5, 1],
          aim2: [0.5, -1, 0.1],
        },
      },
      d.t,
    )
  },
}
