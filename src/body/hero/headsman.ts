import { swung } from '../core/drape.ts'
import { once } from '../core/carvings.ts'
import type { Bobs, Piece } from '../core/figure.ts'
import { flesh, grain, tint } from '../core/ink.ts'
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
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Volume } from '../core/volume.ts'
import { bare, bones, figure, type Form, type Outfit } from './common.ts'

// 処刑人。黒い革と鉄に、深紅の布、赤い髪、古びた金を重ね、白い聖堂騎士と見分ける。
const red = (v: number, gloss = 1) => tint(0x501219, v, gloss)
const hide = (v: number) => tint(0x2d2a2f, v, 1)
const iron = (v: number) => tint(0x565a61, v, 3)
const linen = (v: number) => tint(0x85796a, v)
const gold = (v: number) => tint(0x67502b, v, 2)
const rust = (v: number) => tint(0x401710, v, 2)
// 革は大きな面のまま、擦れた所だけ明るくする。
const leather =
  (v: number, seed = 3): Ink =>
  (x, y, z) =>
    red(v * (0.9 + mottle(x, y, z, 10, seed) * 0.22))

const neckline = (x: number, y: number) =>
  x > 0 ? 0.31 - Math.max(0, 0.03 - Math.abs(y)) * 0.9 : 0.2 + Math.max(0, x + 0.1) * 0.8
function torso(b: Form): Volume {
  const body = figure(b)
  // 胸の前は覆い、肩と背の上は出す。
  const bodice = within(swell(body, 0.013), (x, y, z) => Math.max(z - neckline(x, y), -0.09 - z))
  return sculpt(
    grain,
    [-0.27, -0.29, -0.13],
    [0.31, 0.29, 0.47],
    [
      ...bare(b, body, 2, 5),
      {
        field: bodice,
        ink: (x, y, z) => {
          if (z > neckline(x, y) - 0.021) return gold(1)
          const a = Math.abs(y),
            panel = 0.034 + Math.max(0, z) * 0.17
          // 深紅の前身頃を黒い紐で編み上げ、両脇を金で縁取る。
          if (x > 0 && a < panel) {
            const v = ((z + 1) / 0.055) % 1
            if (a < 0.03 && Math.abs(v - 0.5) * 0.055 < 0.011) return hide(0.5)
            return red(1.35)
          }
          if (x > 0 && a < panel + 0.0185) return gold(0.9)
          if (Math.abs(a - 0.105) < 0.008 && z < 0.18) return hide(0.65)
          return hide((x > 0 ? 1.3 : 1.05) * (0.92 + mottle(x, y, z, 10, 3) * 0.18))
        },
      },
      // 首の輪は、小さく映った時に顔と胸元を分ける。
      {
        field: limb(-0.008, 0, 0.424, 0.004, 0, 0.456, 0.064),
        ink: (_x, _y, z) => (z > 0.445 ? gold(1.1) : hide(1)),
      },
      // 首の後ろへ回す肩紐。
      {
        field: join(
          0,
          ...[1, -1].map((s) => limb(0.085, 0.07 * s, 0.3, 0.02, 0.05 * s, 0.41, 0.0149)),
        ),
        ink: hide(1.5),
      },
    ],
  )
}

const ring = (b: Form, grow: number) =>
  lathe([
    [-0.86, 0.23 + grow, 0.2 * b.hip + grow],
    [-0.17, 0.12 + grow, 0.163 * b.hip + grow],
    [-0.08, 0.116 + grow, 0.158 * b.hip + grow],
    [0.03, 0.1 + grow, 0.132 * b.hip + grow],
    [0.12, 0.09 * b.depth + grow, 0.114 * b.waist + grow],
  ])
const slung = (y: number) => 0.015 - y * 0.12
function skirt(b: Form): Volume {
  const hips = within(
    join(0.06, ring(b, -0.004), ball(-0.05, 0, -0.09, 0.092, 0.14 * b.hip, 0.09)),
    (_x, _y, z) => Math.max(-0.17 - z, z - 0.12),
  )
  const belt = within(ring(b, 0.03), (_x, y, z) => Math.abs(z - slung(y)) - 0.036)
  return sculpt(
    grain,
    [-0.26, -0.27, -0.24],
    [0.24, 0.27, 0.13],
    [
      {
        field: hips,
        // 腰骨の下は肌を見せ、前後だけを黒い布で覆う。
        ink: (x, y, z, d) =>
          Math.abs(y) > 0.1 && x > -0.05 && z < -0.085 + Math.max(0, x) * 0.2
            ? flesh(x, y, z, d)
            : hide(0.9),
      },
      {
        field: belt,
        ink: (_x, y, z) => {
          if (z - slung(y) > 0.016) return gold(0.8)
          return hide(1.2)
        },
      },
      {
        field: carved(
          slab(0.14, 0.012, 0.015, 0.024, 0.052, 0.052, 0.014),
          ball(0.17, 0.012, 0.015, 0.03, 0.022, 0.022),
        ),
        ink: gold(1.35),
      },
    ],
  )
}

const panel = (z: number) => 0.085 + Math.max(0, -z) * 0.065
// 前掛けの裾は中央を長く尖らせる。
const hem = (y: number) => -0.72 + Math.abs(y) * 1.1 + mottle(y, 0, 0, 26, 5) * 0.03
// 前掛けは膝下まで細長く、後ろは二つに割れた裾にする。どちらも脚の動きに合わせて持ち上げる。
const apron = (b: Form) =>
  once('headsman-apron', () => {
    return sculpt(
      grain,
      [0.02, -0.18, -0.76],
      [0.3, 0.18, 0.02],
      [
        {
          field: within(carved(ring(b, 0.022), ring(b, -0.02)), (x, y, z) =>
            Math.max(0.03 - x, Math.abs(y) - panel(z), z, hem(y) - z),
          ),
          ink: (x, y, z, d) => {
            const a = Math.abs(y)
            if (a > panel(z) - 0.021 || z < hem(y) + 0.03) return gold(0.85)
            // 下を向いた剣の紋。
            if ((a < 0.0105 && z < -0.2 && z > -0.5) || (a < 0.045 && Math.abs(z + 0.25) < 0.0105))
              return gold(1.2)
            if (z < -0.52 + mottle(y, 0, 0, 16, 9) * 0.1) return red(0.6, 2)
            return leather(1.35, 6)(x, y, z, d)
          },
        },
      ],
    )
  })
// 左の腰に下げた鎖と枷。
const shackle = () =>
  once('headsman-shackle', () => {
    return sculpt(
      grain,
      [-0.05, -0.11, -0.46],
      [0.05, 0.11, 0.03],
      [
        {
          field: limb(0, 0, 0.01, 0, 0, -0.26, 0.0155),
          ink: (_x, _y, z) => iron(Math.floor((z + 1) / 0.03) % 2 ? 1.15 : 0.6),
        },
        {
          field: (x, y, z) => Math.hypot(Math.hypot(y, z + 0.335) - 0.062, x) - 0.0165,
          ink: iron(1.2),
        },
      ],
    )
  })
const tails = (b: Form, side: number) =>
  once('headsman-tail' + side, () =>
    sculpt(
      grain,
      [-0.33, -0.27, -0.88],
      [0.02, 0.27, 0.02],
      [
        {
          field: within(carved(ring(b, 0.02), ring(b, -0.02)), (x, y, z) => {
            const u = y * side
            return Math.max(
              x + 0.035,
              0.008 + Math.max(0, -z) * 0.03 - u,
              u - 0.125 - Math.max(0, -z) * 0.05,
              z,
              -0.84 + u * 0.9 + 0.05 * mottle(y, 0, 0, 22, 2) - z,
            )
          }),
          ink: (_x, y, z) => {
            const u = y * side
            if (u > 0.112 - z * 0.05) return gold(0.55)
            return red(Math.sin(y * 46) > 0.25 ? 0.7 : 1.25)
          },
        },
      ],
    ),
  )
const chained = (hips: Frame) => chain(hips, frame(0.075, -0.185, -0.03, 0.5))
function drapes(
  b: Form,
  hips: Frame,
  legs: readonly (readonly [Vec, Vec])[],
  sway: number,
  bobs: Bobs,
  dt: number,
): readonly Piece[] {
  const { fore, back, hang } = swung(hips, legs, bobs, dt)
  return [
    [shackle(), trail(bobs, 'shackle', chained(hips), [0, 0, 0], [0, 0, -0.35], dt, 90, 4, 0.9)],
    [
      apron(b),
      hang('apron', [0.14, 0, 0], [0.17, 0, -0.55], -Math.min(1.9, Math.max(...fore) - 0.1)),
    ],
    ...[-1, 1].map(
      (s, i) =>
        [
          tails(b, s),
          hang(
            'tail' + i,
            [-0.12, 0.06 * s, 0],
            [-0.17, 0.09 * s, -0.6],
            Math.min(1.5, back[i]! + sway),
          ),
        ] as const,
    ),
  ]
}

// 右の肩だけに、斧の柄を載せる革の当てを重ねる。左は素肌のままにする。
function upperArm(b: Form, side: number): Volume {
  const n = bones.upper
  const arm = join(
    0.03,
    limb(0, 0, 0, 0, 0, -n, 0.048 * b.limb, 0.038 * b.limb),
    ball(0, 0.008 * side, -0.035, 0.05 * b.limb, 0.05 * b.limb, 0.06),
    ball(0.012, 0, -0.15, 0.04 * b.limb, 0.04 * b.limb, 0.07),
  )
  const layers: Layer[] = bare(b, arm, side < 0 ? 1 : 2, 8 + side)
  const cap = (low: number, high: number, wide: number, narrow: number): Field => {
    const cone = lathe([
      [low, wide * 0.94, wide],
      [high, narrow * 0.94, narrow],
    ])
    return within(
      (x, y, z) => cone(x, y - 0.018 * side, z),
      (_x, y) => -0.034 - y * side,
    )
  }
  if (side > 0)
    layers.push(
      {
        field: cap(-0.15, -0.05, 0.098, 0.076),
        ink: (_x, _y, z) => (z < -0.13 ? gold(0.9) : iron(z < -0.075 ? 0.75 : 0.4)),
      },
      {
        field: join(0.02, cap(-0.07, 0.03, 0.112, 0.08), ball(0, 0.014, 0.034, 0.08, 0.074, 0.042)),
        ink: (x, y, z) =>
          z < -0.05 ? gold(1.15) : iron((z < -0.028 ? 0.45 : 0.85) + mottle(x, y, z, 14, 6) * 0.2),
      },
      // 肩から外へ向く三本の棘。
      {
        field: join(
          0,
          limb(0, 0.05, 0.06, -0.005, 0.085, 0.165, 0.024, 0.004),
          limb(0.055, 0.06, 0.03, 0.085, 0.11, 0.11, 0.021, 0.004),
          limb(-0.055, 0.06, 0.03, -0.085, 0.11, 0.11, 0.021, 0.004),
        ),
        ink: (_x, _y, z) => iron(z > 0.09 ? 1.05 : 0.7),
      },
    )
  else
    layers.push({
      field: within(swell(arm, 0.013), (_x, _y, z) => Math.abs(z + 0.13) - 0.013),
      ink: hide(1.6),
    })
  return sculpt(grain, [-0.13, -0.16, -n - 0.07], [0.13, 0.16, 0.2], layers)
}
// 右は長い革の籠手、左は血の付いた布を巻く。
const bracer = (arm: Field, side: number): Layer[] =>
  side > 0
    ? [
        {
          field: within(swell(arm, 0.018), (_x, _y, z) => Math.max(z + 0.02, -0.215 - z)),
          ink: (_x, _y, z) =>
            z > -0.043 ? gold(1) : Math.abs(z + 0.13) < 0.011 ? gold(0.9) : hide(1),
        },
      ]
    : [
        {
          field: within(swell(arm, 0.013), (_x, _y, z) => Math.max(z + 0.05, -0.23 - z)),
          ink: (x, y, z) =>
            Math.sin(z * 150 + y * 30) > 0.55
              ? linen(0.62)
              : mottle(x, y, z, 14, 5) > 0.68
                ? tint(0x5a2a22, 0.95)
                : linen(1.1),
        },
      ]

function thigh(b: Form): Volume {
  const n = bones.thigh
  const leg = join(
    0.04,
    limb(0, 0, 0, 0.004, 0, -n, 0.088 * (0.5 + 0.5 * b.hip), 0.053),
    ball(0.008, 0, -0.13, 0.092, 0.089, 0.15),
  )
  const top = -n * 0.52
  return sculpt(
    grain,
    [-0.12, -0.12, -n - 0.06],
    [0.12, 0.12, 0.1],
    [
      // 付け根は腰の革と同じ色にする。肌のままだと、脚を動かした時に帯の上へ出る。
      ...bare(b, leg, 4, 31, (x, y, z, d) => (z > 0 ? hide(0.8) : flesh(x, y, z, d))),
      {
        field: within(swell(leg, 0.011), (_x, _y, z) => z - top),
        ink: (x, y, z) =>
          z > top - 0.024
            ? gold(0.95)
            : Math.abs(z - top + 0.085) < 0.0105
              ? hide(1.6)
              : hide(0.95 + mottle(x, y, z, 11, 4) * 0.2),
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
        field: swell(leg, 0.012),
        ink: (x, y, z) =>
          [0.1, 0.2, 0.3].some((h) => Math.abs(z + h) < 0.0105)
            ? hide(1.6)
            : hide(0.95 + mottle(x, y, z, 11, 4) * 0.2),
      },
      {
        field: ball(0.026, 0, -0.005, 0.046, 0.046, 0.062),
        ink: (_x, _y, z) => iron(z < -0.04 ? 0.55 : 0.8),
      },
    ],
  )
}
function foot(_b: Form): Volume {
  const f = join(
    0.03,
    limb(-0.045, 0, -0.035, 0.115, 0, -0.045, 0.035, 0.027),
    limb(0, 0, 0.03, 0, 0, -0.03, 0.037),
    ball(0.075, 0, -0.045, 0.055, 0.035, 0.025),
  )
  return sculpt(
    grain,
    [-0.11, -0.08, -0.085],
    [0.17, 0.08, 0.1],
    [{ field: swell(f, 0.005), ink: (x) => (x > 0.095 ? iron(0.7) : hide(1.05)) }],
  )
}

const brim = (y: number) => 0.142 + Math.max(0, Math.abs(y) - 0.012) * 0.5
// 鼻まで下ろした首切り役人の頭巾。口元と顎だけを見せる。先を尖らせると小人の帽子に見える。
function crown(skull: Field): Layer[] {
  const shell = join(
    0.025,
    swell(skull, 0.02),
    // 頭頂から後ろへ縫い合わせた布の山と、背へ落ちる余り。
    limb(0.03, 0, 0.285, -0.085, 0, 0.285, 0.022, 0.034),
    limb(-0.085, 0, 0.275, -0.125, 0, 0.17, 0.042, 0.034),
    limb(-0.06, 0, 0.16, -0.055, 0, 0.05, 0.062, 0.062),
  )
  // 縁は鼻先で低く、頬へ向けて上がる。
  const hood = carved(shell, (x, y, z) => Math.max(0.03 - x, z - brim(y), Math.abs(y) - 0.09))
  return [
    {
      field: hood,
      ink: (x, y, z) => {
        if (x > 0.03 && z < brim(y) + 0.02) return gold(1.15)
        if (Math.abs(y) < 0.0105 && z > 0.17) return gold(0.9)
        // 目の位置を覆う鉄の板。
        if (x > 0.03 && z < brim(y) + 0.066) return iron(z > brim(y) + 0.05 ? 0.8 : 0.55)
        return hide(x < -0.02 ? 0.95 : z > 0.22 ? 1.3 : 1)
      },
    },
  ]
}
// 頭巾の下から腰まで広がる髪。後ろの大きな束に、揺れの速さが違う房を重ねる。
type Lock = {
  from: Vec
  bend: Vec
  to: Vec
  wide: number
  thin: number
  pull: number
}
const locks: readonly Lock[] = [
  {
    from: [-0.07, 0, 0.1],
    bend: [-0.15, 0, -0.08],
    to: [-0.19, 0, -0.34],
    wide: 0.088,
    thin: 0.07,
    pull: 120,
  },
  {
    from: [-0.05, -0.06, 0.09],
    bend: [-0.12, -0.115, -0.1],
    to: [-0.17, -0.15, -0.44],
    wide: 0.052,
    thin: 0.028,
    pull: 80,
  },
  {
    from: [-0.05, 0.06, 0.09],
    bend: [-0.12, 0.105, -0.1],
    to: [-0.19, 0.12, -0.42],
    wide: 0.052,
    thin: 0.028,
    pull: 95,
  },
  {
    from: [-0.09, -0.02, 0.04],
    bend: [-0.18, -0.035, -0.18],
    to: [-0.22, -0.05, -0.55],
    wide: 0.055,
    thin: 0.026,
    pull: 65,
  },
  {
    from: [0.035, -0.074, 0.13],
    bend: [0.075, -0.115, -0.04],
    to: [0.12, -0.125, -0.3],
    wide: 0.04,
    thin: 0.022,
    pull: 130,
  },
  {
    from: [0.045, 0.076, 0.13],
    bend: [0.07, 0.105, 0.02],
    to: [0.1, 0.105, -0.14],
    wide: 0.03,
    thin: 0.02,
    pull: 150,
  },
]
const hank = (n: number) =>
  once('headsman-hank' + n, () => {
    const { from, bend, to, wide, thin } = locks[n]!
    const reach = wide + 0.05
    const low = (i: 0 | 1) => Math.min(from[i], bend[i], to[i]) - reach,
      high = (i: 0 | 1) => Math.max(from[i], bend[i], to[i]) + reach
    return sculpt(
      grain,
      [low(0), low(1), to[2] - 0.06],
      [high(0), high(1), from[2] + reach],
      [
        {
          field: within(
            join(
              0.03,
              limb(...from, ...bend, wide * 0.75, wide),
              limb(...bend, to[0], to[1], to[2] - 0.03, wide, thin),
            ),
            // 毛先は斜めと凹凸で切り、丸めも尖らせもしない。
            (x, y, z) => to[2] + mottle(x, y, 0, 34, n + 4) * 0.09 - Math.abs(y - to[1]) * 0.6 - z,
          ),
          ink: (x, y, z) => {
            const upper = z > bend[2]
            const [a, b] = upper ? [from, bend] : [bend, to]
            const t = Math.max(0, Math.min(1, (z - a[2]) / (b[2] - a[2])))
            const side = (y - a[1] - (b[1] - a[1]) * t) / wide,
              back = (x - a[0] - (b[0] - a[0]) * t) / wide
            // 束に沿って波打つ筋。
            const v = Math.sin((side + back * 0.6) * 5.2 + Math.sin(z * 17 + n) * 0.9)
            return rust(v > 0.55 ? 1.8 : v < -0.45 ? 0.7 : 1.1)
          },
        },
      ],
    )
  })
function tail(head: Frame, bobs: Bobs, dt: number): readonly Piece[] {
  return locks.map(
    ({ from, to, pull }, n) =>
      [hank(n), trail(bobs, 'hank' + n, head, from, to, dt, pull, 5.5, 0.9)] as const,
  )
}

export const headsman: Outfit = {
  key: 'headsman',
  form: { shoulder: 0.92, depth: 0.9, waist: 1, hip: 1.07, limb: 1.04 },
  size: 0.955,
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
