import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import { blend } from '../core/rig.ts'
import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  swell,
  within,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { base, bolt, shamble, shiver, tread, twitch, type Drive } from '../dead/gait.ts'
import { husk, type Posed } from '../dead/risen.ts'
import { bone, dull, gore, rag, skin, tint, trim } from '../dead/rot.ts'
import { hung, strip } from '../dead/strips.ts'
import type { Drawn } from '../motion/human.ts'
import type { Act, Subject } from '../subject.ts'
import { bodied, framed, mitt, shaft, soleOf } from './people/body.ts'
import { jawed, skullPiece, type Face } from './people/head.ts'
import { held, phases, strike } from './people/move.ts'

// 食屍鬼。背骨が弓なりに浮き、耳まで裂けた顎が体の幅ほど開く。腕は膝より長い。
const unit = 1 / 48
const hide =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 6, seed)
    // 土に埋まっていた体。背と肩に黒い土が残る。
    if (v > 0.7) return tint(0x2f2a26, 1.05, 1)
    return skin(0.72 + v * 0.42, 3)
  }
const smeared =
  (ink: Ink, from: number): Ink =>
  (x, y, z, d) =>
    z < from + (mottle(x, y, z, 14, 4) - 0.5) * 0.12 ? dull(0x3a1c1c, 3) : ink(x, y, z, d)
const face: Face = {
  key: 'ghoul',
  unit,
  // 口の周りは乾いた血で黒い。
  ink: (x, y, z, d) => (x > 0.055 && z < 0.155 ? gore(1.2) : hide(4)(x, y, z, d)),
  wide: 1.42,
  long: 0.05,
  torn: 1,
  fang: 0.04,
  socket: 0.024,
  over: (skull) => [
    // 裂けた口の端と、張り出した眉の骨。
    ...[-1, 1].map((s) => ({
      field: limb(0.05, 0.062 * s, 0.13, -0.02, 0.07 * s, 0.165, 0.016),
      ink: gore(1.4),
    })),
    {
      field: join(
        0.01,
        limb(0.075, -0.06, 0.232, 0.1, 0, 0.226, 0.019),
        limb(0.075, 0.06, 0.232, 0.1, 0, 0.226, 0.019),
      ),
      ink: skin(0.8),
    },
    // 尖った耳は片方だけ残る。
    { field: limb(-0.02, -0.075, 0.2, -0.09, -0.115, 0.265, 0.02, 0.0125), ink: skin(0.75) },
    {
      field: within(swell(skull, 0.011), (x, y, z) =>
        Math.max(0.16 - z, x + 0.02 + Math.abs(y - 0.02) * 0.3),
      ),
      ink: (x, y, z) => (mottle(x, y, z, 24, 6) > 0.42 ? dull(0x2a2422, 2) : 0),
    },
  ],
}
const spine: readonly (readonly [number, number])[] = [
  [-0.075, -0.02],
  [-0.095, 0.05],
  [-0.125, 0.12],
  [-0.155, 0.19],
  [-0.172, 0.26],
  [-0.165, 0.33],
  [-0.12, 0.39],
]
const body = join(
  0.045,
  lathe(
    [
      [-0.08, 0.07, 0.1],
      [0.03, 0.052, 0.068, -0.02],
      [0.12, 0.08, 0.1, -0.045],
      [0.25, 0.125, 0.145, -0.06],
      [0.34, 0.095, 0.14, -0.04],
      [0.42, 0.045, 0.055, 0.02],
    ],
    2.2,
  ),
  limb(-0.05, -0.165, 0.33, -0.05, 0.165, 0.34, 0.044),
  ball(-0.09, 0, 0.3, 0.09, 0.12, 0.09),
)
const ribs: Ink = (x, y, z, d) => {
  if (z > 0.07 && z < 0.31 && Math.abs(y) > 0.02) {
    const v = (z + Math.abs(y) * 0.4 + (x < -0.05 ? 0.025 : 0)) / 0.05
    if (v - Math.floor(v) < 0.4) return dull(0x2c2428, 1)
  }
  return hide(2)(x, y, z, d)
}
const claws = (side: number, n: number): Layer => ({
  field: join(
    0,
    ...[-1.5, -0.5, 0.5, 1.5].map((v, i) =>
      limb(
        0.018,
        v * 0.034,
        -n - 0.2 + (i % 3) * 0.012,
        0.05,
        v * 0.04,
        -n - 0.27 + (i % 3) * 0.014,
        0.0149,
        0.0105,
      ),
    ),
    limb(0.05, -0.062 * side, -n - 0.1, 0.085, -0.075 * side, -n - 0.155, 0.0149, 0.0105),
  ),
  ink: tint(0x1d1718, 1.3, 5),
})
const build = () =>
  bodied('ghoul', () => {
    const own = hide(7)
    return {
      unit,
      bones: framed({
        thigh: 0.45,
        shin: 0.45,
        upper: 0.33,
        fore: 0.33,
        wide: 0.17,
        tall: [0.335, 0.34],
        neck: [0.05, 0, 0.36],
        head: 1.36,
      }),
      torso: () => [
        { field: body, ink: ribs },
        ...spine.map(([x, z], i) => ({
          field: limb(x + 0.02, 0, z, x - 0.022, 0, z + 0.012, 0.022, 0.0149),
          ink: bone(i % 2 ? 1.15 : 0.95),
        })),
      ],
      pelvis: () => {
        const hips = join(
          0.04,
          lathe([
            [-0.12, 0.066, 0.095],
            [-0.02, 0.085, 0.12],
            [0.1, 0.06, 0.08],
          ]),
          ball(0.03, 0.09, 0.03, 0.036, 0.03, 0.05),
          ball(0.03, -0.09, 0.03, 0.036, 0.03, 0.05),
        )
        return [
          { field: hips, ink: own },
          {
            field: within(swell(hips, 0.013), (_x, y, z) => Math.abs(z - 0.02 + y * 0.3) - 0.05),
            ink: rag(trim, 6, 0.05),
          },
        ]
      },
      head: () => skullPiece(face),
      arm: () => [
        { field: join(0.02, shaft(0.33, 0.037, 0.028, 0.04), ball(0, 0, 0, 0.05)), ink: own },
      ],
      hand: (side, grip) => {
        const n = 0.33
        const { palm, fingers } = mitt(n, side, grip, 0.145, 1.15)
        return [
          { field: join(0.02, shaft(n, 0.033, 0.024, 0.036), palm), ink: smeared(own, -n * 0.75) },
          { field: fingers, ink: dull(0x2e1618, 4) },
          ...(grip ? [] : [claws(side, n)]),
        ]
      },
      thigh: () => [
        {
          field: join(0.03, shaft(0.45, 0.066, 0.038, 0.068), ball(0.008, 0, -0.45, 0.045)),
          ink: own,
        },
      ],
      shin: () => [{ field: shaft(0.45, 0.038, 0.023, 0.04, -0.018), ink: own }],
      foot: () => [
        {
          field: join(
            0.01,
            soleOf(0.95),
            ...[-1, 0, 1].map((v) =>
              limb(0.09, v * 0.022, -0.045, 0.15, v * 0.034, -0.052, 0.0149),
            ),
          ),
          ink: dull(0x2c2226, 2),
        },
      ],
      trail: hung([
        strip('ghoul/front', 2, {
          from: [0.07, 0.02, 0],
          to: [0.1, 0.03, -0.3],
          wide: 0.06,
          ink: rag(trim, 3, 0.12),
        }),
        strip('ghoul/back', 3, {
          from: [-0.08, -0.02, 0],
          to: [-0.12, -0.03, -0.42],
          wide: 0.07,
          ink: rag(trim, 5, 0.12),
          pull: 45,
        }),
      ]),
    }
  })
const hues: readonly Dress[] = [
  { skin: 0x7d8078, trim: 0x7a7260 },
  { skin: 0x85807c, trim: 0x5a4a44 },
  { skin: 0x747c80, trim: 0x6e6a5a },
]
// 膝を曲げ、上体を地面へ寝かせて歩く。拳が地面を掠める。
function prowl(d: Drive, s: Subject): Posed {
  if (s.mind === 'flee') return shamble('quadruped', d)
  const p: Posed = base(d.hip)
  const { phase, go, t, seed } = d
  const u = Math.sin(phase),
    w = Math.cos(phase)
  tread(p, d, { duty: 0.56, lift: 0.1, wide: 0.12 })
  p.toes = [
    [p.toes[0][0] + 0.25, 0, -0.25],
    [p.toes[1][0] + 0.25, 0, 0.25],
  ]
  const breath = Math.sin(t * 3.1 + seed)
  const sniff = twitch(t, seed, 4, 1.7)
  p.hips = [-0.14, 0.03 * u * go, d.hip * 0.77 + 0.02 * w * go]
  p.hipTurn = [0.36, 0.1 * u * go, 0.16 * w * go]
  p.spine = [0.6 + 0.04 * breath - 0.15 * d.hunt, 0.08 * u * go, -0.2 * w * go]
  // 首は蛇のように低く突き出し、急に向きを変える。
  p.neck = [
    -0.85 + 0.35 * sniff - 0.2 * d.hunt,
    0.22 * Math.sin(t * 0.7 + seed) + 0.5 * sniff,
    d.turn,
  ]
  p.hands = [
    [0.42 + 0.14 * w * go, -0.27, 0.3 + 0.05 * clamp(-w) * go + 0.01 * breath],
    [0.36 - 0.14 * w * go, 0.28, 0.27 + 0.05 * clamp(w) * go - 0.01 * breath],
  ]
  p.elbows = [
    [-0.7, -1, 0.4],
    [-0.7, 1, 0.4],
  ]
  p.knees = [
    [1, -0.5, 0.1],
    [1, 0.5, 0.1],
  ]
  if (d.hunt > 0.01) {
    p.hands = [
      blend(p.hands[0], [0.48, -0.34, 0.72 + 0.02 * shiver(t, 1)], d.hunt),
      blend(p.hands[1], [0.44, 0.36, 0.6 + 0.02 * shiver(t, 2)], d.hunt),
    ]
    p.lock = 0.6 * d.hunt
  }
  return p
}
const acts = {
  // 片手を肩の後ろまで引き、体ごとひねって掻く。
  claw: (calm: Posed, d: Drive, act: Act) => {
    const k = d.seed % 2 ? 1 : -1
    const own = k > 0 ? 1 : 0
    const hands = (a: Posed['hands'][0], b: Posed['hands'][0]): Posed['hands'] =>
      own ? [b, a] : [a, b]
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.18, 0.05 * k, d.hip * 0.7],
          spine: [0.4, 0.2 * k, 0.85 * k],
          neck: [-0.6, 0, -0.7 * k],
          lock: 0.3,
          hands: hands([-0.3, 0.55 * k, 1.25], [0.45, -0.2 * k, 0.6]),
        },
        through: {
          hips: [0, 0, d.hip * 0.72],
          spine: [0.5, 0, 0.1 * k],
          hands: hands([0.55, 0.55 * k, 1.2], [0.2, -0.3 * k, 0.5]),
        },
        hit: {
          hips: [0.12, 0, d.hip * 0.68],
          spine: [0.7, -0.1 * k, -0.6 * k],
          neck: [-0.7, 0, 0.5 * k],
          hands: hands([0.82, -0.12 * k, 0.8], [-0.2, -0.42 * k, 0.6]),
        },
        follow: {
          hips: [0.14, 0, d.hip * 0.62],
          spine: [0.85, -0.15 * k, -0.95 * k],
          hands: hands([0.32, -0.5 * k, 0.4], [-0.35, -0.4 * k, 0.75]),
        },
      },
      d.t,
    )
  },
  bite: (calm: Posed, d: Drive, act: Act) =>
    strike(
      calm,
      act,
      {
        // 首を肩の間へ引っ込めてから、頭だけを突き出す。
        coil: {
          hips: [-0.24, 0, d.hip * 0.66],
          hipTurn: [0.2, 0, 0],
          spine: [0.5, 0, 0],
          neck: [-1.25, 0.25, 0],
          hands: [
            [0.35, -0.42, 0.75],
            [0.32, 0.44, 0.78],
          ],
        },
        hit: {
          hips: [0.24, 0, d.hip * 0.82],
          hipTurn: [0.4, 0, 0],
          spine: [0.7, 0, 0],
          neck: [-0.55, 0, 0],
          hands: [
            [0.62, -0.2, 1.1],
            [0.6, 0.22, 1.02],
          ],
        },
        follow: {
          neck: [-0.1, 0.5, 0.2],
          hips: [0.14, 0, d.hip * 0.76],
        },
      },
      d.t,
    ),
  leap: (calm: Posed, d: Drive, act: Act) => {
    const s = 0.04 * shiver(d.t, 6)
    return strike(
      calm,
      act,
      {
        coil: {
          hips: [-0.28, 0, d.hip * 0.5],
          hipTurn: [0.6, 0, 0],
          spine: [0.75, 0, 0],
          neck: [-1.1, 0.1, 0],
          hands: [
            [0.3, -0.3, 0.09],
            [0.26, 0.32, 0.09],
          ],
        },
        hit: {
          hips: [0.05, 0, d.hip * 1.0],
          hipTurn: [0.85, 0, 0],
          spine: [0.35, 0, 0.1],
          neck: [-0.75, 0.1, 0],
          feet: [
            [-0.7, -0.16, 0.5],
            [-0.45, 0.18, 0.28],
          ],
          toes: [
            [1.2, 0, 0],
            [1, 0, 0],
          ],
          hands: [
            [0.95 + s, -0.3, 1.32],
            [0.98 - s, 0.32, 1.18],
          ],
          lock: 0,
        },
        follow: {
          hips: [0.08, 0, d.hip * 0.55],
          hipTurn: [0.7, 0, 0],
          spine: [0.7, 0, 0],
          neck: [-0.9, 0.2, 0],
          feet: [
            [-0.3, -0.18, 0.065],
            [-0.1, 0.2, 0.065],
          ],
          toes: [
            [0.5, 0, 0],
            [0.3, 0, 0],
          ],
          hands: [
            [0.72, -0.28, 0.12],
            [0.66, 0.3, 0.12],
          ],
        },
        stuck: 0.3,
      },
      d.t,
    )
  },
  // 仲間を呼ぶ。胸を反らし、喉を空へ向けて顎を外す。
  call: (calm: Posed, d: Drive, act: Act) => {
    const [, h] = phases(act)
    const s = 0.05 * shiver(d.t, 4) * (h > 0 && h < 1 ? 1 : 0.2)
    return held(calm, act, {
      ...calm,
      hips: [-0.06, 0, d.hip * 0.82],
      hipTurn: [0.1, 0, 0],
      spine: [0.02 + s, 0, 0],
      neck: [-1.05 + s, 0.1, 0],
      lock: 0,
      hands: [
        [0.05, -0.52, 0.62 + s],
        [0.02, 0.54, 0.58 - s],
      ],
    })
  },
}
const gapeOf = (s: Subject, t: number) => {
  const { act } = s
  const chew = 0.28 + 0.28 * Math.max(0, Math.sin(t * 9 + s.seed))
  if (s.dead !== undefined) return 0.7
  if (!act)
    return s.mind === 'eat' ? chew : s.mind === 'chase' ? 0.55 : 0.24 + 0.06 * Math.sin(t * 3)
  const [w, h, r] = phases(act)
  if (act.name === 'bite') return w < 1 ? 0.3 + 0.95 * w : h < 0.7 ? 1.25 : 0.15
  if (act.name === 'call') return 0.3 + 1 * w * (1 - r)
  return 0.35 + 0.5 * w * (1 - r)
}
export function ghoul(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  return husk(
    out,
    s,
    m,
    {
      build: build(),
      size: (0.98 + trait(s.seed, 17) * 0.1) * (s.size ?? 1),
      dress: hues[Math.floor(trait(s.seed, 32) * hues.length)]!,
      pace: 1.05,
      way: 'folded',
      dash: 1,
      walk: prowl,
      rush: (d) => bolt(1, d),
      acts,
      extra: (o, p, dress) => {
        if (s.lost?.includes('head')) return
        jawed(
          o,
          p.head,
          face,
          gapeOf(s, m.time),
          dress,
          s.mind === 'eat' ? 0.1 * Math.sin(m.time * 6) : 0,
        )
      },
    },
    seconds,
  )
}
