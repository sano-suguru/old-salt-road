import { clamp } from '../../../core/math.ts'
import { approach, type Puppet } from '../../core/puppet.ts'
import { add, blend, norm, type Vec } from '../../core/rig.ts'
import { base, shiver, tread, twitch, type Drive } from '../../dead/gait.ts'
import { type Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'
import { held, strike } from './move.ts'
// 右手を鍔の下、左手を柄頭に置く。
const both = (right: Vec, aim: Vec): Posed['hands'] => {
  const a = norm(aim)
  return [add(right, [a[0] * -0.2, a[1] * -0.2, a[2] * -0.2]), right]
}
const side: Vec = [0, 1, 0],
  flat: Vec = [0, 0, 1]
export function stalk(d: Drive, s: Subject, m: Puppet): Posed {
  const p: Posed = base(d.hip)
  const { phase, go, t, seed, hunt } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const drain = clamp(s.form?.['drain'] ?? 0),
    fury = (s.form?.['phase'] ?? 1) > 1
  m.ward = approach(m.ward, s.guard ? 1 : 0, 9, m.dt)
  const g = m.ward
  // 急がない。踵から落ちる一定の歩みで、上体だけが揺れずに近づく。
  tread(p, d, { duty: 0.62, lift: 0.075, wide: 0.11, drags: [0.5 * drain, 0.8 * drain] })
  const land = Math.abs(w) ** 3 * go
  const breath = Math.sin(t * (fury ? 2.4 : 1.1) + seed)
  p.hips = [-0.01, 0.025 * u * go, d.hip - 0.045 - 0.025 * land - 0.06 * g - 0.08 * drain]
  p.hipTurn = [0.03, -0.03 * u * go, 0.08 * w * go - 0.25 * g]
  p.spine = [
    0.05 + 0.018 * breath + 0.03 * land + (fury ? 0.14 : 0) + 0.35 * drain,
    0.03 * u * go - 0.12 * drain,
    -0.06 * w * go,
  ]
  p.neck = [
    -0.04 - (fury ? 0.12 : 0) + 0.2 * drain,
    0.05 + 0.25 * twitch(t, seed, 5, 4),
    d.turn + 0.2 * g,
  ]
  // 剣は右手に下げ、切っ先が後ろの地面を掻く。
  const trailing: Vec = [-0.72, 0.34, -0.52 + 0.02 * u * go]
  const raised: Vec = [-0.42, 0.18, 1]
  const across: Vec = [0.12, -1, 0.34]
  p.aim = norm(blend(blend(trailing, raised, hunt), across, g))
  p.aim2 = norm(blend(side, [1, 0, 0.1], g))
  const low: Posed['hands'] = [
    [0.12 - 0.12 * w * go, -0.33, 0.78],
    [0.04 + 0.05 * w * go, 0.4, 0.8 - 0.04 * drain],
  ]
  const high = both([0.2, 0.26, 1.24 + 0.012 * breath], raised)
  // 受けるときは左手を刃に添え、剣を体の前へ横たえる。
  const wall: Posed['hands'] = [
    [0.42, -0.3, 1.4],
    [0.38, 0.3, 1.18],
  ]
  p.hands = [
    blend(blend(low[0], high[0], hunt), wall[0], g),
    blend(blend(low[1], high[1], hunt), wall[1], g),
  ]
  p.grip = [hunt > 0.5 && g < 0.5, true]
  p.elbows = [
    [-0.6, -1, -0.2],
    [-0.8, 1, -0.2],
  ]
  p.lock = 0.6 * Math.max(hunt, g)
  return p
}
const step: Posed['feet'] = [
  [0.42, -0.15, 0.065],
  [-0.34, 0.17, 0.065],
]
const brace: Posed['feet'] = [
  [0.18, -0.16, 0.065],
  [-0.24, 0.18, 0.065],
]
export const acts: Record<string, (calm: Posed, d: Drive, act: Act) => Posed> = {
  // 右後ろへ引いた剣を、腰を回して左下へ斬り抜ける。
  slash: (calm, d, act) => {
    const [a, b, c, e]: readonly Vec[] = [
      [-0.75, 0.75, 0.55],
      [0.7, 1, 0.12],
      [0.85, -0.8, -0.22],
      [-0.35, -1, -0.12],
    ]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.12, 0.03, d.hip - 0.1],
          hipTurn: [0, 0, 0.5],
          spine: [0, 0.08, 0.7],
          neck: [-0.05, 0, -0.95],
          feet: brace,
          hands: both([-0.06, 0.4, 1.36], a!),
          aim: a!,
          aim2: flat,
          grip: [true, true],
        },
        through: {
          hips: [0.05, 0, d.hip - 0.13],
          hipTurn: [0.05, 0, 0.1],
          spine: [0.14, 0, 0.1],
          feet: step,
          hands: both([0.55, 0.26, 1.2], b!),
          aim: b!,
          aim2: flat,
          grip: [true, true],
        },
        hit: {
          hips: [0.14, 0, d.hip - 0.17],
          hipTurn: [0.1, 0, -0.35],
          spine: [0.24, -0.08, -0.5],
          neck: [-0.2, 0, 0.5],
          feet: step,
          hands: both([0.54, -0.1, 1.0], c!),
          aim: c!,
          aim2: flat,
          grip: [true, true],
        },
        follow: {
          spine: [0.28, -0.1, -0.85],
          hands: both([0.25, -0.36, 0.96], e!),
          aim: e!,
          aim2: flat,
        },
      },
      d.t,
    )
  },
  // 頭上に担ぎ、体重ごと地面まで振り下ろす。
  heavy: (calm, d, act) => {
    const s = 0.012 * shiver(d.t, 4)
    const [a, b, c]: readonly Vec[] = [
      [-1, 0.05, -0.12],
      [0.35, 0, 1],
      [1, 0, -0.42],
    ]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.14, 0, d.hip - 0.04],
          hipTurn: [-0.06, 0, 0],
          spine: [-0.34, 0, 0.12],
          neck: [0.05, 0, 0],
          feet: brace,
          hands: both([0.06 + s, 0.08, 1.86], a!),
          aim: a!,
          aim2: side,
          grip: [true, true],
        },
        through: {
          hips: [0.08, 0, d.hip - 0.1],
          spine: [0.1, 0, 0],
          feet: step,
          hands: both([0.4, 0.06, 1.66], b!),
          aim: b!,
          aim2: side,
          grip: [true, true],
        },
        hit: {
          hips: [0.2, 0, d.hip - 0.3],
          hipTurn: [0.3, 0, 0],
          spine: [0.5, 0, 0],
          neck: [-0.4, 0, 0],
          feet: [
            [0.5, -0.15, 0.065],
            [-0.4, 0.17, 0.065],
          ],
          toes: [
            [0, 0, 0],
            [0.7, 0, 0.2],
          ],
          hands: both([0.68, 0.03, 0.6], c!),
          aim: c!,
          aim2: side,
          grip: [true, true],
        },
        stuck: 0.6,
      },
      d.t,
    )
  },
  thrust: (calm, d, act) => {
    const [a, c]: readonly Vec[] = [
      [1, -0.14, 0.02],
      [1, -0.04, -0.06],
    ]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.18, 0, d.hip - 0.16],
          hipTurn: [0, 0, 0.55],
          spine: [0.04, 0, 0.4],
          neck: [-0.05, 0, -0.85],
          feet: brace,
          hands: both([-0.12, 0.34, 1.42], a!),
          aim: a!,
          aim2: flat,
          grip: [true, true],
        },
        hit: {
          hips: [0.26, 0, d.hip - 0.2],
          hipTurn: [0.2, 0, -0.25],
          spine: [0.34, 0, -0.35],
          neck: [-0.4, 0, 0.45],
          feet: step,
          hands: both([0.82, 0.04, 1.22], c!),
          aim: c!,
          aim2: flat,
          grip: [true, true],
        },
      },
      d.t,
    )
  },
  // 左肩から当たり、柄頭で押し退ける。
  bash: (calm, d, act) => {
    const [a, c]: readonly Vec[] = [
      [-0.5, 0.5, 0.9],
      [-0.6, 0.25, 0.85],
    ]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.18, 0, d.hip - 0.18],
          hipTurn: [0.12, 0, 0.6],
          spine: [0.22, 0, 0.45],
          neck: [-0.2, 0, -0.95],
          feet: brace,
          hands: both([0.0, 0.34, 1.16], a!),
          aim: a!,
          aim2: side,
          grip: [true, true],
        },
        hit: {
          hips: [0.28, 0, d.hip - 0.08],
          hipTurn: [0.22, 0, 0.35],
          spine: [0.24, -0.1, 0.2],
          neck: [-0.3, 0, -0.5],
          feet: step,
          hands: both([0.62, 0.02, 1.42], c!),
          aim: c!,
          aim2: side,
          grip: [true, true],
        },
      },
      d.t,
    )
  },
  // 剣を下げたまま、左腕をまっすぐ伸ばして相手を指す。
  point: (calm, d, act) =>
    held(calm, act, {
      ...calm,
      hips: [0, 0, d.hip - 0.02],
      hipTurn: [0, 0, 0.2],
      spine: [-0.02 + 0.015 * Math.sin(d.t * 1.1), 0, 0.3],
      neck: [0.02, 0, d.turn - 0.45],
      feet: brace,
      hands: [
        [0.78, -0.1, 1.46 + 0.006 * shiver(d.t, 2)],
        [-0.1, 0.42, 0.84],
      ],
      elbows: [
        [0, -1, -0.6],
        [-0.8, 1, -0.2],
      ],
      aim: norm([-0.2, 0.75, -0.62]),
      aim2: side,
      grip: [false, true],
    }),
  // 血を抜かれ、剣を杖にして片膝を突く。
  kneel: (calm, d, act) => {
    const heave = Math.sin(d.t * 3.2)
    return held(calm, act, {
      ...calm,
      hips: [-0.1, 0, 0.52 + 0.01 * heave],
      hipTurn: [0.22, 0.05, 0],
      spine: [0.5 + 0.05 * heave, 0.05, -0.1],
      neck: [0.45, 0.12, 0.1],
      lock: 0,
      feet: [
        [0.3, -0.17, 0.065],
        [-0.46, 0.15, 0.08],
      ],
      toes: [
        [0, 0, -0.1],
        [1.2, 0, 0],
      ],
      hands: [
        [0.52, -0.02, 1.2 + 0.01 * heave],
        [0.54, 0.05, 1.1 + 0.01 * heave],
      ],
      aim: norm([0.1, 0.02, -1]),
      aim2: [1, 0, 0],
      grip: [true, true],
    })
  },
}
