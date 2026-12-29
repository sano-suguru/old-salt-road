import { clamp } from '../../../core/math.ts'
import { approach, type Puppet } from '../../core/puppet.ts'
import { add, blend, norm, type Vec } from '../../core/rig.ts'
import { base, shiver, tread, twitch, type Drive } from '../../dead/gait.ts'
import { type Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'
import { held, strike } from './move.ts'

// 引きずる楔を振る動作。aim は握った手から重い頭への向き。
export const swings = ['slash', 'heavy', 'thrust', 'bash']
// 左手は先の側を握る。
const both = (right: Vec, aim: Vec): Posed['hands'] => {
  const a = norm(aim)
  return [
    add(right, [a[0] * -0.17, a[1] * -0.17, a[2] * -0.17]),
    add(right, [a[0] * 0.1, a[1] * 0.1, a[2] * 0.1]),
  ]
}
const side: Vec = [0, 1, 0],
  flat: Vec = [0, 0, 1]
// 立ち止まると、左手を傷の脇に当てる。
const wound: Vec = [0.3, -0.24, 0.9]
export function stalk(d: Drive, s: Subject, m: Puppet): Posed {
  const p: Posed = base(d.hip)
  const { phase, go, t, seed, hunt } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const drain = clamp(s.form?.['drain'] ?? 0),
    fury = (s.form?.['phase'] ?? 1) > 1
  m.ward = approach(m.ward, s.guard ? 1 : 0, 7, m.dt)
  const g = m.ward
  // 左足で踏み込み、楔の重さに引かれた右側を後から引き上げる。
  tread(p, d, { duty: 0.66, lift: 0.07, wide: 0.15, drags: [0.1 + 0.4 * drain, 0.7 + 0.3 * drain] })
  const haul = clamp(-u) ** 2 * go,
    sink = clamp(u) * go
  const breath = Math.sin(t * (fury ? 2.6 : 1.3) + seed)
  p.hips = [
    -0.04 - 0.05 * haul,
    0.05 + 0.08 * u * go,
    d.hip - 0.04 - 0.06 * sink - 0.03 * haul - 0.06 * drain,
  ]
  p.hipTurn = [0.1, 0.1 + 0.07 * u * go, 0.12 + 0.2 * w * go - 0.2 * g]
  p.spine = [
    0.17 + 0.02 * breath + 0.22 * haul + 0.08 * hunt + (fury ? 0.1 : 0) + 0.25 * drain - 0.12 * g,
    0.17 + 0.16 * u * go - 0.1 * g,
    0.2 - 0.32 * haul - 0.12 * w * go - 0.3 * g,
  ]
  p.neck = [
    -0.32 - 0.06 * hunt + 0.4 * drain + 0.02 * breath,
    -0.2 + 0.3 * twitch(t, seed, 5, 5),
    d.turn - 0.22,
  ]
  p.lock = 0.35 * hunt
  // 右手は腰の後ろで楔を引き、左手は胸の傷を押さえる。追う間だけ前へ伸びる。
  p.aim = norm([-1, 0.2, -0.34])
  p.aim2 = flat
  const press: Vec = add(wound, [0.03 * breath, 0, 0.012 * breath])
  const out: Vec = [0.52 + 0.08 * w * go, -0.36, 0.98 + 0.05 * u * go]
  p.hands = [
    blend(blend(press, out, clamp(hunt * 0.75 + go * 0.25)), [0.5, -0.2, 1.24], g),
    blend([-0.18 - 0.13 * haul, 0.42, 0.62 + 0.03 * u * go], [0.36, 0.26, 1.0], g),
  ]
  // 受けるときは、楔の太い側を体の前へ立てる。
  p.aim = norm(blend(p.aim, [0.35, -0.72, 0.34], g))
  p.grip = [false, true]
  p.elbows = [
    [-0.5, -1, -0.35],
    [-0.9, 0.7, 0.1],
  ]
  return p
}
const step: Posed['feet'] = [
  [0.44, -0.18, 0.065],
  [-0.34, 0.2, 0.065],
]
const brace: Posed['feet'] = [
  [0.2, -0.2, 0.065],
  [-0.24, 0.22, 0.065],
]
export const acts: Record<string, (calm: Posed, d: Drive, act: Act) => Posed> = {
  // 背を向けるほど捻って頭を後ろへ引きずり、横へ薙ぐ。
  slash: (calm, d, act) => {
    const [a, b, c, e]: readonly Vec[] = [
      [-0.92, 0.5, -0.24],
      [0.35, 1, -0.02],
      [0.95, -0.42, -0.06],
      [-0.35, -1, -0.2],
    ]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.13, 0.05, d.hip - 0.17],
          hipTurn: [0.08, 0.1, 0.55],
          spine: [0.27, 0.18, 0.72],
          neck: [-0.35, -0.1, -1.1],
          feet: brace,
          hands: both([-0.12, 0.4, 0.86], a!),
          aim: a!,
          aim2: flat,
          grip: [true, true],
        },
        through: {
          hips: [0.02, 0, d.hip - 0.16],
          hipTurn: [0.08, 0, 0.15],
          spine: [0.2, 0.05, 0.2],
          feet: step,
          hands: both([0.42, 0.34, 1.02], b!),
          aim: b!,
          aim2: flat,
          grip: [true, true],
        },
        hit: {
          hips: [0.12, -0.04, d.hip - 0.2],
          hipTurn: [0.14, -0.1, -0.3],
          spine: [0.3, -0.16, -0.45],
          neck: [-0.35, 0.1, 0.5],
          feet: step,
          hands: both([0.52, -0.08, 0.92], c!),
          aim: c!,
          aim2: flat,
          grip: [true, true],
        },
        follow: {
          hips: [0.12, -0.08, d.hip - 0.24],
          spine: [0.42, -0.25, -0.85],
          hands: both([0.2, -0.42, 0.78], e!),
          aim: e!,
          aim2: flat,
        },
        stuck: 0.5,
      },
      d.t,
    )
  },
  // 頭上へ吊り上げ、杭を打つように地面へ落とす。
  heavy: (calm, d, act) => {
    const s = 0.016 * shiver(d.t, 4)
    const [a, b, c]: readonly Vec[] = [
      [-0.86, 0.12, 0.34],
      [0.4, 0, 1],
      [1, 0, -0.5],
    ]
    const level: Vec = [1, 0, -0.12]
    return strike(
      calm,
      act,
      {
        lead: act.hit,
        coil: {
          hips: [-0.16, 0, d.hip - 0.06],
          hipTurn: [-0.12, 0, 0.1],
          spine: [-0.22, 0.06, 0.2],
          neck: [-0.05, 0, -0.2],
          feet: brace,
          hands: both([0.04 + s, 0.12, 1.72], a!),
          aim: a!,
          aim2: side,
          grip: [true, true],
        },
        through: {
          hips: [0.08, 0, d.hip - 0.08],
          spine: [0.1, 0, 0],
          feet: step,
          hands: both([0.4, 0.06, 1.55], b!),
          aim: b!,
          aim2: side,
          grip: [true, true],
        },
        hit: {
          hips: [0.12, 0, d.hip - 0.26],
          hipTurn: [0.26, 0, 0],
          spine: [0.5, 0.05, 0],
          neck: [-0.38, 0, 0],
          feet: step,
          hands: both([0.16, 0.04, 0.78], level),
          aim: level,
          aim2: side,
          grip: [true, true],
        },
        follow: {
          hips: [0.16, 0, d.hip - 0.34],
          hipTurn: [0.35, 0, 0],
          spine: [0.62, 0.05, 0],
          neck: [-0.55, 0, 0],
          feet: [
            [0.5, -0.18, 0.065],
            [-0.42, 0.2, 0.065],
          ],
          toes: [
            [0, 0, 0],
            [0.7, 0, 0.2],
          ],
          hands: both([0.34, 0.04, 0.78], c!),
          aim: c!,
          aim2: side,
          grip: [true, true],
        },
        stuck: 0.62,
      },
      d.t,
    )
  },
  // 頭を前へ向けて腰に抱え、体ごと突き込む。
  thrust: (calm, d, act) => {
    const [a, c]: readonly Vec[] = [
      [1, -0.18, 0.06],
      [1, -0.06, -0.1],
    ]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.24, 0, d.hip - 0.22],
          hipTurn: [0.05, 0, 0.6],
          spine: [0.12, 0.1, 0.45],
          neck: [-0.2, 0, -0.95],
          feet: brace,
          hands: [
            [-0.02, 0.16, 1.02],
            [-0.32, 0.4, 0.98],
          ],
          aim: a!,
          aim2: flat,
          grip: [true, true],
        },
        hit: {
          hips: [0.26, 0, d.hip - 0.24],
          hipTurn: [0.25, 0, -0.2],
          spine: [0.42, 0, -0.3],
          neck: [-0.5, 0, 0.4],
          feet: step,
          hands: [
            [0.72, -0.02, 0.98],
            [0.44, 0.1, 1.02],
          ],
          aim: c!,
          aim2: flat,
          grip: [true, true],
        },
        stuck: 0.5,
      },
      d.t,
    )
  },
  // 楔は手放さず、残った左の肩当てから当たる。
  bash: (calm, d, act) => {
    const a: Vec = [-0.95, 0.25, -0.3]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.2, 0, d.hip - 0.22],
          hipTurn: [0.15, 0, 0.6],
          spine: [0.35, 0.1, 0.4],
          neck: [-0.3, 0, -0.9],
          feet: brace,
          hands: [
            [0.2, -0.24, 1.2],
            [-0.3, 0.36, 0.66],
          ],
          aim: a,
          aim2: flat,
          grip: [true, true],
        },
        hit: {
          hips: [0.3, 0, d.hip - 0.12],
          hipTurn: [0.25, -0.05, 0.75],
          spine: [0.3, -0.2, 0.45],
          neck: [-0.3, 0, -1.1],
          feet: step,
          hands: [
            [0.46, -0.4, 1.12],
            [-0.12, 0.42, 0.66],
          ],
          aim: a,
          aim2: flat,
          grip: [true, true],
        },
      },
      d.t,
    )
  },
  // 楔を握ったまま、左腕を伸ばして相手を指す。指先は震えている。
  point: (calm, d, act) =>
    held(calm, act, {
      ...calm,
      hips: [0, 0.03, d.hip - 0.07],
      hipTurn: [0.02, 0.05, 0.25],
      spine: [0.12 + 0.015 * Math.sin(d.t * 1.1), 0.08, 0.3],
      neck: [-0.2, -0.05, d.turn - 0.5],
      feet: brace,
      hands: [
        [0.72, -0.12, 1.36 + 0.01 * shiver(d.t, 2)],
        [-0.16, 0.44, 0.66],
      ],
      elbows: [
        [0, -1, -0.6],
        [-0.8, 1, -0.2],
      ],
    }),
  // 血が抜け、胸の楔を抱えて膝を突く。引いてきた楔は後ろに寝たまま。
  kneel: (calm, d, act) => {
    const heave = Math.sin(d.t * 2.2)
    return held(calm, act, {
      ...calm,
      hips: [-0.12, 0.02, 0.5 + 0.008 * heave],
      hipTurn: [0.2, 0.1, 0],
      spine: [0.52 + 0.04 * heave, 0.16, 0.05],
      neck: [0.4, 0.15, 0.1],
      lock: 0,
      feet: [
        [0.3, -0.2, 0.065],
        [-0.46, 0.17, 0.08],
      ],
      toes: [
        [0, 0, -0.1],
        [1.2, 0, 0],
      ],
      hands: [
        [0.48, 0.05, 0.52 + 0.008 * heave],
        [-0.12, 0.46, 0.2],
      ],
      grip: [false, true],
    })
  },
}
