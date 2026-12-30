import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { cloth, hair, pit, tint } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { at, bone as shaft, type Vec } from '../core/rig.ts'
import { ball, carved, join, limb, mottle, swell, within, type Ink } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast/life.ts'
import { drift, nudge, posed, struck, type Stance } from './beast/pose.ts'
import { dangle, homes, spots, type Parts, type Rig } from './beast/rig.ts'
import { both, coat, hull, lock, part } from './beast/shape.ts'
import { houndLegs, houndRig, houndTrunk } from './beast/hound.ts'
import { houndMoves } from './hound.ts'

// 村に残された、生きた番犬。白い胸と脚、立った耳、巻いた尾で、痩せた猟犬と分ける。
// 綱の端は form.tieX, form.tieY（世界座標）。省くと、初めて見た場所の後ろに杭を打つ。
const unit = 1 / 52
const rig: Rig = {
  ...houndRig,
  tall: 0.54,
  half: 0.13,
  skull: 1.3,
  tail: [-0.16, 0, 0.05],
  tails: [0.12, 0.11, 0.1],
  tread: { ...houndRig.tread, cycles: [0.85, 1.25, 2.3], home: homes(0.23, 0.095, -0.28, 0.095) },
}
const fur = (seed: number, dark = 0) => coat({ ink: (v) => hair(v), seed, dark, rough: 0.24 })
const pale = (seed: number) => coat({ ink: (v) => cloth(v), seed, rough: 0.2 })
const two =
  (seed: number, white: (x: number, y: number, z: number) => boolean): Ink =>
  (x, y, z, d) =>
    (white(x, y, z) ? pale(seed) : fur(seed))(x, y, z, d)
const skull = join(
  0.03,
  ball(-0.005, 0, 0.012, 0.076, 0.07, 0.062),
  limb(0.05, 0, 0, 0.135, 0, -0.012, 0.04, 0.031),
)
const eyes = [1, -1].map((v) => ball(0.066, 0.036 * v, 0.024, 0.016, 0.016, 0.017))
const key = 'dog'
// 杭につながれた綱の一節。
const rope = lock(
  `${key}/rope`,
  1 / 48,
  0.2,
  0.017,
  (x, y, z) => tint(0xa88d58, Math.floor((z + y * 1.5) * 34) % 2 ? 1.25 : 0.72),
  4,
  0.0165,
  0.02,
)
const trunk = houndTrunk(1.16)
const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.12, -0.16, -0.24],
      [0.4, 0.16, 0.18],
    ],
    () => [
      {
        field: join(0.03, trunk.chest, ball(0.26, 0, -0.06, 0.1, 0.085, 0.11)),
        ink: two(
          3,
          (x, y, z) => z < -0.075 - (x < 0.15 ? 0.03 : 0) || x > 0.27 + z * 0.4 + Math.abs(y) * 0.3,
        ),
      },
    ],
  ),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.26, -0.12, -0.14],
      [0.08, 0.12, 0.13],
    ],
    () => [{ field: swell(trunk.loin, 0.008), ink: fur(5) }],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.26, -0.14, -0.15],
      [0.1, 0.14, 0.13],
    ],
    () => [{ field: swell(trunk.pelvis, 0.006), ink: fur(6) }],
  ),
  necks: [
    part(
      `${key}/neck0`,
      unit,
      [
        [-0.08, -0.13, -0.14],
        [0.22, 0.13, 0.13],
      ],
      () => [
        {
          field: hull([
            [-0.05, 0.1, 0.08, -0.015],
            [0.08, 0.085, 0.072],
            [0.17, 0.07, 0.062],
          ]),
          ink: two(7, (_x, _y, z) => z < -0.03),
        },
        {
          field: within(
            hull([
              [0.05, 0.1, 0.088],
              [0.12, 0.096, 0.084],
            ]),
            (x) => Math.abs(x - 0.09) - 0.02,
          ),
          ink: tint(0x7a2f22, 1.2, 3),
        },
      ],
    ),
    part(
      `${key}/neck1`,
      unit,
      [
        [-0.06, -0.1, -0.1],
        [0.19, 0.1, 0.1],
      ],
      () => [
        {
          field: hull([
            [-0.04, 0.068, 0.062],
            [0.15, 0.058, 0.055, 0.005],
          ]),
          ink: two(8, (_x, _y, z) => z < -0.02),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.1, -0.1, -0.09],
      [0.2, 0.1, 0.1],
    ],
    () => [
      { field: ball(0.167, 0, 0.004, 0.018, 0.017, 0.016), ink: tint(0x1a1518, 1, 5) },
      {
        field: carved(skull, ...eyes),
        ink: two(9, (x, y, z) => x > 0.085 || z < -0.02 || Math.abs(y) < 0.012),
      },
      { field: within(join(0, ...eyes), swell(skull, -0.003)), ink: pit },
    ],
  ),
  jaw: [
    part(
      `${key}/jaw`,
      unit,
      [
        [-0.03, -0.06, -0.05],
        [0.17, 0.06, 0.06],
      ],
      () => [
        { field: join(0.02, limb(0, 0, -0.008, 0.1, 0, -0.01, 0.028, 0.019)), ink: pale(4) },
        { field: limb(0.03, 0, 0.012, 0.115, 0, 0.008, 0.016), ink: tint(0xa84a48, 1.1, 4) },
      ],
    ),
    [0.03, 0, -0.03],
  ],
  ...houndLegs(key, (name, side) =>
    two(11 + side, (_x, _y, z) => name === 'cannon' || (name === 'lower' && z < -0.07)),
  ),
  tails: [0.034, 0.042, 0.034].map((r, i) =>
    part(
      `${key}/tail${i}`,
      unit,
      [
        [-0.05, -0.07, -0.07],
        [0.18, 0.07, 0.07],
      ],
      () => [
        {
          field: limb(0, 0, 0, 0.11, 0, 0, r, r * (i < 2 ? 1.1 : 0.5)),
          ink: i < 2 ? fur(12, 0.05) : pale(12),
        },
      ],
    ),
  ),
}
const ear = both(
  'dog/ear',
  unit,
  [
    [-0.06, -0.05, -0.12],
    [0.06, 0.05, 0.03],
  ],
  () => [
    {
      field: (x, y, z) =>
        Math.max(Math.abs(x) - 0.036 - z * 0.32, z - 0.01, -0.1 - z, Math.abs(y) - 0.0145),
      ink: fur(3, 0.2),
    },
  ],
)
const peg = part(
  'dog/peg',
  1 / 48,
  [
    [-0.06, -0.06, -0.02],
    [0.06, 0.06, 0.4],
  ],
  () => [
    {
      field: limb(0, 0, 0, 0.025, 0, 0.34, 0.032, 0.028),
      ink: (x, y, z) => tint(0x5a4430, z > 0.31 ? 1.5 : 0.8 + mottle(x, y, z * 0.2, 40, 2) * 0.5),
    },
    {
      field: within(ball(0.02, 0, 0.26, 0.045), (_x, _y, z) => Math.abs(z - 0.26) - 0.02),
      ink: tint(0xa88d58, 1),
    },
  ],
)
const stand = standing(rig, [-0.72, 0, 0], [-0.62, 0, 0], [0.08, 0, 0], [-0.75, 0, -0.55], {
  waist: [-0.1, 0, 0],
})
const sit = (p: Stance): Stance =>
  posed(p, {
    at: [-0.07, 0, 0.47],
    turn: [-0.72, 0, 0],
    waist: [-0.35, 0, 0],
    feet: [p.feet[0], p.feet[1], [-0.1, -0.13, 0], [-0.1, 0.13, 0]],
    loose: [0, 0, 1, 1],
    tail: [0.35, p.tail[1], -0.2],
  })
const lie = (p: Stance): Stance =>
  posed(p, {
    at: [0, 0, 0.2],
    turn: [-0.1, 0.12, 0],
    waist: [-0.2, 0.25, 0.25],
    neck: [-0.3, 0, 0.1],
    crest: [0.1, 0, 0.2],
    head: [0.15, 0, 0.2],
    feet: [
      [0.44, -0.1, 0],
      [0.42, 0.1, 0],
      [-0.08, -0.17, 0],
      [-0.12, 0.2, 0],
    ],
    loose: [1, 1, 1, 1],
    tail: [0.5, 0.5, 0.1],
  })
const wag = (p: Stance, { t }: Mood, k: number) =>
  nudge(p, {
    tail: [0, 0.65 * Math.sin(t * 11) * k, 0],
    waist: [0, 0, 0.09 * Math.sin(t * 11 + 1) * k],
  })
const pant = (p: Stance, { t }: Mood) =>
  nudge(p, { jaw: 0.3 + 0.06 * Math.sin(t * 17), head: [0.02 * Math.sin(t * 17), 0, 0] })
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) => {
    // 長い間は座り、時々首を傾げる。
    const seated = Math.sin(o.t * 0.4 + o.seed) > -0.4
    const tilt = Math.sin(o.t * 0.9 + o.seed) > 0.6 ? 0.35 : 0
    const q = drift(o.k, 'sit', seated ? 1 : 0, 5, o.m.dt)
    const roll = drift(o.k, 'tilt', tilt, 9, o.m.dt)
    return pant(
      wag(nudge(posed(p, sit(p), q), { head: [0, roll, 0.3 * Math.sin(o.t * 0.7)] }), o, 0.8),
      o,
    )
  },
  rest: (p, o) => nudge(lie(p), { neck: [0.02 * Math.sin(o.t * 2), 0, 0] }),
  wary: (p, o) =>
    nudge(p, {
      at: [-0.03, 0, -0.04],
      neck: [0.45, 0, 0],
      crest: [0.6, 0, 0],
      head: [0.05, 0, 0.02 * Math.sin(o.t * 40)],
      tail: [0.2, 0, 0.3],
      jaw: 0.1,
    }),
  notice: (p) => nudge(p, { neck: [-0.1, 0, 0], tail: [-0.2, 0, 0] }),
  chase: (p) =>
    nudge(p, { at: [0.05, 0, 0], turn: [-0.12, 0, 0], neck: [0.25, 0, 0], crest: [0.3, 0, 0] }),
  // 尾を腹の下へ巻き、腰を落とす。
  flee: (p, o) =>
    nudge(posed(p, { tail: [1.5, 0, 0.7] }), {
      at: [-0.04, 0, -0.1],
      waist: [-0.35, 0, 0],
      neck: [0.7, 0, 0],
      crest: [0.8, 0, 0],
      head: [0.25, 0, 0.03 * Math.sin(o.t * 50)],
    }),
}
const moves: Nature['moves'] = {
  bite: houndMoves['bite']!,
  // 吠えるたびに前脚が浮き、頭が前へ出る。
  bark: (p, o) => {
    const { act } = o
    const u = ((act.t - (o.s.act?.wind ?? 0)) / 0.27) % 1
    const burst = act.h > 0 && u >= 0 ? Math.exp(-u * 5) * Math.min(1, u * 12) : 0
    const braced = nudge(p, {
      at: [-0.04, 0, -0.05],
      turn: [-0.08, 0, 0],
      neck: [0.1, 0, 0],
      crest: [0.25, 0, 0],
      head: [0.1, 0, 0],
    })
    return struck(
      p,
      act,
      braced,
      nudge(braced, {
        at: [0.06 * burst, 0, 0.05 * burst],
        turn: [-0.14 * burst, 0, 0],
        neck: [-0.3 * burst, 0, 0],
        crest: [-0.5 * burst, 0, 0],
        head: [-0.4 * burst, 0, 0],
        jaw: 1.6 * burst,
      }),
    )
  },
}
const coats = [0x8a5a34, 0x3b3434, 0xa58a62, 0x6b4a38]
export function dog(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const {
    built: b,
    dress,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts,
    size: (s.size ?? 1) * (0.92 + q(17) * 0.16),
    dress: { hair: coats[Math.floor(q(21) * 4)]!, cloth: 0xd6cab4, skin: 0xb59a86 },
    stand,
    dash: {
      neck: [-0.3, 0, 0],
      crest: [-0.15, 0, 0],
      head: [0.05, 0, 0],
      tail: [0, 0, -0.1],
      jaw: 0.3,
    },
    amp: { flex: 0.5, nod: 0.1 },
    moods,
    moves,
    fall: { fore: 0.2, hind: 0.28, reach: 0.55, still: true },
  })
  const { k } = mood
  const back = drift(k, 'ears', s.mind === 'flee' || !live ? 1 : 0, 6, m.dt)
  const flick = 0.5 * mood.tic
  for (const j of [0, 1] as const) {
    const y = j ? 1 : -1
    // 耳は上へ立つので、垂れる向きの逆を付け根から先へ向ける。
    out.put(
      ear[j](),
      dangle(
        k,
        `ear${j}`,
        m,
        b.head,
        [-0.018, 0.042 * y, 0.045],
        [-0.2 - back - flick * j, 0.35 * y, 1 - back * 0.7],
        back * 0.2,
        0.1,
        200,
        0.5,
      ),
      dress,
    )
  }
  tether(out, b.necks[0]!, s, k, dress)
  return spots(b, [0.1, 0, 0])
}
function tether(out: Volumes, neck: number[], s: Subject, k: Mood['k'], dress: object) {
  const v = k.values
  const x =
      s.form?.['tieX'] ??
      (v['tieX'] ??= s.x - Math.cos(s.facing) * 0.75 + Math.sin(s.facing) * 0.3),
    y =
      s.form?.['tieY'] ?? (v['tieY'] ??= s.y - Math.sin(s.facing) * 0.75 - Math.cos(s.facing) * 0.3)
  const from = at(neck, [0.09, 0, -0.09]),
    to: Vec = [x, y, s.z + 0.26]
  const far = Math.hypot(to[0] - from[0], to[1] - from[1])
  if (far > 6) return
  out.put(peg(), [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, s.z], dress)
  // 余った綱は地面に着くまでたるみ、張るほどまっすぐになる。
  const n = clamp(Math.ceil(far / 0.18), 4, 30),
    slack = clamp(1 - far / 2.6)
  const spot = (i: number): Vec => {
    const u = i / n
    const line = from[2] + (to[2] - from[2]) * u
    return [
      from[0] + (to[0] - from[0]) * u + 0.16 * slack * Math.sin(u * Math.PI) * Math.sin(u * 5),
      from[1] + (to[1] - from[1]) * u + 0.16 * slack * Math.sin(u * Math.PI),
      Math.max(s.z + 0.02, line - 1.6 * slack * Math.sin(u * Math.PI) ** 0.7),
    ]
  }
  let a = spot(0)
  for (let i = 1; i <= n; i++) {
    const b = spot(i)
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    for (let j = 0; j * 0.17 < long - 0.02; j++) {
      const q = (j * 0.17) / long
      out.put(
        rope(),
        shaft(
          [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q],
          b,
          [1, 0, 0.2],
        ),
        dress,
      )
    }
    a = b
  }
}
