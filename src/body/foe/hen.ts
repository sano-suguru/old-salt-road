import { TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { cloth, hair, tint } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { ball, join, limb, mottle, type Ink } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Nature } from './beast/life.ts'
import { drift, nudge } from './beast/pose.ts'
import { homes, pinned, spots, type Parts, type Rig } from './beast/rig.ts'
import { hull, legParts, part } from './beast/shape.ts'
import { talons } from './crow.ts'
import { birdWing, furled, plume } from './wing/bird.ts'
import { flap, unfold } from './wing/rig.ts'

// 村の鶏。首を前後に動かし、頭を宙に止めたまま歩く。寸法は倍で彫る。
const unit = 1 / 36
const rig: Rig = {
  tall: 0.46,
  loin: 0.1,
  half: 0.14,
  skull: 1.05,
  hind: {
    root: [-0.02, 0.075, -0.09],
    upper: 0.12,
    lower: 0.15,
    cannon: 0.15,
    pad: 0.025,
    toe: 0.1,
    lean: 0.4,
    sweep: 0.6,
    bend: [1, 0.15, 0],
  },
  neck: [0.17, 0, 0.06],
  necks: [0.12, 0.11],
  tail: [-0.1, 0, 0.06],
  tails: [0.26],
  tread: {
    cycles: [0.45, 0.7, 1.05],
    shifts: [0.7, 1.8],
    lift: [0.08, 0.1],
    home: homes(0.1, 0.07, 0.02, 0.08),
    kind: 'biped',
    loose: 0.08,
  },
}
const key = 'hen'
const shank: Ink = (x, y, z) => tint(0xb08a3e, 0.8 + mottle(x, y, z, 14, 2) * 0.4, 1)
const red: Ink = (x, y, z) => tint(0xa82a20, 0.9 + mottle(x, y, z, 14, 3) * 0.4, 2)
const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.18, -0.2, -0.24],
      [0.3, 0.2, 0.2],
    ],
    () => [
      {
        field: hull([
          [-0.14, 0.14, 0.125, 0],
          [0.0, 0.165, 0.145, -0.035],
          [0.12, 0.145, 0.125, -0.03],
          [0.23, 0.075, 0.075, 0.03],
        ]),
        ink: plume(3, hair, 0.22),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.22, -0.18, -0.2],
      [0.16, 0.18, 0.2],
    ],
    () => [
      {
        field: join(
          0.04,
          hull([
            [-0.17, 0.06, 0.06, 0.05],
            [-0.02, 0.125, 0.115, 0],
            [0.12, 0.14, 0.125, 0],
          ]),
          ball(0, 0.07, -0.08, 0.075, 0.055, 0.08),
          ball(0, -0.07, -0.08, 0.075, 0.055, 0.08),
        ),
        ink: plume(4, hair, 0.22),
      },
    ],
  ),
  necks: [
    part(
      `${key}/neck0`,
      unit,
      [
        [-0.1, -0.12, -0.13],
        [0.18, 0.12, 0.12],
      ],
      () => [
        {
          field: hull([
            [-0.06, 0.1, 0.09, -0.01],
            [0.13, 0.06, 0.055],
          ]),
          ink: plume(5, cloth, 0.3),
        },
      ],
    ),
    part(
      `${key}/neck1`,
      unit,
      [
        [-0.06, -0.08, -0.08],
        [0.16, 0.08, 0.08],
      ],
      () => [
        {
          field: hull([
            [-0.03, 0.06, 0.055],
            [0.12, 0.043, 0.042],
          ]),
          ink: plume(6, cloth, 0.3),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.08, -0.07, -0.13],
      [0.17, 0.07, 0.14],
    ],
    () => [
      ...[-0.025, 0.012, 0.045].map((x, i) => ({
        field: limb(x, 0, 0.04, x - 0.012, 0, 0.082 + (i % 2) * 0.022, 0.0175, 0.016),
        ink: red,
      })),
      { field: ball(0.055, 0, -0.062, 0.018, 0.022, 0.034), ink: red },
      {
        field: join(0, ball(0.035, 0.04, 0.012, 0.0155), ball(0.035, -0.04, 0.012, 0.0155)),
        ink: tint(0x120e0c, 1, 6),
      },
      { field: ball(0.02, 0, 0.004, 0.036, 0.046, 0.03), ink: red },
      { field: limb(0.05, 0, 0, 0.112, 0, -0.014, 0.024, 0.016), ink: shank },
      { field: ball(0, 0, 0, 0.056, 0.046, 0.05), ink: plume(7, cloth) },
    ],
  ),
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [0, 0.075, 0.06],
      [0.12, 0.048, 0.042],
    ],
    lower: [
      [0, 0.05, 0.044],
      [0.1, 0.03, 0.028],
      [0.15, 0.021, 0.021],
    ],
    cannon: [
      [0, 0.021, 0.021],
      [0.15, 0.02, 0.02],
    ],
    foot: talons(0.09, 0.02, shank),
    ink: (n) => (n === 'cannon' ? shank : plume(8)),
  }),
  tails: [
    part(
      `${key}/tail`,
      unit,
      [
        [-0.06, -0.09, -0.1],
        [0.32, 0.09, 0.14],
      ],
      () => [
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(y) - 0.05 * (1 - x * 1.6),
              Math.abs(z - 0.02) - 0.045 - x * 0.24 + (mottle(z * 1.4, 0, 0, 20, 4) - 0.5) * 0.04,
              x - 0.25 + z * z * 4,
              -0.04 - x,
            ),
          ink: (x, _y, z) => (((z / (0.3 + x) + 2) * 11) % 1 < 0.3 ? cloth(1) : hair(0.55)),
        },
      ],
    ),
  ],
}
const wing = birdWing(
  key,
  unit,
  { upper: 0.15, fore: 0.18, tip: 0.24, chord: 0.24, bone: 0.032, vane: 0.036 },
  [0.08, 0.11, 0.05],
)
const folded = furled(key, unit, 0.32, 0.17, 0.034)
const stand = standing(rig, [-0.9, 0, 0], [-1.15, 0, 0], [0.12, 0, 0], [-0.78, 0, 0], {
  turn: [-0.12, 0, 0],
})
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) => {
    const n = Math.floor(o.t * 1.1 + o.seed),
      r = trait(n, 3) - 0.5
    // 時々地面を蹴ってからつつく。
    return trait(n, 9) > 0.55 && o.go < 0.2
      ? peck(p, o.t)
      : nudge(p, {
          head: [
            0,
            drift(o.k, 'tilt', r * 0.8, 20, o.m.dt),
            drift(o.k, 'yaw', r * 1.8, 20, o.m.dt),
          ],
        })
  },
  eat: (p, o) => peck(p, o.t + o.seed),
  notice: (p) => nudge(p, { neck: [-0.4, 0, 0], crest: [-0.3, 0, 0], at: [0, 0, 0.03] }),
  flee: (p) =>
    nudge(p, { turn: [0.2, 0, 0], neck: [0.45, 0, 0], crest: [0.6, 0, 0], tail: [0.3, 0, 0] }),
}
const peck = (p: Parameters<NonNullable<typeof moods.idle>>[0], t: number) => {
  const jab = Math.max(0, Math.sin(t * 8)) ** 2
  return nudge(p, {
    turn: [0.5, 0, 0],
    neck: [1.45 + 0.25 * jab, 0, 0],
    crest: [2.1 + 0.25 * jab, 0, 0],
    head: [1.1 + 0.2 * jab, 0, 0],
    tail: [-0.2, 0, 0],
  })
}
const coats = [
  [0x8a4a26, 0xb97a3a],
  [0xc9bfa8, 0xe0d8c4],
  [0x3a3436, 0x8a5a2e],
  [0x6b5a48, 0xa8926a],
] as const
export function hen(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const [coat, neck] = coats[Math.floor(q(21) * 4)]!
  const {
    built: b,
    dress,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts,
    size: (s.size ?? 1) * (0.5 + q(17) * 0.08),
    dress: { hair: coat, cloth: neck },
    stand,
    amp: { rise: 1.2, pitch: 0.3, flex: 0, nod: 0 },
    moods,
    habit: (p, o) => {
      // 一歩ごとに頭を前へ突き出し、体が追いつくまで止める。
      const u = (o.m.phase / TAU) * 2,
        f = u - Math.floor(u)
      const thrust = (f < 0.3 ? f / 0.3 : 1 - (f - 0.3) / 0.7) - 0.5
      return nudge(p, {
        at: [0, 0.03 * Math.sin(o.m.phase) * o.go, 0],
        turn: [0, 0.1 * Math.sin(o.m.phase) * o.go, 0],
        neck: [0.6 * thrust * o.go, 0, 0],
        crest: [0.35 * thrust * o.go, 0, 0],
      })
    },
    moves: {},
    fall: { fore: 0.1, hind: 0.1, reach: 0.3, still: true },
    turning: 14,
  })
  // 逃げるときは、飛べない翼を激しく打つ。
  if (live && (s.mind === 'flee' || (s.aloft ?? 0) > 0.05 || (s.hurt ?? 9) < 0.5))
    for (const e of [-1, 1])
      unfold(out, b.chest, wing, flap(mood.t * 38 + (e > 0 ? 0.4 : 0), 0.9), e, dress)
  else
    for (const j of [0, 1] as const)
      out.put(folded[j](), pinned(b.chest, [0.1, (j ? 1 : -1) * 0.13, 0.01]), dress)
  return spots(b, [0.1, 0, 0])
}
