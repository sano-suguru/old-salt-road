import { once } from '../core/carvings.ts'
import { grain, hot, tint, warm } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import {
  ball,
  join,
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
import { amber, plain, skirted, woven, type Form, type Person } from './common.ts'

// ハーゲン。血の買い付け人。毛皮の襟の付いた旅の外套、胸に並べた瓶、鍔のない帽子で見分ける。
// 会うたびに体が変わる。0 は普通の商人、1 は手袋の下が光り、2 は目を覆い、腕が太り、3 は地面に根を張る。
type Stage = 0 | 1 | 2 | 3
const plum = woven(0x3d3140, 6, 4, 0.3)
const lining = plain(0x5a3a30)
const fur = (x: number, y: number, z: number) =>
  tint(0x6b533c, 0.55 + mottle(x * 1.6, y * 1.6, z * 0.6, 30, 3) * 0.95)
const shirt = woven(0xa2957d, 8, 5)
const hide = (v: number) => tint(0x3f2a1c, v, 3)
const brass = (v: number) => tint(0x9a7a38, v, 6)
const hose = woven(0x37342f, 5, 2)
const glass: Ink = (_x, y, z) =>
  z > 0.03
    ? tint(0x8a7a5c, 1.1)
    : Math.abs(y) < 0.006
      ? tint(0xe0a060, 1.2, 8)
      : z > -0.03
        ? hot
        : warm
const spent: Ink = (_x, y, z) =>
  z > 0.03 ? tint(0x8a7a5c, 1) : Math.abs(y) < 0.006 ? tint(0xb7c0b4, 1.1, 8) : tint(0x4a5850, 1, 7)
const formOf = (stage: Stage): Form => ({
  shoulder: [1.1, 1.06, 1.16, 1.24][stage]!,
  depth: [1.12, 1.02, 1.08, 1.2][stage]!,
  waist: [1.24, 1.06, 0.98, 1.1][stage]!,
  hip: [1.1, 1.02, 1, 1.1][stage]!,
  limb: [1.06, 1, 1.16, 1.3][stage]!,
  belly: [0.9, 0.35, 0, 0.2][stage]!,
  chest: 0,
  jaw: [1.16, 1.02, 0.94, 0.94][stage]!,
  nose: 1.2,
  head: 1,
  neck: [1.12, 1.1, 1.4, 1.6][stage]!,
  stoop: [0, 0.02, 0.07, 0.09][stage]!,
})
// 胸の帯に差した瓶。飲んだ分だけ空になる。
const bottles = (empty: number) => () =>
  once(`folk/buyer/bottles${empty}`, () =>
    sculpt(
      grain,
      [-0.06, -0.22, -0.2],
      [0.07, 0.22, 0.2],
      Array.from({ length: 5 }, (_, i): Layer[] => {
        const y = -0.15 + i * 0.075,
          z = 0.12 - i * 0.055,
          own =
            (ink: Ink): Ink =>
            (u, v, w, d) =>
              ink(u, v - y, w - z, d)
        return [
          {
            field: join(
              0.006,
              limb(0.012, y, z - 0.045, 0.012, y, z + 0.008, 0.024),
              limb(0.012, y, z, 0.012, y, z + 0.05, 0.0145),
            ),
            ink: own(i < empty ? spent : glass),
          },
          { field: slab(0.004, y, z + 0.002, 0.034, 0.034, 0.012, 0.006), ink: hide(1.1) },
        ]
      }).flat(),
    ),
  )
const bend = (seed: number, long: number, k: number): [number, number, number] => [
  0.07 * Math.sin(k * 1.7 + seed),
  0.06 * Math.sin(k * 1.3 + seed * 2),
  (-long * k) / 5,
]
// 背から垂れる管。自分の体から伸びて、地面を探している。
const vine = (seed: number, long: number) =>
  once(`folk/buyer/vine${seed}`, () =>
    sculpt(
      grain,
      [-0.16, -0.16, -long - 0.06],
      [0.16, 0.16, 0.06],
      [
        {
          field: join(
            0.02,
            ...Array.from({ length: 5 }, (_, i) =>
              limb(
                ...bend(seed, long, i),
                ...bend(seed, long, i + 1),
                0.036 - i * 0.005,
                0.031 - i * 0.005,
              ),
            ),
          ),
          ink: (x, y, z) => {
            const v = mottle(x, y, z * 0.5, 22, seed)
            return v > 0.74 ? hot : v > 0.64 ? warm : tint(0x5b2a22, 0.8 + v * 0.7, 4)
          },
        },
      ],
    ),
  )
// 足元から広がる根。間に、飲み干した瓶が埋まっている。
export const roots = () =>
  once('folk/buyer/roots', () =>
    sculpt(
      grain,
      [-1.05, -1.05, -0.12],
      [1.05, 1.05, 0.62],
      [
        ...Array.from({ length: 11 }, (_, i): Layer => {
          const a = i * 0.571 + 0.2 * Math.sin(i * 3),
            far = 0.62 + 0.32 * Math.abs(Math.sin(i * 2.1)),
            c = Math.cos(a),
            s = Math.sin(a),
            kink = 0.18 * Math.sin(i * 1.9),
            mid: [number, number, number] = [
              c * far * 0.5 - s * kink,
              s * far * 0.5 + c * kink,
              0.05,
            ]
          return {
            field: join(
              0.04,
              limb(c * 0.1, s * 0.1, 0.34, ...mid, 0.085, 0.052),
              limb(...mid, c * far, s * far, -0.04, 0.052, 0.022),
            ),
            ink: (x, y, z) => {
              const v = mottle(x, y, z, 15, i + 2)
              return v > 0.8 ? hot : v > 0.73 ? warm : tint(0x54302a, 0.62 + v * 0.8, 3)
            },
          }
        }),
        ...[
          [0.42, 0.26],
          [0.3, -0.42],
          [-0.36, 0.44],
          [0.6, -0.1],
        ].map(([x = 0, y = 0], i): Layer => ({
          field: join(
            0.008,
            limb(x, y, 0, x + 0.02 * i, y, 0.09, 0.05),
            limb(x + 0.02 * i, y, 0.08, x + 0.03 * i, y, 0.17, 0.024),
          ),
          ink: (u, _v, z) =>
            z > 0.13
              ? tint(0x8a7a5c, 1)
              : Math.abs(u - x) < 0.01
                ? tint(0xb7c0b4, 1.1, 8)
                : tint(0x475248, 1, 7),
        })),
      ],
    ),
  )
const skirtOf = (stage: Stage) =>
  skirted({
    key: `buyer${stage}`,
    long: stage === 3 ? 0.36 : 0.62,
    flare: 0.06,
    hip: formOf(stage).hip * 1.04,
    ink: plum,
    open: 0.05,
    grow: 0.034,
    ragged: 0.03 + stage * 0.04,
    lining,
  })
const all = () => 0
const person = (stage: Stage): Person => {
  const coat = skirtOf(stage)
  const lit = (field: Field, cut: Field = all): Layer[] =>
    stage ? [amber(field, 3 + stage, within(field, cut))] : []
  return {
    key: `buyer/${stage}`,
    size: 1.02,
    form: formOf(stage),
    mark: (part, _side, base) => (x, y, z, d) => {
      if (stage < 2) return base(x, y, z, d)
      // 皮膚が薄くなり、下の血の色が透ける。
      const v = mottle(x, y, z, 9, 11)
      if (v > 0.6) return tint(part === 'head' ? 0x9a4a30 : 0xa04a24, 1.05, 4)
      return v > 0.46 ? tint(0xa27a62, 1, 2) : base(x, y, z, d)
    },
    torso: (body) => [
      { field: within(swell(body, 0.012), (_x, _y, z) => z - 0.4), ink: shirt },
      {
        field: within(swell(body, 0.032), (x, y, z) =>
          Math.max(z - 0.4, x > 0 ? 0.045 + Math.max(0, z - 0.1) * 0.32 - Math.abs(y) : -1),
        ),
        ink: plum,
      },
      {
        field: within(swell(body, 0.05), (_x, y, z) => Math.abs(y * 0.73 + z - 0.2) - 0.028),
        ink: hide(1.2),
      },
      {
        // 毛皮の襟。
        field: join(
          0.04,
          limb(0.09, -0.07, 0.27, 0.02, -0.13, 0.38, 0.045, 0.06),
          limb(0.09, 0.07, 0.27, 0.02, 0.13, 0.38, 0.045, 0.06),
          limb(0.02, -0.13, 0.38, -0.11, -0.08, 0.43, 0.06),
          limb(0.02, 0.13, 0.38, -0.11, 0.08, 0.43, 0.06),
          limb(-0.11, -0.08, 0.43, -0.11, 0.08, 0.43, 0.065),
        ),
        ink: fur,
      },
      ...lit(swell(body, 0.013), (x, y, z) => Math.max(Math.abs(y) - 0.05, 0.16 - z, -x)),
    ],
    hips: (base) => [{ field: swell(base, 0.012), ink: hose }],
    hat: (skull) => [
      {
        field: within(swell(skull, 0.012), (x, _y, z) => Math.max(0.13 - z, x - 0.01)),
        ink: (x, y) => tint(0x4a3a30, Math.sin(y * 120 + x * 30) > 0 ? 1 : 0.6, 1),
      },
      {
        // 整えた口髭。変わった後は伸び放題になる。
        field: join(
          0.008,
          limb(
            0.112,
            -0.004,
            0.134,
            0.09,
            -0.05 - 0.01 * stage,
            0.12 - 0.02 * stage,
            0.017,
            0.0125,
          ),
          limb(0.112, 0.004, 0.134, 0.09, 0.05 + 0.01 * stage, 0.12 - 0.02 * stage, 0.017, 0.0125),
          ...(stage
            ? [
                within(swell(skull, 0.012), (x: number, _y: number, z: number) =>
                  Math.max(z - 0.1, 0.03 - x),
                ),
              ]
            : []),
        ),
        ink: tint(0x4a3a30, 0.95, 1),
      },
      {
        field: join(
          0.03,
          ball(-0.01, 0, 0.285, 0.1, 0.092, 0.05),
          ball(-0.02, 0.012, 0.325, 0.098, 0.096, 0.04),
        ),
        ink: (x, y, z) =>
          z < 0.284 ? fur(x, y, z) : tint(0x40262b, 0.8 + mottle(x, y, z, 9, 3) * 0.5),
      },
      // まぶしさに耐えられず、目に巻いた布。
      ...(stage >= 2
        ? [
            {
              field: within(
                swell(skull, 0.0165),
                (_x: number, y: number, z: number) => Math.abs(z - 0.196 - y * 0.1) - 0.028,
              ),
              ink: ((_x, y, z) =>
                tint(0x8d8068, Math.sin((z + y * 0.2) * 190) > 0 ? 1.05 : 0.7)) as Ink,
            },
          ]
        : []),
      ...lit(swell(skull, 0.002), (_x, _y, z) => z - (stage >= 2 ? 0.17 : 0.075)),
    ],
    sleeve: (arm) => [
      { field: swell(arm, 0.026), ink: plum },
      ...(stage >= 2
        ? [
            {
              field: within(
                swell(arm, 0.03),
                (x: number, y: number, z: number) => 0.7 - mottle(x, y, z, 11, 6),
              ),
              ink: tint(0x9a4020, 1.1, 5),
            },
          ]
        : []),
    ],
    cuff: (arm, side, n, hand) =>
      stage < 2
        ? [
            { field: within(swell(arm, 0.024), (_x, _y, z) => -n * 0.86 - z), ink: plum },
            {
              field: within(swell(arm, 0.04), (_x, _y, z) => Math.abs(z + n * 0.8) - 0.03),
              ink: fur,
            },
            // 1度目の変化は、手袋の縁からもれる光だけ。
            {
              field: within(swell(hand, 0.012), (_x, _y, z) => z + n * 0.9),
              ink: (x, y, z) =>
                stage && (z > -n * 0.93 || mottle(x, y, z, 24, 5) > 0.74) ? hot : hide(0.95),
            },
            ...(side > 0 ? [{ field: ball(0.03, 0.036, -n - 0.05, 0.02), ink: brass(1.3) }] : []),
          ]
        : [
            { field: within(swell(arm, 0.024), (_x, _y, z) => -n * 0.3 - z), ink: plum },
            amber(arm, 5 + side, (_x, _y, z) => z + n * 0.2),
            {
              field: within(swell(hand, 0.006), (x, y, z) => 0.6 - mottle(x, y, z, 19, 4)),
              ink: warm,
            },
          ],
    hose: (leg, _side, n) => [
      { field: within(swell(leg, 0.012), (_x, _y, z) => -n - z), ink: hose },
    ],
    boot: (leg, _side, n) => [
      { field: swell(leg, 0.012), ink: hose },
      {
        field: within(
          join(0.02, swell(leg, 0.018), limb(-0.006, 0, -n * 0.3, -0.012, 0, -n, 0.06, 0.05)),
          (_x, _y, z) => z + n * 0.2,
        ),
        ink: (x, y, z) => hide(z > -n * 0.28 ? 1.6 : 0.75 + mottle(x, y, z, 9, 5) * 0.4),
      },
    ],
    shoe: plain(0x2a1d16, 3),
    drapes: (p, bobs, dt) => [
      ...coat(p, bobs, dt),
      [bottles([0, 2, 4, 5][stage]!)(), chain(p.torso, frame(0.15 - stage * 0.008, 0, 0.17))],
      ...(stage >= 2
        ? [0, 1, 2].map((i): [ReturnType<typeof vine>, ReturnType<typeof chain>] => {
            const long = 0.6 + 0.12 * i
            return [
              vine(i + 1, long),
              trail(
                bobs,
                `vine${i}`,
                chain(p.torso, frame(-0.14, -0.1 + 0.1 * i, 0.3 - 0.05 * (i % 2), 0, -0.35)),
                [0, 0, 0],
                [0, 0, -long],
                dt,
                60,
                4,
                0.7,
              ),
            ]
          })
        : []),
    ],
  }
}
export const buyers = [person(0), person(1), person(2), person(3)] as const
