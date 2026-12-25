import { once } from '../../core/carvings.ts'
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
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Dress } from '../../core/volume.ts'
import { bone, cloth, dull, hot, pit, rust, skin, tint, trim, warm } from '../../dead/rot.ts'
import { hung, strip } from '../../dead/strips.ts'
import { bodied, framed, shaft } from './body.ts'
// 盲目の巨人。目を太い糸で縫われた坑夫で、大きな耳と両手で辺りを探る。
// 体は身長1.8 mほどとして彫り、2.3倍で置く。頭が小さく、手が膝まで届く。
const unit = 1 / 50
export const scale = 2.3
// 炭塵が皮膚に入り込んだ灰色の肌。擦れて残った明るい所を、背と肩に広く取る。
const grime =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 4.5, seed)
    if (v > 0.64) return tint(0x2b282a, 0.9 + v * 0.3, 1)

    return skin(0.72 + v * 0.55, 2)
  }
const body = join(
  0.07,
  lathe(
    [
      [-0.12, 0.13, 0.17],
      [0.02, 0.15, 0.185, 0.02],
      [0.16, 0.155, 0.21, 0.005],
      [0.3, 0.155, 0.25, -0.03],
      [0.4, 0.11, 0.2, -0.05],
      [0.47, 0.06, 0.08, -0.01],
    ],
    2.2,
  ),
  limb(-0.05, -0.26, 0.36, -0.05, 0.26, 0.38, 0.085),
  ball(-0.12, 0.03, 0.34, 0.13, 0.18, 0.13),
  ball(0.08, 0.1, 0.25, 0.09, 0.1, 0.09),
  ball(0.08, -0.1, 0.24, 0.09, 0.1, 0.09),
)
const head = (): Layer[] => {
  const skull = join(
    0.03,
    ball(-0.015, 0, 0.2, 0.1, 0.082, 0.1),
    ball(0.045, 0, 0.13, 0.07, 0.068, 0.055),
    // 張り出した額。
    limb(0.05, -0.04, 0.24, 0.05, 0.04, 0.24, 0.03),
  )
  const mouth = join(
    0.01,
    limb(0.115, -0.034, 0.105, 0.115, 0.034, 0.1, 0.021),
    ball(0.09, 0, 0.1, 0.04, 0.036, 0.022),
  )
  const ears = [-1, 1].flatMap((s) => [
    {
      field: carved(
        ball(-0.02, 0.102 * s, 0.19, 0.05, 0.026, 0.068),
        ball(0.0, 0.122 * s, 0.19, 0.03, 0.02, 0.042),
      ),
      ink: grime(7),
    },
    { field: limb(-0.03, 0.115 * s, 0.24, -0.06, 0.145 * s, 0.27, 0.024, 0.0149), ink: grime(8) },
  ])
  // 膨れて閉じた瞼と、それを上下に跨ぐ縫い糸。
  const lids = [-1, 1].map((s) => ball(0.092, 0.041 * s, 0.186, 0.024, 0.035, 0.024))
  const stitches = [-1, 1].flatMap((s) =>
    [-0.026, 0, 0.026].map((v) =>
      limb(
        0.112 - Math.abs(v) * 0.5,
        0.041 * s + v,
        0.224,
        0.116 - Math.abs(v) * 0.5,
        0.041 * s + v * 1.2,
        0.15,
        0.0149,
      ),
    ),
  )
  return [
    { field: limb(-0.05, 0, -0.1, -0.02, 0, 0.12, 0.085, 0.062), ink: grime(3) },
    // 顔だけは炭塵を拭われ、縫い目が読めるように白く残す。
    { field: carved(skull, mouth), ink: (x, y, z) => skin(0.92 + mottle(x, y, z, 7, 4) * 0.4, 2) },
    {
      field: within(mouth, swell(skull, -0.004)),
      ink: (x) => (x < 0.088 ? hot : x < 0.1 ? warm : pit),
    },
    // 残った歯。
    {
      field: join(
        0,
        ...[-0.028, -0.004, 0.024].map((y, i) =>
          limb(0.112, y, 0.122, 0.115, y, 0.104 + (i % 2) * 0.006, 0.0125, 0.01),
        ),
      ),
      ink: bone(1.1),
    },
    ...ears,
    {
      field: join(0.005, ...lids),
      ink: (x, _y, z) =>
        Math.abs(z - 0.184) < 0.0105
          ? tint(0x1c0d10, 1, 5)
          : x > 0.1
            ? tint(0x8a5650, 1.1, 4)
            : tint(0x5f3f42, 1, 3),
    },
    // limb の太さの下限は粗い画素に合わせてあるので、糸は細め直す。
    { field: swell(join(0, ...stitches), -0.006), ink: tint(0x14100f, 1, 1) },
    // 坑夫の革頭巾。片側が裂けて耳が出ている。
    {
      field: within(swell(skull, 0.016), (x, y, z) =>
        Math.max(0.235 - z + x * 1.1 + Math.abs(y) * 0.15, y - 0.05 - (z - 0.25)),
      ),
      ink: (x, y, z) =>
        Math.abs(y - 0.01) < 0.009 ? dull(0x1c1412) : trim(0.7 + mottle(x, y, z, 12, 5) * 0.5, 2),
    },
  ]
}
export const build = () =>
  bodied('blind', () => {
    const own = grime(2)
    const upper = 0.37,
      fore = 0.36,
      thigh = 0.38,
      shin = 0.36
    return {
      unit,
      room: 1.25,
      bones: framed({
        thigh,
        shin,
        upper,
        fore,
        wide: 0.3,
        tall: [0.39, 0.4],
        neck: [0.13, 0, 0.41],
        head: 1.2,
        apart: 0.13,
      }),
      torso: () => [
        { field: body, ink: own },
        // 肩から斜めに掛けた革の胴掛け。
        {
          field: within(swell(body, 0.022), (x, y, z) => Math.max(z - 0.2 + y * 0.55, -0.02 - x)),
          ink: (x, y, z) => trim(0.62 + mottle(x, y, z, 7, 9) * 0.6, 2),
        },
        {
          field: within(swell(body, 0.034), (_x, y, z) => Math.abs(z - 0.27 + y * 0.6) - 0.028),
          ink: dull(0x241a16, 2),
        },
        // 背に埋まった石と、割れ目の光。
        {
          field: join(
            0.01,
            ball(-0.24, 0.05, 0.36, 0.06, 0.07, 0.06),
            ball(-0.2, -0.1, 0.42, 0.055, 0.06, 0.05),
            ball(-0.23, 0.0, 0.24, 0.045, 0.05, 0.045),
          ),
          ink: (x, y, z) => tint(0x34343a, 0.7 + mottle(x, y, z, 18, 3) * 0.8),
        },
        {
          field: within(swell(body, 0.005), (x, y, z) =>
            Math.max(
              Math.abs(y - 0.0 + Math.sin(z * 24) * 0.025) - 0.013,
              x + 0.05,
              Math.abs(z - 0.28) - 0.17,
            ),
          ),
          ink: warm,
        },
      ],
      pelvis: () => {
        const hips = lathe([
          [-0.18, 0.12, 0.17],
          [-0.02, 0.135, 0.19],
          [0.14, 0.12, 0.16],
        ])
        return [
          { field: hips, ink: own },
          {
            field: swell(hips, 0.018),
            ink: (x, y, z) =>
              cloth(
                (Math.sin(Math.atan2(y, x) * 8) > 0.2 ? 1.05 : 0.62) *
                  (mottle(x, y, z, 5, 3) < 0.35 ? 0.7 : 1),
              ),
          },
          {
            field: within(swell(hips, 0.04), (_x, y, z) => Math.abs(z - 0.05 - y * 0.08) - 0.03),
            ink: (_x, y, z) => (Math.sin((y + z) * 90) > 0 ? tint(0x7a6a4a, 1) : tint(0x453a2a, 1)),
          },
          // 火の消えた坑内灯。
          {
            field: join(
              0,
              slab(0.13, 0.14, -0.05, 0.04, 0.04, 0.055, 0.01),
              limb(0.13, 0.14, 0, 0.12, 0.13, 0.06, 0.013),
            ),
            ink: rust(4),
          },
        ]
      },
      // 縫い目を一本ずつ読ませるため、頭だけを細かい画素で彫る。
      head: () => sculpt(1 / 84, [-0.22, -0.2, -0.13], [0.2, 0.2, 0.34], head()),

      arm: (side) => {
        const f = join(
          0.04,
          shaft(upper, 0.085, 0.062, 0.088),
          ball(0, 0.01 * side, 0.01, 0.115, 0.108, 0.11),
        )
        return [
          { field: f, ink: grime(10 + side) },
          ...(side > 0
            ? [
                {
                  field: within(
                    swell(f, 0.016),
                    (_x: number, _y: number, z: number) => Math.abs(z + 0.24) - 0.05,
                  ),
                  ink: cloth(0.8),
                },
              ]
            : []),
        ]
      },
      hand: (side, grip) => {
        const n = fore
        const arm = shaft(n, 0.064, 0.056, 0.086)
        const palm = slab(0.008, 0, -n - 0.055, 0.042, 0.082, 0.075, 0.034)
        const fingers = [-1.5, -0.5, 0.5, 1.5].flatMap((v) => {
          const y = v * 0.044,
            r = 0.029
          return grip
            ? [
                limb(0.01, y, -n - 0.11, 0.09, y, -n - 0.13, r),
                limb(0.09, y, -n - 0.13, 0.085, y, -n - 0.055, r, 0.024),
              ]
            : [
                limb(0.01, y, -n - 0.12, 0.045, y * 1.25, -n - 0.2, r, 0.027),
                limb(0.045, y * 1.25, -n - 0.2, 0.03, y * 1.4, -n - 0.275, 0.027, 0.021),
              ]
        })
        const thumb = limb(
          0.02,
          -0.07 * side,
          -n - 0.04,
          0.085,
          -0.115 * side,
          -n - 0.12,
          0.032,
          0.025,
        )
        return [
          {
            field: join(0.03, arm, palm),
            ink: (x, y, z, d) =>
              z < -n * 0.8 + mottle(x, y, z, 9, 5) * 0.1
                ? tint(0x332e30, 0.8 + mottle(x, y, z, 8, 2) * 0.6, 2)
                : grime(14 + side)(x, y, z, d),
          },
          {
            field: join(0.006, ...fingers, thumb),
            ink: (x, y, z) => tint(0x3a3335, 0.75 + mottle(x, y, z, 10, 6) * 0.6, 2),
          },
          // 足枷を作り替えた手枷。
          {
            field: (x, y, z) =>
              Math.max(Math.abs(Math.hypot(x, y) - 0.08) - 0.02, Math.abs(z + n * 0.82) - 0.038),
            ink: (x, y, z) => tint(0x4a3c36, 0.7 + mottle(x, y, z, 14, 6) * 0.7, 4),
          },
        ]
      },
      thigh: () => {
        const f = shaft(thigh, 0.112, 0.074, 0.112)
        return [
          { field: f, ink: grime(18) },
          {
            field: within(
              swell(f, 0.018),
              (x, y, z) => -thigh * 0.8 + mottle(x, y, 0, 18, 4) * 0.08 - z,
            ),
            ink: (x, y, z) =>
              cloth(
                (Math.sin(Math.atan2(y, x) * 6) > 0.2 ? 1.05 : 0.6) *
                  (mottle(x, y, z, 5, 8) < 0.35 ? 0.7 : 1),
              ),
          },
        ]
      },
      shin: () => {
        const f = shaft(shin, 0.07, 0.055, 0.076, -0.02)
        return [
          { field: f, ink: grime(20) },
          {
            field: within(swell(f, 0.016), (_x, y, z) =>
              Math.max(z + 0.17 + y * 0.3, Math.sin(z * 75 + y * 20) * 0.02 - 0.004),
            ),
            ink: cloth(0.62),
          },
        ]
      },
      foot: () => [
        {
          field: join(
            0.02,
            limb(-0.06, 0, -0.02, 0.12, 0, -0.03, 0.05, 0.036),
            ...[-1, 0, 1].map((v) =>
              limb(0.1, v * 0.034, -0.035, 0.17, v * 0.042, -0.042, 0.026, 0.02),
            ),
          ),
          ink: grime(22),
        },
      ],
      trail: hung([
        strip('blind/apron', 3, {
          from: [0.16, 0.01, 0.02],
          to: [0.2, 0.02, -0.56],
          wide: 0.15,
          ink: (x, y, z) => trim(0.6 + mottle(x, y, z, 8, 3) * 0.6, 2),
          pull: 50,
        }),
        strip('blind/back', 4, {
          from: [-0.14, 0.02, 0],
          to: [-0.18, 0.02, -0.44],
          wide: 0.13,
          ink: (_x, y) => cloth(Math.sin(y * 50) > 0 ? 1 : 0.55),
          pull: 45,
        }),
      ]),
    }
  })
export const dress: Dress = { skin: 0x8a8882, cloth: 0x4c4638, trim: 0x47342a }
export const rock = () =>
  once('foe/blind/rock', () => {
    const f = carved(
      join(
        0.03,
        ball(0, 0, 0, 0.15, 0.135, 0.125),
        ball(0.05, 0.05, -0.02, 0.12, 0.1, 0.1),
        ball(-0.06, -0.04, 0.05, 0.1, 0.1, 0.08),
      ),
      (x, y, z) => 0.13 - x * 0.7 - z * 0.7 - y * 0.2,
      (x, y, z) => 0.13 + x * 0.6 - y * 0.8 + z * 0.1,
    )
    return sculpt(
      unit,
      [-0.2, -0.2, -0.18],
      [0.22, 0.2, 0.18],
      [
        {
          field: f,
          ink: (x, y, z) =>
            Math.abs(z + x * 0.5 + Math.sin(y * 20) * 0.02) < 0.012
              ? tint(0x6a6a66, 1.1, 3)
              : tint(0x3b3a3e, 0.6 + mottle(x, y, z, 14, 6) * 0.8),
        },
      ],
    )
  })
export const beam = () =>
  once('foe/blind/beam', () =>
    sculpt(
      unit,
      [-0.1, -0.72, -0.1],
      [0.1, 0.72, 0.1],
      [
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(x) - 0.07,
              Math.abs(z) - 0.07,
              Math.abs(y) - 0.62 - mottle(x, 0, z, 40, 3) * 0.12,
            ),
          ink: (x, y, z) =>
            tint(
              0x54422e,
              Math.sin((x + z) * 90 + mottle(x, y * 0.2, z, 9, 2) * 4) > 0 ? 1.05 : 0.6,
            ),
        },
        {
          field: (x, y, z) =>
            Math.max(Math.abs(Math.abs(y) - 0.42) - 0.03, Math.abs(x) - 0.082, Math.abs(z) - 0.082),
          ink: rust(3),
        },
      ],
    ),
  )
