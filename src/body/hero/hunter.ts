import { swung } from '../core/drape.ts'
import { once } from '../core/carvings.ts'
import type { Bobs, Piece } from '../core/figure.ts'
import { flesh, fur, grain, tint } from '../core/ink.ts'
import { chain, frame, type Frame, type Vec } from '../core/rig.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  within,
  type Field,
  type Layer,
} from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Volume } from '../core/volume.ts'
import { bare, bones, figure, type Form, type Outfit } from './common.ts'

// 狩人。獣の毛皮、骨、青緑の布、金の三つ編みで、騎士と処刑人から見分ける。
const teal = (v: number) => tint(0x14443f, v, 1)
const hide = (v: number) => tint(0x2b201b, v, 1)
// 灰がかった淡い金髪。金具の金と混ざらないようにする。
const straw = (v: number) => tint(0x8b7852, v, 1)
const bone = (v: number) => tint(0x8f836b, v, 1)
const gold = (v: number) => tint(0x7a5a26, v, 2)
const front = (x: number, y: number) =>
  x > 0 ? 0.305 - Math.max(0, 0.03 - Math.abs(y)) * 0.7 : 0.25
// 胴着の裾。前は腹を三角に開け、脇は帯まで下ろして腰を細く見せる。
const waistline = (x: number, y: number) =>
  x > 0 ? 0.125 - Math.max(0, Math.abs(y) - 0.012) * 2.1 : -0.06
function torso(b: Form): Volume {
  const body = figure(b)
  const bodice = within(swell(body, 0.013), (x, y, z) =>
    Math.max(z - front(x, y), waistline(x, y) - z),
  )
  // 矢筒の革紐は背だけに見せ、前は胴着の面を残す。
  const strap = within(swell(body, 0.026), (x, y, z) =>
    Math.max(Math.abs(z - 0.245 - y * 1.25) - 0.022, z - 0.36, x),
  )
  const collar = within(
    lathe([
      [0.29, 0.155, 0.19],
      [0.37, 0.125, 0.15],
      [0.45, 0.08, 0.082],
    ]),
    (x, y, z) =>
      Math.max(
        0.345 + Math.max(0, x) * 0.55 - Math.max(0, -x) * 0.4 - z + mottle(x, y, 0, 30, 3) * 0.03,
        (x - 0.045) * 0.8 - Math.max(0, Math.abs(y) - 0.055),
      ),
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
          if (z > front(x, y) - 0.021) return gold(1)
          if (x > 0 && z < waistline(x, y) + 0.034) return gold(0.8)
          // 脇は暗い革で絞る。
          if (Math.abs(y) > 0.103 - Math.max(0, 0.16 - z) * 0.14 && z < 0.23) return hide(1.2)
          if (x > 0 && Math.abs(y) < 0.0105)
            return Math.floor((z + 1) / 0.03) % 2 ? bone(1) : hide(0.8)
          return teal((x > 0 ? 1.3 : 1) * (0.9 + mottle(x, y, z, 11, 3) * 0.25))
        },
      },
      {
        field: join(
          0,
          ...[1, -1].map((s) => limb(0.085, 0.07 * s, 0.295, 0.02, 0.05 * s, 0.41, 0.0149)),
        ),
        ink: hide(1.4),
      },
      { field: strap, ink: hide(1.4) },
      // 牙と神の血の小瓶を通した首飾り。
      {
        field: join(
          0,
          limb(0.075, 0.05, 0.37, 0.108, 0.012, 0.335, 0.012),
          limb(0.075, -0.05, 0.37, 0.108, -0.012, 0.335, 0.012),
        ),
        ink: bone(0.8),
      },
      { field: ball(0.115, 0, 0.318, 0.018, 0.019, 0.026), ink: tint(0xb0641a, 1.5, 6) },
      { field: collar, ink: fur(1.15, 5) },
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
const slung = (y: number) => -0.012 - y * 0.16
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
      {
        field: hips,
        ink: (x, y, z, d) =>
          z > slung(y) || (Math.abs(y) > 0.1 && x > -0.05 && z < -0.09 + Math.max(0, x) * 0.2)
            ? flesh(x, y, z, d)
            : hide(0.9),
      },
      {
        field: within(ring(b, 0.02), (_x, y, z) => Math.abs(z - slung(y)) - 0.024),
        ink: (_x, y, z) => (z > slung(y) + 0.006 ? gold(0.9) : hide(1.2)),
      },
      { field: slab(0.135, 0.01, -0.015, 0.02, 0.036, 0.04, 0.014), ink: bone(1.3) },
      // 右の腰の物入れ。
      {
        field: slab(0.075, 0.175, -0.07, 0.045, 0.035, 0.05, 0.016),
        ink: (_x, _y, z) => (z > -0.055 ? hide(1.9) : hide(1.3)),
      },
    ],
  )
}

// 前は細い青緑の布、左の腰には毛皮、後ろには獣の尾を下げる。
const panel = (b: Form, back: boolean) =>
  once('hunter-panel' + back, () => {
    const s = back ? -1 : 1
    const wide = (z: number) => (back ? 0.11 : 0.088) + Math.max(0, -z) * 0.03
    const hem = (y: number) =>
      (back ? -0.5 : -0.6) + Math.abs(y + 0.03) * 1.5 + mottle(y, 0, 0, 30, 5) * 0.05
    return sculpt(
      grain,
      back ? [-0.28, -0.2, -0.62] : [0.02, -0.2, -0.64],
      back ? [-0.02, 0.2, 0.02] : [0.28, 0.2, 0.02],
      [
        {
          field: within(carved(ring(b, 0.02), ring(b, -0.02)), (x, y, z) =>
            Math.max(0.03 - x * s, Math.abs(y) - wide(z), z + 0.02, hem(y) - z),
          ),
          ink: (x, y, z) => {
            const a = Math.abs(y)
            if (a > wide(z) - 0.02) return gold(0.85)
            if (z < hem(y) + 0.035) return teal(0.6)
            // 裾の近くの、獣の爪を並べた紋。
            if (!back && z < -0.36 && z > -0.44 && Math.abs(((y + 1) / 0.036) % 1) < 0.36)
              return bone(1.1)
            return teal(1.2 * (0.88 + mottle(x, y, z, 12, 8) * 0.25))
          },
        },
      ],
    )
  })
const ragged = (x: number, y: number) => -0.42 + mottle(x, y, 0, 26, 2) * 0.12 + x * 0.6
const pelt = (b: Form) =>
  once('hunter-pelt', () => {
    return sculpt(
      grain,
      [-0.18, -0.34, -0.56],
      [0.2, -0.05, 0.02],
      [
        {
          field: within(carved(ring(b, 0.055), ring(b, -0.04)), (x, y, z) =>
            Math.max(
              y + 0.065,
              Math.abs(x + 0.04) - 0.085 - Math.max(0, -z) * 0.05,
              z,
              ragged(x, y) - z,
            ),
          ),
          ink: (x, y, z, d) => fur(z < ragged(x, y) + 0.05 ? 0.75 : 1.2, 9)(x, y, z, d),
        },
      ],
    )
  })
const brush = (tip: boolean) =>
  once('hunter-brush' + tip, () =>
    sculpt(
      grain,
      [-0.17, -0.1, -0.4],
      [0.09, 0.1, 0.07],
      [
        {
          field: tip
            ? within(
                limb(0, 0, 0, -0.03, 0, -0.27, 0.058, 0.03),
                (x, y, z) => -0.3 + mottle(x, y, 0, 36, 4) * 0.07 - z,
              )
            : limb(0, 0, 0, -0.05, 0, -0.26, 0.03, 0.056),
          ink: (x, y, z, d) => (tip && z < -0.17 ? bone(1.1) : fur(1.1, 6)(x, y, z, d)),
        },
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
  const behind = Math.min(1.5, Math.max(...back) + sway)
  const hung = chain(hips, frame(-0.13, 0.02, -0.02, 0, 0.35 + behind * 0.6))
  const upper = trail(bobs, 'brush', hung, [0, 0, 0], [-0.05, 0, -0.26], dt, 110, 6, 0.9)
  const lower = trail(
    bobs,
    'brushtip',
    chain(upper, frame(-0.05, 0, -0.26, 0, -0.25)),
    [0, 0, 0],
    [-0.03, 0, -0.27],
    dt,
    65,
    4.5,
    1.1,
  )
  return [
    [
      panel(b, false),
      hang('panel', [0.14, 0, 0], [0.16, 0, -0.5], -Math.min(1.9, Math.max(...fore) - 0.1)),
    ],
    [panel(b, true), hang('rear', [-0.12, 0, 0], [-0.15, 0, -0.42], behind)],
    [
      pelt(b),
      trail(
        bobs,
        'pelt',
        chain(
          hips,
          frame(0, 0, 0, 0, -Math.min(1.5, fore[0]! * 1.05), -Math.min(0.3, 0.06 + fore[0]! * 0.4)),
        ),
        [0, -0.18, 0],
        [0, -0.2, -0.4],
        dt,
        130,
        8,
        0.5,
      ),
    ],
    [brush(false), upper],
    [brush(true), lower],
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
  const layers: Layer[] = [
    {
      field: arm,
      // 右の二の腕に、青緑の染料で線を引く。
      ink: (x, y, z, d) =>
        side > 0 && (Math.abs(z + 0.115) < 0.0105 || Math.abs(z + 0.155) < 0.0105)
          ? teal(1.3)
          : flesh(x, y, z, d),
    },
  ]
  // 弓を持つ左の肩だけ、毛皮の肩当てで守る。
  if (side < 0)
    layers.push(
      {
        field: within(
          join(0.02, ball(0, 0.02 * side, -0.02, 0.092, 0.09, 0.085), swell(arm, 0.02)),
          (x, y, z) => -0.115 + mottle(x, y, 0, 34, 7) * 0.05 - z,
        ),
        ink: fur(1.2, 4),
      },
      {
        field: join(
          0,
          limb(0.045, -0.075, 0.045, 0.06, -0.125, 0.0, 0.017, 0.004),
          limb(0, -0.085, 0.055, 0, -0.14, 0.012, 0.018, 0.004),
          limb(-0.045, -0.075, 0.045, -0.06, -0.125, 0.0, 0.017, 0.004),
        ),
        ink: bone(1),
      },
    )
  return sculpt(grain, [-0.13, -0.17, -n - 0.07], [0.13, 0.15, 0.12], layers)
}
// 左の前腕は弦から守る長い革、右は手首だけに革を巻く。
const bracer = (arm: Field, side: number): Layer[] => [
  {
    field: within(swell(arm, side < 0 ? 0.017 : 0.013), (_x, _y, z) =>
      Math.max(z + (side < 0 ? 0.03 : 0.14), -0.225 - z),
    ),
    ink: (x, _y, z) => {
      if (side > 0) return Math.abs(z + 0.18) < 0.011 ? gold(1) : hide(1.5)
      if (z > -0.052) return gold(1)
      return x > 0 && Math.floor((z + 1) / 0.034) % 2 ? bone(1) : hide(1.4)
    },
  },
]

function thigh(b: Form): Volume {
  const n = bones.thigh
  const cuff = (x: number) => -n * 0.78 + x * 1.1
  const leg = join(
    0.04,
    limb(0, 0, 0, 0.004, 0, -n, 0.087 * (0.5 + 0.5 * b.hip), 0.051),
    ball(0.008, 0, -0.13, 0.091, 0.088, 0.15),
  )
  return sculpt(
    grain,
    [-0.12, -0.12, -n - 0.06],
    [0.12, 0.12, 0.1],
    [
      ...bare(b, leg, 4, 31, (x, y, z, d) => (z > 0 ? hide(0.8) : flesh(x, y, z, d))),
      // 膝の上まで編んだ革。上の縁は前を高く、後ろを低く切る。
      {
        field: within(swell(leg, 0.011), (x, _y, z) => z - cuff(x)),
        ink: (x, _y, z) => (z > cuff(x) - 0.022 ? gold(0.9) : hide(1.15)),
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
        // 革紐を斜めに巻く。
        ink: (x, y, z) =>
          Math.abs((((z + (Math.atan2(y, x) / Math.PI) * 0.045 + 1) / 0.09) % 1) - 0.5) < 0.12
            ? hide(2)
            : hide(1.1 + mottle(x, y, z, 11, 4) * 0.25),
      },
      {
        field: within(swell(leg, 0.036), (x, y, z) =>
          Math.max(z + 0.03, -0.115 + mottle(x, y, 0, 32, 8) * 0.05 - z),
        ),
        ink: fur(1.2, 7),
      },
    ],
  )
}
function foot(_b: Form): Volume {
  const f = join(
    0.03,
    limb(-0.045, 0, -0.035, 0.11, 0, -0.047, 0.035, 0.025),
    limb(0, 0, 0.03, 0, 0, -0.03, 0.037),
    ball(0.07, 0, -0.045, 0.055, 0.035, 0.024),
  )
  return sculpt(
    grain,
    [-0.11, -0.08, -0.085],
    [0.17, 0.08, 0.1],
    [{ field: swell(f, 0.005), ink: (_x, _y, z) => hide(z < -0.055 ? 0.7 : 1.35) }],
  )
}

const brow = (y: number) => 0.238 - Math.abs(y) * 0.3
// 獣の頭骨を額に載せた毛皮の頭巾。目元は青緑の染料で隠し、鼻から下を見せる。
function crown(skull: Field): Layer[] {
  const shell = join(0.025, swell(skull, 0.03), limb(-0.05, 0, 0.2, -0.075, 0, 0.03, 0.085, 0.1))
  return [
    {
      field: within(swell(skull, 0.004), (x, y, z) =>
        Math.max(0.03 - x, Math.abs(z - 0.19 + Math.abs(y) * 0.12) - 0.017),
      ),
      ink: teal(1),
    },
    {
      field: join(
        0.015,
        limb(0.062, 0.058, 0.25, 0.072, 0.078, 0.11, 0.029, 0.02),
        limb(0.062, -0.058, 0.25, 0.072, -0.078, 0.11, 0.029, 0.02),
      ),
      ink: (_x, _y, z) => straw(z * 40 - Math.floor(z * 40) > 0.4 ? 1.25 : 1),
    },
    {
      field: carved(shell, (x, y, z) => Math.max(0.03 - x, z - brow(y), Math.abs(y) - 0.086)),
      ink: fur(1.1, 2),
    },
    // 額に載せた獣の頭骨。眼窩と鼻の穴だけを暗くする。
    {
      field: join(
        0.016,
        ball(0.05, 0, 0.315, 0.062, 0.07, 0.05),
        limb(0.085, 0, 0.3, 0.128, 0, 0.246, 0.042, 0.025),
      ),
      ink: (x, y, z) =>
        Math.hypot(x - 0.095, (Math.abs(y) - 0.047) * 1.1, z - 0.302) < 0.026 ||
        Math.hypot(x - 0.15, Math.abs(y) - 0.011, z - 0.243) < 0.011
          ? tint(0x120c0a, 1)
          : bone(1.25),
    },
    {
      field: join(
        0,
        limb(-0.03, 0.075, 0.27, -0.06, 0.115, 0.335, 0.034, 0.008),
        limb(-0.03, -0.075, 0.27, -0.06, -0.115, 0.335, 0.034, 0.008),
      ),
      ink: fur(0.9, 2),
    },
  ]
}
const branch = (s: number, k: number) => [
  limb(-0.02, 0.04 * s, 0.29, -0.06, 0.1 * s, 0.37 * k, 0.019, 0.017),
  limb(-0.06, 0.1 * s, 0.37 * k, -0.05, 0.17 * s, 0.47 * k, 0.017, 0.006),
  limb(-0.055, 0.085 * s, 0.35 * k, 0.02, 0.115 * s, 0.42 * k, 0.015, 0.005),
  limb(-0.057, 0.13 * s, 0.41 * k, -0.12, 0.15 * s, 0.48 * k, 0.015, 0.005),
]
// 神の血で獣に生えた角。左右の枝の数と長さを変える。
const antlers = () =>
  once('hunter-antlers', () => {
    return sculpt(
      grain,
      [-0.16, -0.22, 0.24],
      [0.06, 0.22, 0.54],
      [
        {
          field: join(0.006, ...branch(1, 1), ...branch(-1, 1.08)),
          ink: (_x, _y, z) => bone(z > 0.42 ? 1.45 : 0.85),
        },
      ],
    )
  })
const root: Vec = [0.03, -0.085, 0.1],
  middle: Vec = [0.1, -0.12, -0.14],
  tip: Vec = [0.13, -0.13, -0.42]
const knot = (h: number) => (((h + 2) / 0.062) % 1) - 0.5
// 左の胸へ垂らす太い三つ編み。編み目は膨らみと影の両方で見せる。
const braid = (low: boolean) =>
  once('hunter-braid' + low, () => {
    const [a, z] = low ? [middle, tip] : [root, middle]
    const [ra, rz] = low ? [0.038, 0.027] : [0.036, 0.04]
    const stem = limb(...a, ...z, ra, rz)
    return sculpt(
      grain,
      [-0.04, -0.21, z[2] - 0.13],
      [0.21, 0.0, a[2] + 0.06],
      [
        {
          field: (x, y, h) => stem(x, y, h) + Math.abs(knot(h)) * 0.018,
          ink: (_x, y, h) => {
            const c = a[1] + ((z[1] - a[1]) * (h - a[2])) / (z[2] - a[2])
            const slant = knot(h + Math.abs(y - c) * 0.9)
            return straw(Math.abs(slant) > 0.36 ? 0.75 : slant > 0 ? 1.35 : 1.15)
          },
        },
        ...(low
          ? [
              { field: ball(tip[0], tip[1], tip[2] + 0.02, 0.034, 0.034, 0.018), ink: teal(1.6) },
              {
                field: within(
                  limb(tip[0], tip[1], tip[2], tip[0] + 0.005, tip[1], tip[2] - 0.09, 0.022, 0.03),
                  (x: number, y: number, h: number) =>
                    tip[2] - 0.085 + mottle(x, y, 0, 40, 3) * 0.05 - h,
                ),
                ink: straw(1.3),
              },
            ]
          : []),
      ],
    )
  })
function tail(head: Frame, bobs: Bobs, dt: number): readonly Piece[] {
  const upper = trail(bobs, 'braid', head, root, middle, dt, 170, 9, 0.6)
  return [
    [antlers(), head],
    [braid(false), upper],
    [braid(true), trail(bobs, 'braidtip', upper, middle, tip, dt, 100, 6, 0.9)],
  ]
}

export const hunter: Outfit = {
  key: 'hunter',
  form: { shoulder: 0.86, depth: 0.88, waist: 0.88, hip: 1.05, limb: 0.92 },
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
