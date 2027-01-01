import { once } from '../core/carvings.ts'
import type { Bobs, Bones, Piece, Placed, Pose } from '../core/figure.ts'
import { flesh, grain, skin, tint } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import {
  add,
  along,
  at,
  blend,
  bone,
  chain,
  frame,
  pointing,
  type Frame,
  type Vec,
} from '../core/rig.ts'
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
import type { Volume, Volumes } from '../core/volume.ts'
import { cleaver, cleaverTip } from '../gear/cleaver.ts'
import { lantern } from '../gear/lights.ts'
import { bones, dressed, figure, type Form, type Outfit } from '../hero/common.ts'
import { waistline } from '../motion/live.ts'
import { human, type Drawn, type Look } from '../motion/human.ts'
import type { Subject } from '../subject.ts'

// エルゼ。先に島を回った人。片目を隠す茶の短い髪、尖った耳、くすんだ赤の短いケープ、
// 生成りの編み地、鉄の籠手とすね当て、大剣で見分ける。赤は肩だけに置き、処刑人と分ける。
const brick = (v: number) => tint(0x5f2b25, v)
const ivory = (v: number) => tint(0xb0a68f, v)
const black = (v: number) => tint(0x24201f, v, 1)
const gold = (v: number) => tint(0x7a6038, v, 4)
const iron = (v: number) => tint(0x54565b, v, 3)
const brown = (v: number) => tint(0x3f2c23, v, 2)

// 縦に畝の立つ編み地。畝は3画素の幅にし、小さく映っても縞がちらつかないようにする。
const ribbed: Ink = (x, y, z) =>
  ivory(
    (Math.sin(Math.atan2(y, x) * 11) > -0.35 ? 1.12 : 0.74) + (mottle(x, y, z, 7, 3) - 0.5) * 0.1,
  )

// 人より脚が長く、頭の小さい骨組み。腕も脚に合わせて少し伸ばす。
const lanky: Bones = {
  ...bones,
  hip: bones.hip + 0.165,
  thigh: bones.thigh * 1.12,
  shin: bones.shin * 1.25,
  upper: bones.upper * 1.05,
  neck: [0, 0, 0.44],
  head: 0.91,
}
// 編み地の下の端。股から腰のくびれまで、前はまっすぐ、後ろは尻に沿って丸く切り上げる。
// 胴と腰の部品で線がつながるよう、同じ式を使う。z は腰の関節からの高さ。
const knit: (up: number) => Ink = (up) => (x, y, z, d) => {
  const t = Math.min(1, Math.max(0, (z + up + 0.17) / 0.3))
  const half = x > 0 ? 0.03 + 0.085 * t : 0.03 + 0.085 * t ** 0.75
  const over = Math.abs(y) - half
  if (t < 1 && over > 0) return flesh(x, y, z, d)
  return t < 1 && over > -0.014 ? ivory(0.7) : ribbed(x, y, z, d)
}

function torso(b: Form): Volume {
  const body = figure(b)
  const strap = within(swell(body, 0.024), (x, y, z) =>
    Math.max(-x, Math.abs(z - 0.312) - 0.0135, Math.abs(y) - 0.1),
  )
  const brooches: Layer[] = []
  for (const s of [-1, 1])
    brooches.push(
      { field: ball(0.118, 0.088 * s, 0.318, 0.022, 0.036, 0.036), ink: gold(1.1) },
      { field: ball(0.136, 0.088 * s, 0.318, 0.014, 0.0149, 0.0149), ink: gold(1.9) },
      {
        field: limb(0.13, 0.088 * s, 0.28, 0.136, 0.088 * s, 0.215, 0.0149, 0.019),
        ink: (_x, _y, z) => (z > 0.258 ? gold(1.2) : ivory(0.95)),
      },
    )
  return sculpt(
    grain,
    [-0.27, -0.29, -0.13],
    [0.31, 0.29, 0.49],
    [
      {
        field: body,
        // 体をひねるとケープの下から肩が覗くため、隠れる所は布と同じ色にする。
        ink: (x, y, z, d) =>
          z > 0.2 && Math.abs(y) > gap(z) + 0.03 ? brick(0.85) : knit(bones.waist)(x, y, z, d),
      },
      { field: strap, ink: black(1.3) },
      ...brooches,
    ],
  )
}

const ring = (b: Form, grow: number) =>
  lathe([
    // 下をすぼめて丸め、細い腿との間に段を作らない。
    [-0.19, 0.045 + grow, 0.06 * b.hip + grow],
    [-0.13, 0.09 + grow, 0.125 * b.hip + grow],
    [-0.07, 0.11 + grow, 0.15 * b.hip + grow],
    [0.03, 0.1 + grow, 0.132 * b.hip + grow],
    [0.12, 0.09 * b.depth + grow, 0.114 * b.waist + grow],
  ])
// 腰の右へ下がる細い革帯。
const slung = (y: number) => 0.03 - y * 0.34
function hips(b: Form): Volume {
  const base = within(
    join(
      0.06,
      ring(b, -0.004),
      ball(-0.05, 0.058, -0.078, 0.092, 0.08, 0.095),
      ball(-0.05, -0.058, -0.078, 0.092, 0.08, 0.095),
      ball(0.03, 0, -0.085, 0.088, 0.085, 0.1),
    ),
    (_x, _y, z) => Math.max(-0.19 - z, z - 0.12),
  )
  return sculpt(
    grain,
    [-0.26, -0.27, -0.24],
    [0.24, 0.27, 0.13],
    [
      {
        field: base,
        ink: knit(0),
      },
      {
        field: within(ring(b, 0.032), (_x, y, z) => Math.abs(z - slung(y)) - 0.018),
        ink: (x, y) =>
          x > 0 && Math.abs(Math.abs(y - 0.02) - 0.07) < 0.014 ? gold(1.2) : black(1.3),
      },
      { field: ball(0.06, 0.172, -0.03, 0.03, 0.022, 0.034), ink: gold(1.2) },
    ],
  )
}

// 右の腰から下がる金の輪と、黒い革紐の束。
const charm = () =>
  once('elsa-charm', () =>
    sculpt(
      grain,
      [-0.06, -0.06, -0.34],
      [0.06, 0.06, 0.03],
      [
        { field: limb(0, 0, 0, 0, 0, -0.05, 0.0149), ink: gold(0.9) },
        {
          field: (x, y, z) => Math.hypot(Math.hypot(x, z + 0.09) - 0.036, y) - 0.014,
          ink: gold(1.3),
        },
        {
          field: limb(0, 0, -0.14, 0, 0, -0.3, 0.019, 0.0149),
          ink: (_x, _y, z) => (Math.abs(z + 0.17) < 0.014 ? gold(1) : black(1.4)),
        },
      ],
    ),
  )
const thong = () =>
  once('elsa-thong', () =>
    sculpt(
      grain,
      [-0.06, -0.05, -0.42],
      [0.06, 0.05, 0.03],
      [
        { field: limb(0.025, 0, 0, 0.035, 0, -0.3, 0.0149, 0.017), ink: black(1.5) },
        { field: limb(-0.015, 0, 0, -0.025, 0, -0.38, 0.0149, 0.017), ink: black(1.1) },
      ],
    ),
  )

// 肩を覆い、肘の下で終わるケープ。前は開け、裏は黒い。
const drape = (grow: number) =>
  lathe([
    [-0.19, 0.19 + grow, 0.292 + grow],
    [0, 0.17 + grow, 0.272 + grow],
    [0.18, 0.148 + grow, 0.24 + grow],
    [0.31, 0.122 + grow, 0.208 + grow],
    [0.385, 0.082 + grow, 0.125 + grow],
    [0.43, 0.066 + grow, 0.074 + grow],
  ])
const gap = (z: number) => 0.056 + Math.max(0, 0.38 - z) * 0.3
const fall = (x: number, y: number) =>
  -0.02 + Math.max(0, x) * 0.5 + 0.02 * Math.sin(Math.atan2(y, x) * 7)
const cape = () =>
  once('elsa-cape', () => {
    const shell = within(carved(drape(0), drape(-0.044)), (x, y, z) =>
      Math.max(fall(x, y) - z, x > 0 ? gap(z) - Math.abs(y) : -1),
    )
    const inner = drape(-0.029)
    return sculpt(
      grain,
      [-0.24, -0.34, -0.22],
      [0.24, 0.34, 0.47],
      [
        {
          field: shell,
          ink: (x, y, z) => {
            if (inner(x, y, z) < 0) return black(0.9)
            const up = z - fall(x, y)
            if ((up > 0.024 && up < 0.047) || (x > 0 && Math.abs(y) < gap(z) + 0.02))
              return gold(0.95)
            const fold = Math.sin(Math.atan2(y, x) * 8 + z * 1.5)
            return brick((fold > 0.45 ? 1.15 : fold < -0.6 ? 0.68 : 0.95) * (up < 0.024 ? 0.8 : 1))
          },
        },
        {
          // 立てた黒い襟。前は開ける。
          field: within(
            carved(
              lathe([
                [0.385, 0.074, 0.086],
                [0.465, 0.078, 0.084],
              ]),
              lathe([
                [0.36, 0.05, 0.06],
                [0.48, 0.052, 0.058],
              ]),
            ),
            (x, y) => x - 0.02 - Math.max(0, Math.abs(y) - 0.05),
          ),
          ink: (_x, _y, z) => (z > 0.446 ? gold(0.9) : black(1.3)),
        },
      ],
    )
  })

function drapes(
  _b: Form,
  hip: Frame,
  _legs: readonly (readonly [Vec, Vec])[],
  _sway: number,
  bobs: Bobs,
  dt: number,
): readonly Piece[] {
  const hung = (key: string, spot: Frame, long: number, pull: number) =>
    trail(bobs, key, chain(hip, spot), [0, 0, 0], [0, 0, -long], dt, pull, 4, 0.9)
  return [
    [charm(), hung('charm', frame(0.1, 0.17, -0.06), 0.28, 90)],
    [thong(), hung('thong', frame(-0.03, 0.195, -0.06), 0.36, 70)],
    [charm(), hung('charm2', frame(0.085, -0.165, 0.05), 0.28, 110)],
  ]
}

function upperArm(b: Form, side: number): Volume {
  const n = lanky.upper
  const arm = join(
    0.03,
    limb(0, 0, 0, 0, 0, -n, 0.046 * b.limb, 0.036 * b.limb),
    ball(0, 0.006 * side, -0.035, 0.05 * b.limb, 0.05 * b.limb, 0.06),
  )
  return sculpt(
    grain,
    [-0.13, -0.15, -n - 0.07],
    [0.13, 0.15, 0.12],
    [
      { field: arm, ink: flesh },
      // 腕を前へ出しても肩がケープから抜けないよう、腕の上側にも同じ布を重ねる。
      {
        field: within(swell(arm, 0.02), (_x, _y, z) => -n * 0.42 - z),
        ink: (x, y, z) =>
          z < -n * 0.35 ? gold(0.95) : brick(Math.sin(y * 60 + x * 40) > 0.4 ? 0.8 : 1),
      },
      {
        field: within(swell(arm, 0.014), (_x, _y, z) => z + n * 0.62),
        ink: (_x, _y, z) => (z > -n * 0.7 ? iron(0.8) : black(1.2)),
      },
      // 丸い肘当て。
      { field: ball(-0.012, 0.022 * side, -n, 0.046, 0.046, 0.05), ink: iron(1.15) },
      { field: ball(-0.016, 0.058 * side, -n, 0.02, 0.018, 0.02), ink: iron(1.6) },
    ],
  )
}
const bracer = (arm: Field, _side: number, hand: Field): Layer[] => [
  {
    field: within(swell(arm, 0.02), (_x, _y, z) => -0.25 - z),
    ink: (_x, _y, z) => {
      // 三枚の板を重ねた籠手。継ぎ目だけを暗くする。
      const v = -z
      if (Math.abs(v - 0.085) < 0.011 || Math.abs(v - 0.165) < 0.011) return iron(0.5)
      return iron(v < 0.085 ? 1.1 : v < 0.165 ? 0.95 : 1.2)
    },
  },
  { field: swell(hand, 0.005), ink: (x, y, z) => iron(mottle(x, y, z, 30, 5) > 0.5 ? 1.15 : 0.75) },
]

// 腿の帯の高さ。膝のすぐ上。
const bandAt = 0.87
function thigh(b: Form): Volume {
  const n = lanky.thigh
  const limbs = join(
    0.04,
    limb(0, 0, 0, 0.004, 0, -n, 0.088 * (0.5 + 0.5 * b.hip), 0.045),
    ball(0.008, 0, -0.14, 0.096, 0.092, 0.19),
    // 付け根の後ろ。尻の下に段を作らず、腿へなだらかにつなぐ。
    ball(-0.034, 0, -0.13, 0.076, 0.078, 0.12),
    // 横から見た厚み。前は腿の中ほど、後ろは少し下を膨らませる。
    ball(0.022, 0, -0.24, 0.07, 0.06, 0.2),
    ball(-0.022, 0, -0.29, 0.064, 0.056, 0.19),
  )
  const band = -n * bandAt
  return sculpt(
    grain,
    [-0.15, -0.15, -n - 0.06],
    [0.13, 0.15, 0.1],
    [
      // 脚を振った時に付け根が革帯の上へ抜けないよう、上を切り落とす。
      { field: within(limbs, (x, _y, z) => z + x * 0.5 - 0.02), ink: flesh },
      {
        field: within(swell(limbs, 0.01), (_x, _y, z) => Math.abs(z - band) - 0.015),
        ink: black(1.3),
      },
    ],
  )
}
// 腿の帯の外側に付く、小さな金の羽。
const wing = (side: number) =>
  once('elsa-wing' + side, () =>
    sculpt(
      grain,
      [-0.07, -0.08, -0.06],
      [0.05, 0.08, 0.14],
      [
        { field: ball(0, 0, 0, 0.022, 0.018, 0.026), ink: gold(1.3) },
        ...[0.1, 0.07, 0.04].map((up, i) => ({
          field: limb(
            -0.005,
            0.004 * side,
            0,
            -0.02 - i * 0.014,
            (0.018 + i * 0.01) * side,
            up,
            0.0149,
          ),
          ink: gold(i % 2 ? 1 : 1.5),
        })),
      ],
    ),
  )
// すね当ては前だけを覆い、ふくらはぎは肌を見せる。後ろまで覆うと、脚が膝で切れて短く見える。
const top = (x: number) => -0.055 + x * 0.5
// すね当ての後ろの縁。脇の中ほどを前へえぐる。
const rear = (z: number) => -0.02 + 0.03 * Math.max(0, 1 - ((z + 0.2) / 0.085) ** 2)
function shin(b: Form): Volume {
  const n = lanky.shin
  const calf = join(
    0.03,
    limb(0.004, 0, 0, -0.012, 0, -n, 0.041 * b.limb, 0.024),
    ball(-0.03, 0, -0.145, 0.045, 0.038, 0.135),
    ball(0.006, 0, -0.01, 0.046, 0.042, 0.06),
  )
  return sculpt(
    grain,
    [-0.11, -0.11, -n - 0.04],
    [0.13, 0.11, 0.09],
    [
      { field: calf, ink: flesh },
      {
        field: within(
          swell(calf, 0.009),
          (_x, _y, z) => Math.min(Math.abs(z + 0.115), Math.abs(z + n * 0.72)) - 0.012,
        ),
        ink: black(1.3),
      },
      {
        field: within(swell(calf, 0.016), (x, _y, z) =>
          Math.max(z - top(x), -n + 0.045 - z, rear(z) - x),
        ),
        ink: (x, y, z) => {
          if (z > top(x) - 0.02) return iron(1.25)
          if (Math.abs(z + n * 0.58) < 0.011) return iron(0.65)
          return iron((Math.abs(y) < 0.012 ? 1.3 : 1) * (0.92 + mottle(x, y, z, 9, 5) * 0.16))
        },
      },
    ],
  )
}
function foot(_b: Form): Volume {
  const shoe = join(
    0.02,
    limb(-0.04, 0, -0.035, 0.07, 0, -0.045, 0.034, 0.027),
    limb(0.07, 0, -0.047, 0.118, 0, -0.056, 0.026, 0.0149),
  )
  return sculpt(
    grain,
    [-0.11, -0.08, -0.085],
    [0.2, 0.08, 0.1],
    [
      { field: limb(0, 0, 0.03, 0, 0, -0.03, 0.031), ink: flesh },
      {
        field: within(shoe, (_x, _y, z) => z + 0.016),
        ink: (x, y, z) =>
          x > 0.02 && x < 0.085 && z > -0.045 && Math.abs(y) < 0.028 ? gold(1.1) : black(1.2),
      },
    ],
  )
}

const lock: Ink = (x, y, z) =>
  brown(Math.sin(Math.atan2(y + 0.03, x + 0.04) * 9) > 0.45 ? 0.75 : z > 0.25 ? 1.2 : 1)
function crown(skull: Field): Layer[] {
  const cap = within(swell(skull, 0.022), (x, y, z) =>
    // 襟足は短く残し、顔の左だけを開ける。
    Math.max(
      0.075 + Math.max(0, x) * 0.5 - z,
      x - 0.05 - Math.max(0, z - 0.225) * 3 - Math.max(0, y) * 0.8,
    ),
  )
  return [
    // 首まで覆う襟。
    {
      field: limb(-0.012, 0, -0.03, -0.004, 0, 0.055, 0.056, 0.052),
      ink: (x, y, z) => (z > 0.07 ? ivory(0.8) : ribbed(x, y, z, 0)),
    },
    // 見えている左の目と、眉の影。
    { field: ball(0.097, -0.034, 0.178, 0.018, 0.0155, 0.0125), ink: tint(0x2b2a2c, 1, 3) },
    { field: slab(0.096, 0, 0.112, 0.014, 0.018, 0.0105), ink: skin(0.66) },
    // 髪の間から後ろへ伸びる耳。
    ...[-1, 1].map((s) => ({
      field: limb(0.0, 0.085 * s, 0.16, -0.065, 0.142 * s, 0.208, 0.024, 0.0149),
      ink: (_x: number, y: number) => skin(Math.abs(y) > 0.13 ? 1 : 0.85),
    })),
    {
      field: join(
        0.02,
        cap,
        ball(-0.03, 0, 0.225, 0.103, 0.095, 0.085),
        // 右の目に掛かる前髪。分け目から斜めに流す。
        limb(0.06, -0.035, 0.28, 0.098, 0.035, 0.215, 0.03, 0.03),
        limb(0.098, 0.035, 0.215, 0.088, 0.066, 0.1, 0.03, 0.017),
        // 左の頬に沿う細い房。
        limb(0.055, -0.066, 0.25, 0.062, -0.08, 0.1, 0.022, 0.0149),
      ),
      ink: lock,
    },
    // 不揃いに跳ねる毛先。
    {
      field: join(
        0.008,
        limb(-0.07, 0.05, 0.12, -0.125, 0.075, 0.045, 0.028, 0.0149),
        limb(-0.085, 0, 0.12, -0.13, -0.005, 0.03, 0.03, 0.0149),
        limb(-0.07, -0.05, 0.12, -0.115, -0.085, 0.055, 0.028, 0.0149),
        limb(-0.01, 0.082, 0.13, -0.025, 0.112, 0.065, 0.022, 0.0149),
        limb(-0.01, -0.082, 0.13, -0.02, -0.108, 0.07, 0.022, 0.0149),
      ),
      ink: lock,
    },
  ]
}

const outfit: Outfit = {
  key: 'elsa',
  form: { shoulder: 0.84, depth: 0.86, waist: 0.88, hip: 1.03, limb: 0.86 },
  size: 0.95,
  torso,
  skirt: hips,
  upperArm,
  bracer,
  thigh,
  shin,
  foot,
  crown,
  drapes,
  tail: () => [],
}
// 大剣を地面に突いて休む所。体の左前に立てる。
const plant: Vec = [0.3, -0.15, 0]
const resting = (s: Subject, m: Puppet) =>
  s.act || s.guard || s.crouch || s.right || s.left || s.dead !== undefined ? 0 : 1 - m.go
function habit(pose: Pose, s: Subject, m: Puppet) {
  const k = resting(s, m)
  if (!k) return
  // 柄の端。腰の高さは後から足される。
  const high = 1.355 - (lanky.hip - waistline)
  pose.hands[0] = blend(pose.hands[0], [plant[0], plant[1] - 0.01, high], k)
  pose.hands[1] = blend(pose.hands[1], [plant[0], plant[1] + 0.02, high + 0.035], k)
  pose.grip = [true, true]
  pose.elbows = [
    blend(pose.elbows[0], [-0.5, -1, -0.5], k),
    blend(pose.elbows[1], [-0.1, 1, -0.6], k),
  ]
  pose.feet = [
    add(pose.feet[0], [0.03 * k, -0.05 * k, 0]),
    add(pose.feet[1], [-0.05 * k, 0.07 * k, 0]),
  ]
  // 目を合わせず、剣の先へ視線を落とす。
  pose.neck = add(pose.neck, [0.16 * k, 0, -0.28 * k])
}
function extra(out: Volumes, p: Placed, dress: Look['dress'], s: Subject, m: Puppet) {
  out.put(
    cape(),
    trail(m.bobs, 'cape', p.torso, [0, 0, 0.36], [-0.1, 0, -0.16], m.dt, 210, 15, 0.35),
    dress,
  )
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    const hip = at(p.hips, [0, bones.apart * side, 0])
    const leg = bone(hip, p.legs[i][0], along(p.root, [1, 0, 0]), p.size)
    out.put(wing(side), chain(leg, frame(0.015, 0.068 * side, -lanky.thigh * bandAt)), dress)
  }
  // 手提げ灯は腰の後ろに下げる。
  if (!s.left)
    out.put(
      lantern(s.form?.['dark'] !== 1),
      trail(
        m.bobs,
        'lamp',
        chain(p.hips, frame(-0.1, 0.19, 0.0, 0, 0, 0, 0.72)),
        [0, 0, 0],
        [0, 0, -0.3],
        m.dt,
        70,
        3.2,
        1.1,
      ),
      dress,
    )
  if (resting(s, m) > 0.5) {
    const tip = at(p.root, plant),
      tall = cleaverTip * p.size
    out.put(
      cleaver(),
      pointing([tip[0], tip[1], tip[2] + tall], [0, 0, -1], along(p.root, [-1, 0, 0]), p.size),
      dress,
    )
    return
  }
  // 歩く間は背に斜めに負う。
  out.put(cleaver(), chain(p.torso, frame(-0.225, 0.13, 0.36, 0, Math.PI / 2, -0.5)), dress)
}
let look: Look | undefined
export function elsa(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  if (!look) {
    const { bones: own, ...rest } = dressed(outfit)
    const build = { ...rest, bones: { ...lanky, apart: own.apart, shoulders: own.shoulders } }
    look = { build, size: outfit.size, dress: { skin: 0xb48d78 }, habit, extra }
  }
  return human(out, s, m, look, seconds)
}
