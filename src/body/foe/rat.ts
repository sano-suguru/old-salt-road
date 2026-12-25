import { trait } from '../../core/rng.ts'
import { bone, gore, hair, hot, pit, skin } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { ball, carved, join, limb, mottle, swell, within, type Layer } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Nature } from './beast-life.ts'
import { nudge, posed, struck, type Stance } from './beast-pose.ts'
import { homes, spots, type Parts, type Rig } from './beast-rig.ts'
import { coat, hull, legParts, part, paw } from './beast-shape.ts'

// 骨ネズミ。背骨と片方の肋、頭骨の半分が外に出た大きな鼠。寸法は実物の倍で彫り、半分に縮めて描く。
const unit = 1 / 36
const rig: Rig = {
  tall: 0.25,
  loin: 0.16,
  half: 0.11,
  skull: 1.1,
  fore: {
    root: [0.16, 0.08, -0.05],
    upper: 0.1,
    lower: 0.12,
    cannon: 0.045,
    pad: 0.025,
    toe: 0.055,
    lean: 0.2,
    sweep: 0.5,
    bend: [-1, 0.3, 0],
  },
  hind: {
    root: [-0.06, 0.085, -0.02],
    upper: 0.16,
    lower: 0.17,
    cannon: 0.11,
    pad: 0.025,
    toe: 0.07,
    lean: 0.7,
    sweep: 0.8,
    bend: [1, 0.35, 0],
  },
  neck: [0.2, 0, 0.01],
  necks: [0.1],
  tail: [-0.15, 0, -0.01],
  tails: [0.24, 0.24, 0.24],
  tread: {
    cycles: [0.5, 0.85, 1.9],
    shifts: [0.7, 1.7],
    lift: [0.05, 0.05],
    home: homes(0.2, 0.09, -0.2, 0.1),
    loose: 0.08,
  },
}
const fur = (seed: number, dark = 0) =>
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.32, slope: 0.4 })
const knobs = (from: number, n: number, step: number, z: (x: number) => number): Layer => ({
  field: join(
    0,
    ...Array.from({ length: n }, (_, i) =>
      ball(from + i * step, 0, z(from + i * step), 0.021, 0.02, 0.027),
    ),
  ),
  ink: bone(1.3),
})
const chest = hull([
  [-0.1, 0.135, 0.115, -0.01],
  [0.05, 0.13, 0.11, -0.02],
  [0.18, 0.085, 0.08, -0.005],
  [0.26, 0.05, 0.05, 0],
])
const rump = join(
  0.05,
  hull([
    [-0.17, 0.05, 0.05, -0.01],
    [-0.05, 0.135, 0.125, 0],
    [0.1, 0.13, 0.12, 0],
  ]),
  ball(-0.05, 0.07, -0.03, 0.1, 0.07, 0.1),
  ball(-0.05, -0.07, -0.03, 0.1, 0.07, 0.1),
)
const skull = join(
  0.03,
  ball(0, 0, 0.005, 0.075, 0.066, 0.06),
  limb(0.04, 0, -0.002, 0.175, 0, -0.025, 0.05, 0.022),
)
const eyes = [1, -1].map((v) => ball(0.075, 0.042 * v, 0.02, 0.022, 0.02, 0.02))
const claws = () => paw(0.025, 0.045, 0.02, (_x, _y, _z) => skin(1), 0.025)
const rib = (x: number, z: number) => ((x + z * 0.35 + 3) % 0.058 < 0.03 ? bone(1.25) : gore(0.7))
const partsOf = (v: number): Parts => {
  const key = `rat/${v}`,
    e = v ? 1 : -1
  return {
    chest: part(
      `${key}/chest`,
      unit,
      [
        [-0.18, -0.16, -0.2],
        [0.32, 0.16, 0.2],
      ],
      () => [
        knobs(-0.08, 6, 0.052, (x) => 0.118 - Math.max(0, x - 0.06) * 0.35),
        {
          field: chest,
          ink: (x, y, z, d) =>
            y * e > 0.02 &&
            ((x - 0.03) / 0.12) ** 2 + ((z - 0.0) / 0.095) ** 2 <
              1 + (mottle(x, 0, z, 16, v) - 0.5) * 0.6
              ? rib(x, z)
              : fur(3)(x, y, z, d),
        },
      ],
    ),
    loin: part(
      `${key}/loin`,
      unit,
      [
        [-0.24, -0.16, -0.18],
        [0.12, 0.16, 0.18],
      ],
      () => [
        knobs(-0.17, 5, 0.05, () => 0.13),
        {
          field: hull([
            [-0.18, 0.13, 0.12],
            [0.06, 0.135, 0.118, -0.005],
          ]),
          ink: fur(4),
        },
      ],
    ),
    pelvis: part(
      `${key}/pelvis`,
      unit,
      [
        [-0.24, -0.17, -0.17],
        [0.16, 0.17, 0.18],
      ],
      () => [
        knobs(-0.12, 4, 0.05, (x) => 0.125 - Math.max(0, -x - 0.02) * 0.6),
        { field: rump, ink: fur(5) },
      ],
    ),
    necks: [
      part(
        `${key}/neck`,
        unit,
        [
          [-0.1, -0.11, -0.12],
          [0.18, 0.11, 0.12],
        ],
        () => [
          {
            field: hull([
              [-0.06, 0.09, 0.085],
              [0.12, 0.062, 0.06],
            ]),
            ink: fur(6),
          },
        ],
      ),
    ],
    head: part(
      `${key}/head`,
      unit,
      [
        [-0.1, -0.12, -0.1],
        [0.23, 0.12, 0.13],
      ],
      () => [
        ...[1, -1].map((s): Layer => ({
          field: ball(-0.02, 0.066 * s, 0.06, 0.018, 0.036, 0.042),
          ink: (x, y, z) => (y * e > 0 && z > 0.075 ? 0 : skin(0.95)),
        })),
        {
          field: join(
            0,
            limb(0.185, 0.008, -0.03, 0.19, 0.008, -0.075, 0.0149),
            limb(0.185, -0.008, -0.03, 0.19, -0.008, -0.075, 0.0149),
          ),
          ink: bone(1.5),
        },
        {
          field: carved(skull, ...eyes),
          ink: (x, y, z, d) =>
            x > 0.182
              ? pit
              : y * e > -0.012 - (z < 0 ? 0.02 : 0)
                ? bone(z > 0.02 ? 1.45 : 1.2)
                : fur(7)(x, y, z, d),
        },
        { field: within(join(0, ...eyes), swell(skull, -0.004)), ink: hot },
      ],
    ),
    fore: legParts({
      key: `${key}/fore`,
      unit,
      upper: [
        [0, 0.045, 0.036],
        [0.1, 0.032, 0.03],
      ],
      lower: [
        [0, 0.03, 0.028],
        [0.12, 0.021, 0.021],
      ],
      cannon: [
        [0, 0.021, 0.021],
        [0.045, 0.021, 0.022],
      ],
      foot: claws,
      ink: (name, side) => (name === 'upper' ? fur(8 + side) : () => skin(0.85)),
    }),
    hind: legParts({
      key: `${key}/hind`,
      unit,
      upper: [
        [0, 0.085, 0.05],
        [0.16, 0.045, 0.04],
      ],
      lower: [
        [0, 0.046, 0.038],
        [0.17, 0.024, 0.023],
      ],
      cannon: [
        [0, 0.025, 0.024],
        [0.11, 0.021, 0.022],
      ],
      foot: claws,
      ink: (name, side) =>
        name === 'upper' ? fur(9 + side) : side === e ? () => bone(1.1) : () => skin(0.8),
    }),
    // 尾の先は骨だけになる。
    tails: [0.03, 0.024, 0.019].map((r, i) =>
      part(
        `${key}/tail${i}`,
        unit,
        [
          [-0.05, -0.05, -0.05],
          [0.3, 0.05, 0.05],
        ],
        () => [
          {
            field: limb(0, 0, 0, 0.24, 0, 0, r, r * 0.8),
            ink: (x) =>
              i === 2 || (i === 1 && x > 0.12)
                ? bone(Math.floor(x * 20) % 2 ? 1.2 : 0.8)
                : skin(0.95),
          },
        ],
      ),
    ),
  }
}
const kits = [partsOf(0), partsOf(1)]
const stand = standing(rig, [-0.18, 0, 0], [-0.1, 0, 0], [0.32, 0, 0], [0.35, 0, -0.12], {
  waist: [-0.35, 0, 0],
  turn: [0.1, 0, 0],
})
const upright = (p: Stance): Partial<Stance> => ({
  at: [-0.1, 0, 0.36],
  turn: [-0.85, 0, 0],
  waist: [-0.1, 0, 0],
  neck: [-0.3, 0, p.neck[2]],
  crest: [-0.2, 0, p.crest[2]],
  head: [0.1, 0, p.head[2]],
  feet: [[0.17, -0.06, 0.32], [0.17, 0.06, 0.32], p.feet[2], p.feet[3]],
  loose: [1, 1, 0, 0],
  toes: [0.8, 0.8, 0, 0],
})
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) => {
    const sniff = Math.sin(o.t * 19) * 0.05
    // 時々後ろ脚で立ち、鼻を上げる。
    const up = Math.sin(o.t * 0.8 + o.seed) > 0.65 && o.go < 0.2 ? 1 : 0
    const v = (o.k.values['up'] ??= 0)
    const q = (o.k.values['up'] = v + (up - v) * (1 - Math.exp(-o.m.dt * 9)))
    return nudge(posed(p, upright(p), q), {
      head: [sniff - 0.2 * q, 0, 0.4 * Math.sin(o.t * 1.7 + o.seed)],
    })
  },
  eat: (p, o) => {
    const gnaw = Math.sin(o.t * 23 + o.seed)
    const tear = Math.max(0, Math.sin(o.t * 2.7 + o.seed)) ** 6
    return nudge(
      posed(p, {
        neck: [0.6 - 0.8 * tear, 0, 0],
        head: [1.05 + 0.07 * gnaw - 0.9 * tear, 0.4 * tear, 0.3 * Math.sin(o.t * 1.3 + o.seed)],
      }),
      {
        at: [-0.05 * tear, 0, -0.03],
        turn: [0.12, 0, 0],
        tail: [0, 0.4 * Math.sin(o.t * 2 + o.seed), 0],
      },
    )
  },
  notice: (p, o) => nudge(posed(p, upright(p)), { head: [0, 0, 0.1 * o.tic] }),
  flee: (p) => nudge(p, { tail: [-0.35, 0, 0.05], neck: [0.12, 0, 0] }),
}
const moves: Nature['moves'] = {
  bite: (p, o) =>
    struck(
      p,
      o.act,
      nudge(p, {
        at: [-0.1, 0, -0.06],
        waist: [-0.4, 0, 0],
        neck: [0.2, 0, 0],
        head: [-0.3, 0, 0],
        tail: [-0.5, 0, 0],
      }),
      nudge(
        posed(p, {
          neck: [-0.5, 0, p.neck[2]],
          head: [0.1, 0.4 * Math.sin(o.t * 40) * (1 - o.act.r), p.head[2]],
        }),
        { at: [0.2, 0, 0.08], turn: [-0.4, 0, 0], waist: [0.35, 0, 0] },
      ),
    ),
}
const coats = [0x4f463e, 0x3b3638, 0x67594a]
export function rat(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const { built, live } = living(out, s, seconds, m, {
    rig,
    parts: kits[s.seed & 1]!,
    size: (s.size ?? 1) * (0.5 + q(17) * 0.12),
    dress: { hair: coats[Math.floor(q(21) * 3)]!, skin: 0xa87c74 },
    stand,
    dash: { neck: [0.02, 0, 0], head: [0.15, 0, 0], tail: [0.1, 0, 0] },
    amp: { rise: 1.6, pitch: 1.1, flex: 0.75, nod: 0.12 },
    moods,
    moves,
    // 群れの一匹ずつが、別々の間合いで止まって震える。
    habit: (p, o) =>
      nudge(p, {
        at: [0, 0, 0.004 * Math.sin(o.t * 37 + o.seed)],
        head: [0, 0.5 * o.tic, 0.8 * o.tic],
        tail: [0, 0.25 * Math.sin(o.t * 1.6 + o.seed), 0],
      }),
    fall: { fore: 0.15, hind: 0.2, reach: 0.3 },
    turning: 12,
  })
  const d = spots(built, [0.1, 0, 0])
  return live ? { ...d, glow: [d.head] } : d
}
