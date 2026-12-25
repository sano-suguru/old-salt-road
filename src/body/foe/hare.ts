import { trait } from '../../core/rng.ts'
import { cloth, hair, tint } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { ball, carved, join, limb, swell, within, type Ink } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Nature } from './beast/life.ts'
import { drift, nudge, posed, type Stance } from './beast/pose.ts'
import { dangle, homes, spots, type Parts, type Rig } from './beast/rig.ts'
import { both, coat, hull, legParts, part } from './beast/shape.ts'

// 野兎。痩せて脚と耳が長く、普段は地面に伏せて動かない。寸法は倍で彫る。
const unit = 1 / 36
const rig: Rig = {
  tall: 0.42,
  loin: 0.2,
  half: 0.12,
  skull: 1.15,
  fore: {
    root: [0.2, 0.07, -0.07],
    upper: 0.15,
    lower: 0.19,
    cannon: 0.05,
    pad: 0.03,
    toe: 0.06,
    lean: 0.05,
    sweep: 0.5,
    bend: [-1, 0.1, 0],
    glide: 0.25,
  },
  hind: {
    root: [-0.08, 0.085, -0.01],
    upper: 0.22,
    lower: 0.26,
    cannon: 0.21,
    pad: 0.03,
    toe: 0.08,
    lean: 0.95,
    sweep: 0.8,
    bend: [1, 0.25, 0],
  },
  neck: [0.24, 0, 0.04],
  necks: [0.13],
  tail: [-0.18, 0, 0.05],
  tails: [0.08],
  tread: {
    cycles: [1.0, 1.9, 4.2],
    shifts: [1.2, 3],
    lift: [0.09, 0.12],
    home: homes(0.22, 0.07, -0.2, 0.12),
    kind: 'hop',
    loose: 0.1,
  },
}
const fur = (seed: number, dark = 0) =>
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.26, slope: 0.5 })
const two =
  (seed: number, low: number): Ink =>
  (x, y, z, d) =>
    z < low ? cloth(1) : fur(seed)(x, y, z, d)
const skull = join(
  0.03,
  ball(0, 0, 0, 0.082, 0.066, 0.068),
  limb(0.04, 0, -0.005, 0.12, 0, -0.022, 0.056, 0.037),
)
const eyes = [1, -1].map((v) => ball(0.045, 0.06 * v, 0.018, 0.024, 0.02, 0.022))
const key = 'hare'
const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.18, -0.16, -0.2],
      [0.34, 0.16, 0.18],
    ],
    () => [
      {
        field: hull([
          [-0.12, 0.125, 0.11, -0.01],
          [0.04, 0.135, 0.11, -0.025],
          [0.2, 0.11, 0.09, -0.015],
          [0.29, 0.05, 0.05, 0.01],
        ]),
        ink: two(3, -0.095),
      },
    ],
  ),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.28, -0.16, -0.18],
      [0.12, 0.16, 0.2],
    ],
    () => [
      {
        field: hull([
          [-0.22, 0.12, 0.115, 0.02],
          [-0.08, 0.115, 0.105, 0.025],
          [0.08, 0.125, 0.11, 0],
        ]),
        ink: two(4, -0.07),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.26, -0.18, -0.2],
      [0.16, 0.18, 0.2],
    ],
    () => [
      {
        field: join(
          0.05,
          hull([
            [-0.2, 0.05, 0.05, 0.02],
            [-0.07, 0.14, 0.12, 0.005],
            [0.1, 0.125, 0.115, 0.02],
          ]),
          ball(-0.07, 0.075, -0.02, 0.13, 0.075, 0.13),
          ball(-0.07, -0.075, -0.02, 0.13, 0.075, 0.13),
        ),
        ink: fur(5),
      },
    ],
  ),
  necks: [
    part(
      `${key}/neck`,
      unit,
      [
        [-0.1, -0.12, -0.13],
        [0.2, 0.12, 0.12],
      ],
      () => [
        {
          field: hull([
            [-0.06, 0.095, 0.08],
            [0.14, 0.066, 0.06],
          ]),
          ink: two(6, -0.05),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.12, -0.1, -0.1],
      [0.2, 0.1, 0.1],
    ],
    () => [
      { field: ball(0.158, 0, -0.012, 0.02, 0.02, 0.018), ink: tint(0x4a3230, 1) },
      { field: carved(skull, ...eyes), ink: two(7, -0.035) },
      { field: within(join(0, ...eyes), swell(skull, -0.002)), ink: tint(0x120e0c, 1, 6) },
    ],
  ),
  fore: legParts({
    key: `${key}/fore`,
    unit,
    upper: [
      [-0.02, 0.06, 0.04],
      [0.15, 0.035, 0.031],
    ],
    lower: [
      [0, 0.036, 0.031],
      [0.19, 0.023, 0.023],
    ],
    cannon: [
      [0, 0.024, 0.024],
      [0.05, 0.025, 0.026],
    ],
    foot: () => [{ field: limb(-0.01, 0, 0, 0.055, 0, -0.008, 0.026, 0.022), ink: cloth(0.9) }],
    ink: (n, side) => (n === 'cannon' ? () => cloth(0.9) : fur(8 + side)),
  }),
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [-0.03, 0.11, 0.055],
      [0.08, 0.115, 0.06, -0.01],
      [0.22, 0.056, 0.045],
    ],
    lower: [
      [0, 0.06, 0.044],
      [0.12, 0.045, 0.036, -0.01],
      [0.26, 0.027, 0.026],
    ],
    cannon: [
      [0, 0.031, 0.029],
      [0.21, 0.026, 0.03],
    ],
    foot: () => [{ field: limb(-0.02, 0, 0, 0.085, 0, -0.008, 0.028, 0.024), ink: cloth(0.9) }],
    ink: (n, side) => (n === 'cannon' ? () => hair(1.15) : fur(9 + side)),
  }),
  tails: [
    part(
      `${key}/tail`,
      unit,
      [
        [-0.06, -0.08, -0.08],
        [0.16, 0.08, 0.08],
      ],
      () => [
        {
          field: ball(0.04, 0, 0, 0.055, 0.042, 0.046),
          ink: (_x, _y, z) => (z < 0.01 ? tint(0x2a221e, 1) : cloth(1.2)),
        },
      ],
    ),
  ],
}
const ear = both(
  `${key}/ear`,
  unit,
  [
    [-0.05, -0.05, -0.26],
    [0.05, 0.05, 0.03],
  ],
  () => [
    {
      field: (x, y, z) =>
        Math.max((x / 0.034) ** 2 + ((z + 0.11) / 0.125) ** 2 - 1, (Math.abs(y) - 0.02) * 30) *
        0.025,
      ink: (_x, _y, z) => (z < -0.19 ? tint(0x1e1816, 1.1) : hair(1.05)),
    },
  ],
)
// 伏せた姿では後ろ脚を畳み、足の裏を全部着ける。
const stand = standing(rig, [-0.55, 0, 0], [0, 0, 0], [0.28, 0, 0], [-0.7, 0, 0], {
  at: [0, 0, 0.3],
  waist: [-0.4, 0, 0],
  turn: [-0.05, 0, 0],
})
const upright = (p: Stance): Partial<Stance> => ({
  at: [-0.08, 0, 0.5],
  turn: [-1.05, 0, 0],
  waist: [0.05, 0, 0],
  neck: [-1, 0, p.neck[2]],
  head: [-0.05, 0, p.head[2]],
  feet: [[0.14, -0.06, 0.42], [0.15, 0.06, 0.4], p.feet[2], p.feet[3]],
  loose: [1, 1, 0, 0],
  toes: [1.2, 1.2, 0, 0],
})
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) =>
    nudge(p, { at: [0, 0, -0.03], head: [0.03 * Math.sin(o.t * 15), 0, 0.2 * o.tic] }),
  rest: (p) => nudge(p, { at: [0, 0, -0.06], neck: [0.4, 0, 0] }),
  eat: (p, o) =>
    nudge(p, {
      turn: [0.16, 0, 0],
      neck: [0.75, 0, 0.1 * Math.sin(o.t)],
      head: [0.65 + 0.06 * Math.sin(o.t * 21), 0, 0],
    }),
  notice: (p) => posed(p, upright(p)),
  wary: (p, o) =>
    nudge(posed(p, upright(p)), { head: [0, 0, 0.7 * Math.sign(Math.sin(o.t * 1.3 + o.seed))] }),
}
const coats = [0x86694a, 0x73604a, 0x967a58]
export function hare(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const {
    built: b,
    dress,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts,
    size: (s.size ?? 1) * (0.5 + q(17) * 0.08),
    dress: { hair: coats[Math.floor(q(21) * 3)]!, cloth: 0xc4b498 },
    stand,
    dash: { at: [0, 0, 0.4], neck: [-0.25, 0, 0], head: [0.12, 0, 0], waist: [-0.1, 0, 0] },
    amp: { rise: 2.1, pitch: 1.35, flex: 0.95, nod: 0.1 },
    moods,
    moves: {},
    fall: { fore: 0.2, hind: 0.25, reach: 0.5, still: true },
    turning: 14,
  })
  const flat = drift(
    mood.k,
    'ears',
    !live || s.running || s.mind === 'rest' || s.mind === 'flee'
      ? 1
      : s.mind === 'notice' || s.mind === 'wary'
        ? 0
        : 0.35,
    9,
    m.dt,
  )
  for (const j of [0, 1] as const) {
    const y = j ? 1 : -1
    out.put(
      ear[j](),
      dangle(
        mood.k,
        `ear${j}`,
        m,
        b.head,
        [-0.03, 0.032 * y, 0.055],
        [-0.15 - 1.5 * flat - 0.4 * mood.tic * j, 0.22 * y, 1 - 0.75 * flat],
        live ? 0 : 0.3,
        0.22,
        170,
        0.5,
      ),
      dress,
    )
  }
  return spots(b, [0.1, 0, 0])
}
