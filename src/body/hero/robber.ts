import { swung } from '../core/drape.ts'
import { once } from '../core/carvings.ts'
import type { Bobs, Piece } from '../core/figure.ts'
import { blood, flesh, grain, tint } from '../core/ink.ts'
import { chain, frame, type Frame, type Vec } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Volume } from '../core/volume.ts'
import { bare, bones, figure, type Form, type Outfit } from './common.ts'

// 墓荒らし。くすんだ紫の布、黒いつば広の帽子、盗品の袋、琥珀色の瓶で、ほかの3人と見分ける。
const plum = (v: number) => tint(0x35222f, v, 1)
const ochre = (v: number) => tint(0x5b4322, v, 1)
const hide = (v: number) => tint(0x211b24, v, 1)
const gold = (v: number) => tint(0x7a5a26, v, 3)
const hair = (v: number) => tint(0x2a2230, v, 2)

const front = (x: number, y: number) =>
  x > 0 ? 0.312 - Math.max(0, 0.035 - Math.abs(y)) * 0.8 : 0.24
const low = (x: number, y: number) => (x > 0 ? 0.165 - Math.abs(y) * 0.5 : 0.1)
const buckles = [-0.005, 0.045, 0.095]
function torso(b: Form): Volume {
  const body = figure(b)
  const bodice = within(swell(body, 0.014), (x, y, z) => Math.max(z - front(x, y), low(x, y) - z))
  // 腰を締める幅広の革帯。前の左右に留め具を並べる。
  const cinch = within(swell(body, 0.015), (_x, y, z) =>
    Math.max(z - 0.115 + Math.abs(y) * 0.2, -0.09 - z),
  )
  return sculpt(
    grain,
    [-0.27, -0.29, -0.13],
    [0.31, 0.29, 0.47],
    [
      ...bare(b, body, 2, 5),
      {
        field: bodice,
        ink: (x, y, z) => {
          if (z > front(x, y) - 0.021) return hide(0.9)
          // 脇を暗くして、胴を細く見せる。
          if (Math.abs(y) > 0.082 + Math.max(0, z - 0.2) * 0.35) return hide(1.1)
          if (z < low(x, y) + 0.02) return hide(1.3)
          return plum((x > 0 ? 1.7 : 1.25) * (0.9 + mottle(x, y, z, 11, 3) * 0.25))
        },
      },
      {
        field: cinch,
        ink: (x, y, z) => {
          if (z > 0.09 - Math.abs(y) * 0.2) return gold(0.9)
          if (x > 0.02 && Math.abs(Math.abs(y) - 0.036) < 0.013)
            return buckles.some((h) => Math.abs(z + 0.045 - h) < 0.0105) ? gold(1.5) : hide(0.8)
          return hide(Math.abs(y) > 0.075 ? 0.9 : 1.6)
        },
      },
      // 袋を背負う革紐。両肩から脇へ回す。
      {
        field: within(swell(body, 0.024), (x, y, z) =>
          Math.max(Math.abs(Math.abs(y) - 0.108 * b.shoulder) - 0.017, 0.2 - z, x > 0.11 ? 1 : -1),
        ),
        ink: hide(1.9),
      },
      // 墓から盗んだ首飾りを重ねて掛ける。
      {
        field: join(
          0,
          limb(0.06, 0.075, 0.375, 0.108, 0.02, 0.31, 0.013),
          limb(0.06, -0.075, 0.375, 0.108, -0.02, 0.31, 0.013),
          limb(0.108, 0.02, 0.31, 0.108, -0.02, 0.31, 0.013),
        ),
        ink: (_x, y) => gold(Math.floor((y + 1) / 0.021) % 2 ? 1.35 : 0.8),
      },
      { field: ball(0.128, 0, 0.287, 0.018, 0.02, 0.026), ink: blood },
    ],
  )
}

const ring = (b: Form, grow: number) =>
  lathe([
    [-0.75, 0.2 + grow, 0.19 * b.hip + grow],
    [-0.17, 0.12 + grow, 0.163 * b.hip + grow],
    [-0.08, 0.116 + grow, 0.158 * b.hip + grow],
    [0.03, 0.093 + grow, 0.12 * b.waist + grow],
    [0.12, 0.09 * b.depth + grow, 0.114 * b.waist + grow],
  ])
const slung = (y: number) => -0.03 + y * 0.2
function skirt(b: Form): Volume {
  const hips = within(
    join(0.06, ring(b, -0.004), ball(-0.05, 0, -0.09, 0.092, 0.14 * b.hip, 0.09)),
    (_x, _y, z) => Math.max(-0.17 - z, z - 0.12),
  )
  return sculpt(
    grain,
    [-0.26, -0.27, -0.24],
    [0.24, 0.27, 0.13],
    [
      { field: swell(hips, 0.004), ink: (_x, _y, z) => hide(z > 0.035 ? 1.5 : 1.15) },
      // 盗んだ硬貨を縫い付けた、斜めの帯。
      {
        field: within(ring(b, 0.024), (_x, y, z) => Math.abs(z - slung(y)) - 0.026),
        ink: (x, y, z) =>
          z < slung(y) - 0.002 && Math.floor((Math.atan2(y, x) + 4) / 0.2) % 2
            ? gold(1.7)
            : ochre(1.1),
      },
      // 左の腰に下げた小さな革袋。
      { field: ball(0.06, -0.17, -0.09, 0.05, 0.042, 0.055), ink: hide(2.1) },
      { field: ball(0.06, -0.17, -0.045, 0.032, 0.03, 0.012), ink: gold(1.2) },
    ],
  )
}

const hem = (x: number, y: number) => -0.66 + mottle(x, y, 0, 24, 5) * 0.09 - x * 0.7
// 左だけに下げた長い布。裏の黄土色を縁に見せる。
const coat = (b: Form) =>
  once('robber-coat', () => {
    return sculpt(
      grain,
      [-0.32, -0.34, -0.74],
      [0.16, 0.14, 0.02],
      [
        {
          field: within(carved(ring(b, 0.05), ring(b, -0.02)), (x, y, z) =>
            Math.max(
              x - 0.02 + z * 0.12,
              y - 0.06,
              z,
              hem(x, y) - z,
              // 後ろの中央から左へ巻く。
              x + y * 0.9 - 0.03,
            ),
          ),
          ink: (x, y, z) => {
            if (x + y * 0.9 > 0.004 || y > 0.034 || z < hem(x, y) + 0.03) return ochre(1.2)
            return plum(
              Math.sin(Math.atan2(y, x) * 11) > 0.45
                ? 0.85
                : 1.55 * (0.9 + mottle(x, y, z, 9, 8) * 0.2),
            )
          },
        },
      ],
    )
  })
// 右の腰に結んだ帯の端。
const sash = () =>
  once('robber-sash', () =>
    sculpt(
      grain,
      [-0.07, -0.06, -0.42],
      [0.09, 0.07, 0.06],
      [
        { field: ball(0, 0, 0, 0.04, 0.036, 0.036), ink: ochre(1.5) },
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(y - 0.01) - 0.0125,
              Math.abs(x) - 0.024 + z * 0.09,
              z,
              -0.36 + Math.abs(x) * 0.9 + mottle(x, 0, 0, 40, 2) * 0.03 - z,
            ),
          ink: (x, _y, z) => (z < -0.29 ? plum(1.6) : ochre(Math.sin(x * 90) > 0.3 ? 0.9 : 1.35)),
        },
      ],
    ),
  )
// 腰に下げた神の血の瓶。
const vial = () =>
  once('robber-vial', () =>
    sculpt(
      grain,
      [-0.05, -0.05, -0.2],
      [0.05, 0.05, 0.04],
      [
        { field: limb(0, 0, 0.02, 0, 0, -0.05, 0.011), ink: hide(2) },
        { field: ball(0, 0, -0.12, 0.036, 0.036, 0.052), ink: blood },
        { field: limb(0, 0, -0.045, 0, 0, -0.07, 0.02), ink: gold(1.2) },
      ],
    ),
  )
function drapes(
  b: Form,
  hips: Frame,
  legs: readonly (readonly [Vec, Vec])[],
  sway: number,
  bobs: Bobs,
  dt: number,
): readonly Piece[] {
  const { fore, back, hang } = swung(hips, legs, bobs, dt)
  const right = chain(hips, frame(0.06, 0.175, -0.01, 0, -Math.min(1.3, fore[1]! * 0.9)))
  const side = chain(hips, frame(0.1, 0.13, -0.05, 0, -Math.min(1.4, fore[1]!)))
  return [
    [coat(b), hang('coat', [-0.12, -0.08, 0], [-0.17, -0.11, -0.6], Math.min(1, back[0]! + sway))],
    [sash(), trail(bobs, 'sash', right, [0, 0, 0], [0, 0, -0.35], dt, 100, 6, 0.9)],
    [vial(), trail(bobs, 'vial', side, [0, 0, 0], [0, 0, -0.14], dt, 160, 5, 0.8)],
  ]
}

function upperArm(b: Form, side: number): Volume {
  const n = bones.upper
  const arm = join(
    0.03,
    limb(0, 0, 0, 0, 0, -n, 0.047 * b.limb, 0.037 * b.limb),
    ball(0, 0.008 * side, -0.035, 0.05 * b.limb, 0.05 * b.limb, 0.06),
    ball(0.012, 0, -0.15, 0.039 * b.limb, 0.039 * b.limb, 0.07),
  )
  const layers: Layer[] = bare(b, arm, side < 0 ? 1 : 2, 8 + side)
  // 左だけに、肩から外した袖を残す。
  if (side < 0)
    layers.push({
      field: within(
        join(0.02, swell(arm, 0.02), limb(0, 0, -0.12, 0, 0, -n, 0.06, 0.066)),
        (x, y, z) => z + 0.085 + mottle(x, y, 0, 20, 3) * 0.02,
      ),
      ink: (x, y, z) =>
        z > -0.125 ? hide(1.1) : plum(Math.sin(Math.atan2(y, x) * 7) > 0.4 ? 0.95 : 1.65),
    })
  else
    layers.push({
      field: within(
        swell(arm, 0.014),
        (_x, _y, z) => Math.min(Math.abs(z + 0.1), Math.abs(z + 0.145)) - 0.0105,
      ),
      ink: gold(1.5),
    })
  return sculpt(grain, [-0.13, -0.15, -n - 0.07], [0.13, 0.15, 0.12], layers)
}
// 指を出した長い手袋。右の手首には盗んだ腕輪を重ねる。
const bracer = (arm: Field, side: number): Layer[] => [
  {
    field: within(swell(arm, 0.013), (_x, _y, z) => Math.max(z + 0.03, -0.235 - z)),
    ink: hide(1.5),
  },
  ...(side > 0
    ? [
        {
          field: within(
            swell(arm, 0.026),
            (_x, _y, z) =>
              Math.min(Math.abs(z + 0.115), Math.abs(z + 0.155), Math.abs(z + 0.195)) - 0.0105,
          ),
          ink: gold(1.6),
        },
      ]
    : [
        {
          field: within(swell(arm, 0.022), (_x, _y, z) => Math.abs(z + 0.17) - 0.03),
          ink: ((_x, y, z) => ochre(Math.sin(z * 190 + y * 30) > 0 ? 1.3 : 0.7)) as Ink,
        },
      ]),
]

function thigh(b: Form): Volume {
  const n = bones.thigh
  const cuff = (x: number) => -n * 0.62 + x * 0.5
  const leg = join(
    0.04,
    limb(0, 0, 0, 0.004, 0, -n, 0.087 * (0.5 + 0.5 * b.hip), 0.051),
    ball(0.008, 0, -0.13, 0.091, 0.088, 0.15),
  )
  return sculpt(
    grain,
    [-0.13, -0.13, -n - 0.06],
    [0.13, 0.13, 0.1],
    [
      {
        field: leg,
        ink: (x, y, z, d) => (z > -0.03 + Math.min(0, x) * 1.3 ? hide(1.15) : flesh(x, y, z, d)),
      },
      // 腿まであるブーツ。折り返しに紫の裏地を見せる。
      { field: within(swell(leg, 0.012), (x, _y, z) => z - cuff(x)), ink: hide(1.3) },
      {
        field: within(swell(leg, 0.024), (x, _y, z) => Math.abs(z - cuff(x) + 0.035) - 0.035),
        ink: (x, _y, z) => (z < cuff(x) - 0.052 ? ochre(1.1) : plum(1.6)),
      },
    ],
  )
}
function shin(b: Form): Volume {
  const n = bones.shin
  const leg = join(
    0.03,
    limb(0.004, 0, 0, -0.012, 0, -n, 0.044 * b.limb, 0.027),
    ball(-0.02, 0, -0.13, 0.039, 0.041, 0.11),
  )
  return sculpt(
    grain,
    [-0.11, -0.1, -n - 0.04],
    [0.11, 0.1, 0.09],
    [
      {
        field: swell(leg, 0.013),
        ink: (x, y, z) =>
          Math.abs(z + 0.06) < 0.0125 || Math.abs(z + n * 0.72) < 0.0125
            ? x > 0.02 && Math.abs(y) < 0.018
              ? gold(1.6)
              : hide(2.2)
            : hide(1.25 + mottle(x, y, z, 11, 4) * 0.2),
      },
    ],
  )
}
function foot(_b: Form): Volume {
  const f = join(
    0.03,
    limb(-0.045, 0, -0.035, 0.115, 0, -0.05, 0.034, 0.022),
    limb(0, 0, 0.03, 0, 0, -0.03, 0.037),
    ball(0.07, 0, -0.045, 0.055, 0.035, 0.024),
  )
  return sculpt(
    grain,
    [-0.11, -0.08, -0.085],
    [0.17, 0.08, 0.1],
    [{ field: swell(f, 0.005), ink: (_x, _y, z) => hide(z < -0.055 ? 0.8 : 1.4) }],
  )
}

// つばは広く、縁へ向けて垂らし、右を深く、左を浅くする。
const reach = (x: number, y: number) => Math.hypot(x + 0.03, y * 0.95)
const brim = (x: number, y: number) =>
  0.268 +
  x * 0.2 -
  y * 0.16 -
  Math.max(0, reach(x, y) - 0.1) ** 2 * 3 +
  Math.sin(Math.atan2(y, x) * 3) * 0.008
function crown(skull: Field): Layer[] {
  const bob = within(
    join(0.02, swell(skull, 0.022), ball(-0.03, 0, 0.13, 0.1, 0.108, 0.1)),
    // 右を長く、左を短く斜めに切った髪。顔の前は空ける。
    (x, y, z) => Math.max(0.085 - y * 0.35 - z, x - 0.045 - Math.max(0, Math.abs(y) - 0.058) * 1.6),
  )
  return [
    { field: bob, ink: (x, y, z) => hair(Math.sin(Math.atan2(y, x) * 13 + z * 9) > 0.3 ? 2.1 : 1) },
    {
      field: within(swell(skull, 0.004), (x, y, z) =>
        Math.max(0.03 - x, Math.abs(z - 0.186 + Math.abs(y) * 0.1) - 0.013),
      ),
      ink: hide(0.8),
    },
    // 墓の臭いを避けて、鼻から下を覆う襟巻き。
    {
      field: join(
        0.02,
        within(swell(skull, 0.02), (x, y, z) => Math.max(z - 0.158 + Math.abs(y) * 0.12, -x)),
        lathe([
          [-0.03, 0.105, 0.115],
          [0.03, 0.098, 0.1],
          [0.09, 0.07, 0.075],
        ]),
      ),
      ink: (x, y, z) => plum(Math.sin(z * 95 + x * 22 + Math.abs(y) * 26) > 0.35 ? 0.6 : 1.1),
    },
    {
      field: (x, y, z) =>
        Math.max(
          Math.abs(z - brim(x, y)) * 0.8 - 0.0135,
          reach(x, y) - 0.235 + Math.max(0, x) * 0.22,
        ),
      ink: (x, y, z) =>
        reach(x, y) > 0.212 - Math.max(0, x) * 0.22
          ? hide(2.3)
          : z < brim(x, y) - 0.002
            ? hide(0.6)
            : hide(1.35 * (0.85 + mottle(x, y, 0, 13, 4) * 0.3)),
    },
    {
      field: join(
        0.025,
        limb(-0.012, 0, 0.27, -0.035, 0, 0.335, 0.096, 0.078),
        ball(-0.075, 0.015, 0.352, 0.06, 0.05, 0.04),
      ),
      ink: (x, y, z) =>
        z < brim(x, y) + 0.044
          ? gold(Math.floor((Math.atan2(y, x) + 4) / 0.3) % 2 ? 1.5 : 0.8)
          : hide(1.5 * (0.85 + mottle(x, y, z, 12, 4) * 0.3)),
    },
    { field: ball(0.088, 0.012, 0.302, 0.018, 0.022, 0.02), ink: blood },
  ]
}

// 帽子の右へ寝かせる、二枚の烏の羽根。後ろへ流すと、正面から見たときに帽子の先が尖って見える。
const vane =
  (long: number, back: number, wide: number): Field =>
  (x, y, z) => {
    const t = (y - 0.05) / long
    const u = Math.max(0, Math.min(1, t))
    return Math.max(
      -t,
      t - 1,
      Math.abs(z - 0.305 - Math.sin(u * 2.4) * 0.03 + u * u * 0.09) - 0.0125,
      Math.abs(x + 0.02 + u * back) - 0.008 - wide * Math.sin(Math.min(1, u * 1.12) * 2.9),
    )
  }
const plume = () =>
  once('robber-plume', () =>
    sculpt(
      grain,
      [-0.26, 0.03, 0.18],
      [0.06, 0.38, 0.38],
      [
        { field: vane(0.3, 0.16, 0.034), ink: (_x, y) => tint(0x3a3a42, y > 0.26 ? 2 : 1, 3) },
        { field: vane(0.22, 0.05, 0.03), ink: (_x, y) => tint(0x3a3a42, y > 0.19 ? 1.6 : 0.8, 3) },
      ],
    ),
  )
// 襟巻きの端。後ろへ長く垂らす。
const scarves = [
  { from: [-0.08, 0.03, 0.03], to: [-0.2, 0.1, -0.4], pull: 70 },
  { from: [-0.08, -0.03, 0.02], to: [-0.18, -0.09, -0.26], pull: 100 },
] as const satisfies readonly { from: Vec; to: Vec; pull: number }[]
const scarf = (n: number) =>
  once('robber-scarf' + n, () => {
    const { from, to } = scarves[n]!
    const [lo, hi] = [Math.min(from[1], to[1]) - 0.07, Math.max(from[1], to[1]) + 0.07]
    return sculpt(
      grain,
      [to[0] - 0.05, lo, to[2] - 0.05],
      [from[0] + 0.05, hi, from[2] + 0.04],
      [
        {
          field: (x, y, z) => {
            const t = (from[2] - z) / (from[2] - to[2])
            const c = from[1] + (to[1] - from[1]) * t,
              d = from[0] + (to[0] - from[0]) * t
            return Math.max(
              -t,
              t - 1 + mottle(0, y, 0, 40, n) * 0.1,
              Math.abs(x - d) - 0.0125,
              Math.abs(y - c) - 0.034 - t * 0.012,
            )
          },
          ink: (_x, y, z) => {
            const t = (from[2] - z) / (from[2] - to[2])
            if (t > 0.78 && t < 0.86) return gold(1.3)
            return plum(Math.sin(y * 110) > 0.4 ? 0.8 : 1.35)
          },
        },
      ],
    )
  })
function tail(head: Frame, bobs: Bobs, dt: number): readonly Piece[] {
  return [
    [
      plume(),
      trail(bobs, 'plume', head, [-0.02, 0.06, 0.3], [-0.16, 0.34, 0.24], dt, 190, 7, 0.35),
    ],
    ...scarves.map(
      ({ from, to, pull }, n) =>
        [scarf(n), trail(bobs, 'scarf' + n, head, from, to, dt, pull, 5, 1.2)] as const,
    ),
  ]
}

export const robber: Outfit = {
  key: 'robber',
  form: { shoulder: 0.82, depth: 0.88, waist: 0.83, hip: 1.08, limb: 0.9 },
  size: 0.936,
  torso,
  skirt,
  upperArm,
  bracer,
  thigh,
  shin,
  foot,
  crown,
  drapes,
  tail,
}
