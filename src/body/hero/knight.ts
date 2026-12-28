import { crest } from '../../art/crest.ts'
import { swung } from '../core/drape.ts'
import { once } from '../core/carvings.ts'
import type { Bobs, Piece } from '../core/figure.ts'
import { flesh, grain, hair, tint } from '../core/ink.ts'
import type { Frame, Vec } from '../core/rig.ts'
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
import { bare, bones, type Form, type Outfit } from './common.ts'

const linen = (v: number) => tint(0x756d5d, v)
const wool = (v: number) => tint(0x35363c, v)
const hide = (v: number) => tint(0x40251a, v, 2)
const red = (v: number) => tint(0x45191a, v)
const brass = (v: number) => tint(0x62492a, v, 5)
const metal = (v: number) => tint(0x383b42, v, 2)
const worn =
  (base = 1): Ink =>
  (x, y, z) =>
    metal(base * (0.92 + mottle(x, y, z, 9, 5) * 0.16))

const edge = (y: number) => 0.1 + Math.min(1, Math.abs(y) / 0.12) * 0.05
function torso(b: Form): Volume {
  const w = b.shoulder,
    t = b.depth
  const trunk = lathe(
    [
      [-0.08, 0.1 * t, 0.142 * b.hip],
      [0.03, 0.084 * t * b.waist, 0.11 * b.waist],
      [0.13, 0.1 * t, 0.13 * (0.55 * b.waist + 0.45 * w)],
      [0.25, 0.112 * t, 0.156 * w],
      [0.345, 0.082 * t, 0.15 * w],
      [0.4, 0.05, 0.07],
      [0.45, 0.042, 0.045],
    ],
    2.35,
  )
  const body = join(
    0.05,
    trunk,
    limb(0, -0.15 * w, 0.338, 0, 0.15 * w, 0.338, 0.05),
    // 胸当ての内側の胸。えぐった縁で胸当てと段差ができないようにする。
    ball(0.056, 0.056, 0.236, 0.066),
    ball(0.056, -0.056, 0.236, 0.066),
  )
  // 胸当ては左右の丸みを中央の稜でつなぎ、裾を腰へ絞る。
  const ribs = lathe([
    [0.08, 0.078 * t, 0.092 * w],
    [0.16, 0.1 * t, 0.118 * w],
    [0.27, 0.112 * t, 0.158 * w],
    [0.35, 0.088 * t, 0.158 * w],
    [0.4, 0.056, 0.078],
  ])
  const shell = join(
    0.05,
    ribs,
    ball(0.06, 0.056, 0.236, 0.074, 0.074, 0.074),
    ball(0.06, -0.056, 0.236, 0.074, 0.074, 0.074),
  )
  // 腕の付け根に沿って脇をえぐる。胸の前は覆ったまま、脇から後ろの肌を見せる。
  const armhole = join(
    0.02,
    ball(-0.008, -0.18 * w, 0.275, 0.108, 0.088, 0.142),
    ball(-0.008, 0.18 * w, 0.275, 0.108, 0.088, 0.142),
  )
  const cuirass = carved(
    within(shell, (_x, y, z) => Math.max(edge(y) - z, z - 0.385)),
    armhole,
  )
  return sculpt(
    grain,
    [-0.27, -0.29, -0.13],
    [0.31, 0.29, 0.47],
    [
      {
        field: body,
        ink: (x, y, z) =>
          z > 0.4 || armhole(x, y, z) < 0.012
            ? flesh(x, y, z, 0)
            : z < 0.065 && y > 0.045
              ? flesh(x, y, z, 0)
              : // 黒い布は暗い地面に溶けて胴が細く見えるため、白い布で一周させる。
                linen(z > 0.1 ? 0.9 : Math.sin(Math.atan2(y, x) * 9) > 0.6 ? 1.05 : 1.3),
      },
      {
        field: cuirass,
        ink: (x, y, z) =>
          z < edge(y) + 0.022 || armhole(x, y, z) < 0.008
            ? brass(0.95)
            : x > 0 &&
                ((Math.abs(y) < 0.011 && z > 0.15) ||
                  Math.abs(Math.hypot(y, z - 0.31) - 0.034) < 0.0095)
              ? tint(0x62492a, 0.95, 1)
              : x > 0 && Math.abs(y) < 0.011
                ? metal(1.35)
                : worn()(x, y, z, 0),
      },
      {
        // 首当ては首の根元だけに置き、肩当てとの間を空ける。
        field: within(swell(body, 0.024), (_x, y, z) =>
          Math.max(0.372 - z, z - 0.43, Math.abs(y) - 0.082),
        ),
        ink: (_x, _y, z) => metal(z > 0.41 ? 1.2 : 0.75),
      },
    ],
  )
}

// 胸当ての下から膝上へ下がる布。右は赤い国の印の付いた白、左は黒。横は開けて脚を見せる。
// 腰骨の高さで最も広く、くびれへ向けて急に細くなる。
const ring = (b: Form, grow: number) =>
  lathe([
    [-0.66, 0.2 + grow, 0.18 * b.hip + grow],
    [-0.17, 0.12 + grow, 0.163 * b.hip + grow],
    [-0.08, 0.116 + grow, 0.158 * b.hip + grow],
    [0.03, 0.1 + grow, 0.132 * b.hip + grow],
    [0.12, 0.09 * b.depth + grow, 0.112 * b.waist + grow],
  ])
const sheet = (b: Form, grow: number) =>
  lathe(
    [
      [-0.5, 0.215 + grow, 0.195 + grow],
      [-0.17, 0.152 + grow, 0.185 + grow],
      [-0.04, 0.126 + grow, 0.172 + grow],
      [0.05, 0.102 + grow, 0.128 * b.hip + grow],
      [0.12, 0.09 * b.depth + grow, 0.112 * b.waist + grow],
    ],
    2.9,
  )
const front = (b: Form) =>
  within(carved(sheet(b, 0.012), sheet(b, -0.04)), (x, y) => Math.max(0.01 - x, y - 0.03))
const cloth: Ink = (_x, y) => linen(y < -0.1 ? 0.8 : 1.05)
const slung = (y: number) => 0.03 + y * 0.5
function skirt(b: Form): Volume {
  const h = b.hip
  const hips = within(
    join(0.06, ring(b, -0.004), ball(-0.05, 0, -0.09, 0.092, 0.14 * h, 0.09)),
    (_x, _y, z) => Math.max(-0.17 - z, z - 0.12),
  )
  return sculpt(
    grain,
    [-0.26, -0.27, -0.2],
    [0.24, 0.27, 0.13],
    [
      {
        field: hips,
        ink: (x, y, z, d) =>
          y < 0.03 || (x < -0.03 && y < 0.075) ? wool(0.85) : flesh(x, y, z, d),
      },
      { field: within(front(b), (_x, _y, z) => -0.1 - z), ink: cloth },
      {
        field: within(
          join(
            0,
            ring(b, 0.032),
            within(sheet(b, 0.03), (x, y) => Math.max(-x, y)),
          ),
          (_x, y, z) => Math.abs(z - slung(y)) - 0.017,
        ),
        ink: (x, y) => (x > 0 && Math.abs(y - 0.01) < 0.02 ? brass(1.2) : hide(1.5)),
      },
    ],
  )
}

// 前後に垂れる布。腰と別の部品にし、脚の振りに合わせて腰の軸から持ち上げる。
// 右だけ腰まで深く開け、左は腰骨まで覆う。裾はスリット側を長く、左の腿へ向けて短く斜めに切る。
const apron = (b: Form) =>
  once('knight-apron', () => {
    const hem = within(carved(sheet(b, 0.012), sheet(b, -0.04)), (x, y, z) =>
      Math.max(
        0.01 - x,
        y - 0.03 - Math.max(0, -z) * 0.05,
        z + 0.06,
        -0.41 + Math.max(0, -y) * 0.95 - z,
      ),
    )
    return sculpt(
      grain,
      [-0.02, -0.26, -0.46],
      [0.28, 0.1, -0.03],
      [
        {
          field: hem,
          ink: (x, y, z, d) => {
            if (crest(y + 0.06, z + 0.19, 0.056, 0.26) < 0) return red(1.3)
            // 裾とスリットの縁に金糸を1画素だけ入れる。
            if (z < -0.386 + Math.max(0, -y) * 0.95 || y > 0.006 + Math.max(0, -z) * 0.05)
              return brass(1.05)
            return cloth(x, y, z, d)
          },
        },
        // 余った革帯の端。
        {
          field: within(carved(sheet(b, 0.026), sheet(b, -0.004)), (x, y, z) =>
            Math.max(-x, Math.abs(y - 0.014) - 0.0125, z + 0.06, -0.44 - z),
          ),
          ink: (_x, _y, z) => (z < -0.415 ? brass(1.1) : hide(1.35)),
        },
      ],
    )
  })
const train = (b: Form) =>
  once('knight-train', () =>
    sculpt(
      grain,
      [-0.28, -0.16, -0.68],
      [0, 0.16, 0.02],
      [
        {
          field: within(carved(ring(b, 0.02), ring(b, -0.018)), (x, y, z) =>
            Math.max(
              x + 0.05,
              Math.abs(y) - 0.075 - Math.max(0, -z) * 0.06,
              z,
              -0.62 + 0.07 * mottle(y, 0, 0, 20, 2) - z,
            ),
          ),
          ink: (_x, y) => wool(Math.sin(y * 42) > 0.2 ? 0.75 : 1.15),
        },
      ],
    ),
  )
function drapes(
  b: Form,
  hem: Frame,
  legs: readonly (readonly [Vec, Vec])[],
  sway: number,
  bobs: Bobs,
  dt: number,
): readonly Piece[] {
  const { fore, back, hang } = swung(hem, legs, bobs, dt)
  // 右の腿は布の端にだけ掛かるので、遊びを大きく取る。
  const lift = Math.max(fore[0]!, fore[1]! - 0.12)
  return [
    [apron(b), hang('apron', [0.14, -0.04, 0], [0.16, -0.04, -0.4], -Math.min(1.9, lift))],
    [
      train(b),
      hang('train', [-0.12, 0, 0], [-0.16, 0, -0.6], Math.min(1.5, Math.max(...back) + sway)),
    ],
  ]
}

const rim = (low: number, high: number, base: number): Ink => {
  const face = worn(base)
  return (x, y, z) =>
    z < low + 0.014
      ? low < -0.1
        ? brass(1)
        : metal(1.25)
      : z > high - 0.036
        ? metal(0.4)
        : face(x, y, z, 0)
}
function upperArm(b: Form, side: number): Volume {
  const n = bones.upper
  const arm = limb(0, 0, 0, 0, 0, -n, 0.046 * b.limb, 0.036 * b.limb)
  // 肩当ては重ねた3枚の板。上の板の裾を下の板より張り出させ、段の下に影を作る。
  const plate = (low: number, high: number, wide: number, narrow: number): Field => {
    const cone = lathe([
      [low, wide * 0.94, wide],
      [high, narrow * 0.94, narrow],
    ])
    return within(
      (x, y, z) => cone(x, y - 0.022 * side, z),
      (_x, y) => -0.034 - y * side,
    )
  }
  // 黒い革の舌は外側だけに短く残し、内側の二の腕と脇を見せる。
  const petals = within(
    lathe([
      [-0.17, 0.078, 0.078],
      [-0.03, 0.066, 0.066],
    ]),
    (_x, y, z) => Math.max(-0.16 - z, z + 0.03, 0.022 - y * side),
  )
  return sculpt(
    grain,
    [-0.13, -0.15, -n - 0.07],
    [0.13, 0.15, 0.12],
    [
      ...bare(b, arm, side < 0 ? 1 : 2, 8 + side),
      { field: swell(arm, 0.008), ink: (_x, _y, z) => (z < -0.165 ? wool(0.9) : 0) },
      {
        field: petals,
        ink: (x, y, z) => {
          const a = Math.atan2(y, x) * 1.6
          const u = a - Math.floor(a) - 0.5
          if (Math.abs(u) > 0.4 || z < -0.16 + u * u * 0.2) return 0
          return wool(Math.abs(u) < 0.22 ? 1.35 : 0.85)
        },
      },
      { field: plate(-0.118, -0.05, 0.088, 0.07), ink: rim(-0.118, -0.05, 0.86) },
      { field: plate(-0.066, 0.004, 0.096, 0.072), ink: rim(-0.066, 0.004, 0.96) },
      {
        field: join(
          0.02,
          plate(-0.012, 0.03, 0.1, 0.07),
          ball(0, 0.012 * side, 0.03, 0.062, 0.056, 0.036),
        ),
        ink: rim(-0.012, 1, 1.08),
      },
    ],
  )
}
const bracer = (arm: Field, _side: number): Layer[] => [
  {
    field: within(swell(arm, 0.019), (_x, _y, z) => Math.max(z + 0.03, -0.2 - z)),
    ink: (_x, _y, z) => (z > -0.055 || z < -0.18 ? brass(0.85) : tint(0x383b42, 0.95, 3)),
  },
  { field: within(swell(arm, 0.017), (_x, _y, z) => z + 0.2), ink: hide(1.1) },
]

function thigh(b: Form): Volume {
  const n = bones.thigh
  const leg = join(
    0.04,
    limb(0, 0, 0, 0.004, 0, -n, 0.086 * (0.5 + 0.5 * b.hip), 0.051),
    ball(0.008, 0, -0.13, 0.09, 0.087, 0.15),
  )
  const top = -n * 0.92
  return sculpt(
    grain,
    [-0.12, -0.12, -n - 0.06],
    [0.12, 0.12, 0.1],
    [
      ...bare(b, leg, 4, 31),
      {
        field: within(swell(leg, 0.013), (_x, _y, z) => z - top),
        ink: (_x, _y, z) => hide(z > top - 0.03 ? 1.6 : 0.95),
      },
      {
        field: within(swell(leg, 0.022), (x, _y, z) => Math.max(z - top + 0.02, 0.005 - x)),
        ink: metal(0.95),
      },
    ],
  )
}
function shin(_b: Form): Volume {
  const n = bones.shin
  const leg = join(
    0.03,
    limb(0.004, 0, 0, -0.012, 0, -n, 0.043, 0.026),
    ball(-0.02, 0, -0.13, 0.038, 0.04, 0.11),
  )
  return sculpt(
    grain,
    [-0.11, -0.1, -n - 0.04],
    [0.11, 0.1, 0.09],
    [
      {
        field: swell(leg, 0.011),
        ink: (_x, _y, z) =>
          hide(Math.abs(z + 0.15) < 0.012 || Math.abs(z + 0.28) < 0.012 ? 1.5 : 0.8),
      },
      {
        field: within(swell(leg, 0.015), (x, _y, z) => Math.max(z + 0.07, -0.008 - x)),
        ink: (x, y, z) => (Math.abs(y) < 0.011 ? metal(1.3) : worn(0.92)(x, y, z, 0)),
      },
      {
        field: ball(0.028, 0, -0.005, 0.046, 0.045, 0.062),
        ink: (_x, _y, z) => (z < -0.045 ? brass(0.9) : metal(1.15)),
      },
    ],
  )
}
function foot(_b: Form): Volume {
  const f = join(
    0.03,
    limb(-0.045, 0, -0.035, 0.115, 0, -0.045, 0.034, 0.026),
    limb(0, 0, 0.03, 0, 0, -0.03, 0.036),
    ball(0.075, 0, -0.045, 0.055, 0.034, 0.024),
  )
  return sculpt(
    grain,
    [-0.11, -0.08, -0.085],
    [0.17, 0.08, 0.1],
    [
      {
        field: swell(f, 0.005),
        ink: (x) => (x > 0.02 ? metal(x > 0.09 ? 0.95 : 0.7) : hide(0.8)),
      },
    ],
  )
}

const silver: Ink = (x, y, z) =>
  hair(Math.sin(Math.atan2(y, x + 0.02) * 13 + z * 9) > 0.35 ? 0.68 : z > 0.24 ? 1.1 : 0.92)
// 結った髪は、頭の動きに遅れて揺れるよう、頭と別の部品にする。
// 1本の束を細くすると牙に見えるため、途中から長さの違う毛束に分け、別々に揺らす。
const root: Vec = [-0.12, -0.012, 0.243],
  bend: Vec = [-0.212, -0.045, 0.12],
  part: Vec = [-0.232, -0.075, -0.08]
type Lock = {
  from: Vec
  to: Vec
  wide: number
  thin: number
  shade: number
  pull: number
  drag: number
}
const locks: readonly Lock[] = [
  {
    from: [-0.246, -0.078, -0.07],
    to: [-0.246, -0.1, -0.42],
    wide: 0.045,
    thin: 0.026,
    shade: 1,
    pull: 115,
    drag: 7,
  },
  {
    from: [-0.222, -0.126, -0.06],
    to: [-0.196, -0.2, -0.32],
    wide: 0.036,
    thin: 0.021,
    shade: 0.8,
    pull: 165,
    drag: 9,
  },
  {
    from: [-0.232, -0.026, -0.05],
    to: [-0.27, 0.012, -0.27],
    wide: 0.035,
    thin: 0.02,
    shade: 0.88,
    pull: 85,
    drag: 5.5,
  },
]
// 筋は束の中心線からの横のずれで決め、束に沿った線にする。
const strand =
  (shade: number, from: Vec, to: Vec, wide: number): Ink =>
  (x, y, z) => {
    const t = Math.max(0, Math.min(1, (z - from[2]) / (to[2] - from[2])))
    const side = (y - from[1] - (to[1] - from[1]) * t) / wide
    const back = (x - from[0] - (to[0] - from[0]) * t) / wide
    const off = Math.abs(side) > Math.abs(back) ? back : side
    return hair(
      shade * (off > 0.5 ? 0.76 : off < -0.55 ? 0.84 : off > -0.12 && off < 0.3 ? 1.2 : 1),
    )
  }
const knot = () =>
  once('knight-knot', () =>
    sculpt(
      grain,
      [-0.31, -0.16, -0.02],
      [-0.06, 0.08, 0.33],
      [
        {
          field: join(
            0.02,
            limb(...root, -0.17, -0.024, 0.234, 0.034, 0.046),
            limb(-0.17, -0.024, 0.234, -0.2, -0.036, 0.19, 0.046, 0.052),
            limb(-0.2, -0.036, 0.19, ...bend, 0.052, 0.054),
          ),
          ink: strand(1, root, bend, 0.056),
        },
      ],
    ),
  )
// 3本の束を浅くつなぎ、間に溝を残す。
const tuft: readonly (readonly [Vec, Vec, number, number, number])[] = [
  [[-0.212, -0.045, 0.125], [-0.246, -0.078, -0.12], 0.053, 0.046, 1],
  [[-0.208, -0.062, 0.1], [-0.228, -0.13, -0.1], 0.042, 0.038, 0.82],
  [[-0.21, -0.028, 0.1], [-0.236, -0.022, -0.09], 0.042, 0.037, 0.9],
]
const bundle = () =>
  once('knight-bundle', () =>
    sculpt(
      grain,
      [-0.34, -0.22, -0.17],
      [-0.12, 0.08, 0.2],
      tuft.map(([a, z, wide, thin, shade]) => ({
        field: limb(...a, ...z, wide, thin),
        ink: strand(shade, a, z, wide),
      })),
    ),
  )
const wisp = (n: number) =>
  once('knight-wisp' + n, () => {
    const { from, to, wide, thin, shade } = locks[n]!
    const low = to[2]
    return sculpt(
      grain,
      [-0.36, -0.28, low - 0.05],
      [-0.12, 0.1, from[2] + 0.06],
      [
        {
          // 毛先は斜めと凹凸で切り、丸めも尖らせもしない。
          field: within(
            limb(...from, to[0], to[1], low - 0.04, wide, thin),
            (x, y, z) => low + mottle(x, y, 0, 38, n + 4) * 0.07 + (y - to[1]) * 0.5 - z,
          ),
          ink: strand(shade, from, to, (wide + thin) / 2),
        },
      ],
    )
  })
function tail(head: Frame, bobs: Bobs, dt: number): readonly Piece[] {
  const upper = trail(bobs, 'upper', head, root, bend, dt, 420, 16, 0.6)
  const middle = trail(bobs, 'middle', upper, bend, part, dt, 190, 9, 0.9)
  return [
    [knot(), upper],
    [bundle(), middle],
    ...locks.map(
      ({ from, to, pull, drag }, n) =>
        [wisp(n), trail(bobs, 'lock' + n, middle, from, to, dt, pull, drag, 1.1)] as const,
    ),
  ]
}
const lower = (y: number) => 0.166 - Math.abs(y) * 0.1
const upper = (y: number) => 0.238 + Math.max(0, Math.abs(y) - 0.02) * 0.35
const pale = (v: number) => tint(0x7c786c, v, 3)
// 額の下から鼻までを覆う仮面。口元と顎の肌を見せ、額の楔と縁だけを金にする。
// 白い面を顎まで続けたり覗き穴を太くしたりすると、小さく映ったときに骸骨の顔に見える。
function mask(skull: Field): Layer[] {
  const plate = within(
    join(
      0.012,
      swell(skull, 0.02),
      limb(0.106, 0, 0.22, 0.12, 0, 0.16, 0.008, 0.012),
      limb(0.084, -0.04, 0.182, 0.084, 0.04, 0.182, 0.028),
    ),
    (x, y, z) => Math.max(0.03 - x, lower(y) - z, z - upper(y)),
  )
  const gold = tint(0x62492a, 1.1, 2)
  const layers: Layer[] = [
    {
      field: plate,
      ink: (x, y, z) => {
        const a = Math.abs(y)
        // 額から細る楔。目の細い穴と交わると十字に見えるので、穴の上で止める。
        if (a < (z - 0.2) * 0.5 || z > upper(y) - 0.019 || x < 0.05) return gold
        if (a < 0.066 && Math.abs(z - 0.196) < 0.0104) return tint(0x3b3843, 1)
        return pale(z < 0.186 ? 1.3 : 1.05)
      },
    },
  ]
  // 白い仮面は、上の角を舞踏会の仮面のように外へ跳ねさせる。長くすると角に見える。
  for (const s of [1, -1])
    layers.push({
      field: limb(0.045, 0.084 * s, 0.225, -0.005, 0.12 * s, 0.248, 0.017, 0.0149),
      ink: gold,
    })
  return layers
}
function crown(skull: Field): Layer[] {
  const cap: Layer = {
    field: within(swell(skull, 0.021), (x, _y, z) =>
      Math.max(0.1 - z, (x - 0.072) * 0.9 - (z - 0.243) * 1.6),
    ),
    ink: silver,
  }
  return [
    cap,
    {
      field: join(
        0.02,
        limb(-0.075, 0, 0.235, -0.125, -0.02, 0.24, 0.036, 0.042),
        limb(0.066, 0.06, 0.25, 0.075, 0.078, 0.05, 0.02, 0.011),
        limb(0.066, -0.06, 0.25, 0.075, -0.078, 0.08, 0.02, 0.011),
      ),
      ink: silver,
    },
    {
      field: ball(-0.1, -0.01, 0.238, 0.026, 0.044, 0.042),
      ink: brass(1.15),
    },
    ...mask(skull),
  ]
}

export const knight: Outfit = {
  key: 'knight',
  form: { shoulder: 0.84, depth: 0.88, waist: 1, hip: 1.08, limb: 0.9 },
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
