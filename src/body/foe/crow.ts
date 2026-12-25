import { clamp, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { tint } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { ball, carved, join, limb, mottle, within, type Ink } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Nature } from './beast-life.ts'
import { drift, every, nudge, posed, type Stance } from './beast-pose.ts'
import { homes, pinned, spots, type Parts, type Rig } from './beast-rig.ts'
import { hull, legParts, part } from './beast-shape.ts'
import { birdWing, fanned, furled, plume, wingbeat } from './wing-bird.ts'
import { feathered, laid, unfold, wide } from './wing-rig.ts'

// 烏。寸法は倍で彫る。
const unit = 1 / 36
const rig: Rig = {
  tall: 0.4,
  loin: 0.1,
  half: 0.12,
  skull: 1.1,
  hind: {
    root: [-0.02, 0.065, -0.05],
    upper: 0.1,
    lower: 0.14,
    cannon: 0.13,
    pad: 0.025,
    toe: 0.09,
    lean: 0.45,
    sweep: 0.6,
    bend: [1, 0.15, 0],
  },
  neck: [0.19, 0, 0.04],
  necks: [0.09],
  tail: [-0.1, 0, 0.01],
  tails: [0.3],
  tread: {
    cycles: [0.42, 0.6, 0.9],
    shifts: [0.8, 2],
    lift: [0.06, 0.07],
    home: homes(0.1, 0.07, 0.05, 0.075),
    kind: 'biped',
    loose: 0.08,
  },
}
const key = 'crow'
const horn: Ink = (x, y, z) => tint(0x26242a, 0.9 + mottle(x, y, z, 12, 2) * 0.5, 3)
const skull = join(
  0.03,
  ball(0, 0, 0.01, 0.08, 0.07, 0.07),
  ball(-0.05, 0, -0.01, 0.07, 0.075, 0.075),
)
export const talons = (toe: number, r: number, ink: Ink) => () =>
  [-1, 0, 1]
    .map((v) => ({
      field: join(
        0.01,
        limb(0, 0, 0, toe, v * toe * 0.55, -0.012, r, 0.018),
        ball(0, 0, 0, r * 1.3),
      ),
      ink,
    }))
    .concat([{ field: limb(0, 0, 0, -toe * 0.7, 0, -0.01, r, 0.018), ink }])
const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.16, -0.17, -0.2],
      [0.3, 0.17, 0.18],
    ],
    () => [
      {
        field: hull([
          [-0.12, 0.115, 0.105, 0],
          [0.03, 0.135, 0.12, -0.02],
          [0.14, 0.12, 0.11, -0.01],
          [0.24, 0.07, 0.07, 0.03],
        ]),
        ink: plume(3),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.2, -0.15, -0.16],
      [0.16, 0.15, 0.16],
    ],
    () => [
      {
        field: join(
          0.03,
          hull([
            [-0.16, 0.04, 0.05, 0.01],
            [-0.02, 0.095, 0.095],
            [0.12, 0.115, 0.105, 0],
          ]),
          ball(0, 0.06, -0.06, 0.06, 0.045, 0.06),
          ball(0, -0.06, -0.06, 0.06, 0.045, 0.06),
        ),
        ink: plume(4),
      },
    ],
  ),
  necks: [
    part(
      `${key}/neck`,
      unit,
      [
        [-0.1, -0.12, -0.12],
        [0.16, 0.12, 0.12],
      ],
      () => [
        {
          field: hull([
            [-0.06, 0.09, 0.085],
            [0.1, 0.075, 0.07],
          ]),
          ink: plume(5),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.14, -0.1, -0.12],
      [0.26, 0.1, 0.12],
    ],
    () => [
      {
        field: within(limb(0.05, 0, 0.0, 0.2, 0, -0.018, 0.043, 0.018), (_x, _y, z) => -0.018 - z),
        ink: horn,
      },
      {
        field: carved(skull, ball(0.05, 0.06, 0.022, 0.02), ball(0.05, -0.06, 0.022, 0.02)),
        ink: plume(6),
      },
      {
        field: join(0, ball(0.048, 0.052, 0.022, 0.016), ball(0.048, -0.052, 0.022, 0.016)),
        ink: tint(0x8a8a92, 1.2, 7),
      },
    ],
  ),
  jaw: [
    part(
      `${key}/jaw`,
      unit,
      [
        [-0.03, -0.06, -0.05],
        [0.18, 0.06, 0.03],
      ],
      () => [
        {
          field: within(limb(0, 0, 0, 0.13, 0, 0, 0.033, 0.016), (_x, _y, z) => z - 0.004),
          ink: horn,
        },
      ],
    ),
    [0.05, 0, -0.022],
  ],
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [0, 0.06, 0.05],
      [0.1, 0.04, 0.036],
    ],
    lower: [
      [0, 0.042, 0.038],
      [0.08, 0.03, 0.028],
      [0.14, 0.02, 0.02],
    ],
    cannon: [
      [0, 0.02, 0.02],
      [0.13, 0.02, 0.02],
    ],
    foot: talons(0.085, 0.02, horn),
    ink: (n) => (n === 'cannon' ? horn : plume(7)),
  }),
  tails: [fanned(key, unit, 0.31, 0.035, 5, 0.05)],
}
const wing = birdWing(
  key,
  unit,
  { upper: 0.2, fore: 0.27, tip: 0.5, chord: 0.31, bone: 0.032, vane: 0.036 },
  [0.12, 0.085, 0.05],
)
const folded = furled(key, unit, 0.46, 0.17, 0.032)
const stand = standing(rig, [-0.62, 0, 0], [0, 0, 0], [0.12, 0, 0], [0.42, 0, 0], {
  turn: [-0.42, 0, 0],
  waist: [0.1, 0, 0],
})
const flight = (p: Stance): Stance => ({
  ...posed(p, {
    turn: [-0.08, 0, 0],
    waist: [0, 0, 0],
    neck: [-0.1, 0, 0],
    head: [0.1, 0, 0],
    tail: [0.05, 0, 0],
  }),
  feet: [p.feet[0], p.feet[1], [-0.16, -0.05, 0.28], [-0.18, 0.05, 0.28]],
  loose: every(1),
  toes: every(1.4),
})
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) => {
    const r = trait(Math.floor(o.t * 1.3 + o.seed), 3) - 0.5
    return nudge(p, {
      head: [0, drift(o.k, 'tilt', r * 0.9, 18, o.m.dt), drift(o.k, 'yaw', r * 1.7, 18, o.m.dt)],
      tail: [0.2 * o.tic, 0, 0],
    })
  },
  // 死体をつつき、引き千切って顔を上げる。
  eat: (p, o) => {
    const u = o.t * 1.5 + trait(o.seed, 2),
      f = u - Math.floor(u)
    const down = clamp(f / 0.12) * clamp((0.72 - f) / 0.12)
    const jab = down * Math.max(0, Math.sin(f * 40))
    return nudge(p, {
      at: [0, 0, -0.03 * down],
      turn: [0.75 * down, 0, 0],
      neck: [(1.4 + 0.25 * jab) * down, 0, 0],
      head: [(0.95 + 0.25 * jab) * down, 0.25 * down, 0],
      tail: [-0.75 * down, 0, 0],
      jaw: 0.2 * (1 - down),
    })
  },
  notice: (p) => nudge(p, { at: [0, 0, 0.03], turn: [0.1, 0, 0], neck: [-0.35, 0, 0] }),
  flee: (p) => nudge(p, { at: [0, 0, -0.08], turn: [0.25, 0, 0] }),
  rest: (p) => nudge(p, { at: [0, 0, -0.08], neck: [0.3, 0, 0], head: [0.2, 0, 1.6] }),
}
export function crow(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const aloft = s.dead !== undefined ? 0 : (s.aloft ?? 0)
  const size = (s.size ?? 1) * (0.5 + q(17) * 0.07)
  const {
    built: b,
    dress,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts,
    size,
    dress: { hair: q(21) > 0.8 ? 0x4a4744 : 0x2b2f3d },
    stand,
    amp: { rise: 1.4, pitch: 0.4, flex: 0, nod: 0.45 },
    moods,
    habit: (p, o) => {
      const high = drift(o.k, 'fly', clamp(aloft / 0.25), 12, m.dt)
      const a = o.k.values['flap'] ?? 0
      return nudge(high > 0.01 ? posed(p, flight(p), high) : p, {
        at: [
          0,
          0.05 * Math.sin(m.phase) * o.go * (1 - high),
          aloft / size + high * 0.06 * Math.cos(a + 2.4),
        ],
        turn: [
          0,
          0.12 * Math.sin(m.phase) * o.go * (1 - high) + clamp(m.turn, -0.6, 0.6) * high,
          0,
        ],
      })
    },
    moves: {},
    fall: { fore: 0.1, hind: 0.1, reach: 0.24, still: true },
    turning: aloft ? 5 : 14,
  })
  // 飛び立つ直前は、身を沈めて翼を半ば開く。
  const high = live ? Math.max(mood.k.values['fly'] ?? 0, s.mind === 'flee' ? 0.35 : 0) : 0
  if (high > 0.1) {
    const set = wingbeat(mood, high, mix(3.4, 5, clamp(1 - m.speed / 5)), aloft > 2 ? 0.9 : 0.2)
    for (const e of [-1, 1]) unfold(out, b.chest, wing, set, e, dress)
  } else if (live)
    for (const j of [0, 1] as const)
      out.put(folded[j](), pinned(b.chest, [0.12, (j ? 1 : -1) * 0.105, 0.03]), dress)
  else
    for (const e of [-1, 1])
      feathered(out, wing, laid(b, wing, s, e, size), { ...wide, open: 0.6, tip: 0 }, e, dress)
  return spots(b, [0.18, 0, 0])
}
