import { once } from '../core/carvings.ts'
import { blood, grain, tint } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import { ball, join, lathe, limb, mottle, sculpt, swell, within, type Ink } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import { amber, plain, skirted, woven, type Form, type Person } from './common.ts'

// リーゼ。薬師。生成りの頭巾と、琥珀の染みた前掛け、暗い緑の服で見分ける。
// 首に巻いた布の下に、琥珀の血管を隠している。
const green = woven(0x33503f, 8, 2)
const moss = (v: number) => tint(0x263b2f, v)
const cream = (v: number) => tint(0xa79a7f, v)
const plait = (v: number) => tint(0x8a6438, v, 2)
const leather = (v: number) => tint(0x4a2f1f, v, 2)
// 前掛けに染みた神の血。裾へ向かって大きな塊にする。
const apron: Ink = (x, y, z) => {
  const stain = mottle(x * 0.5, y, z, 9, 14) + Math.min(0.16, Math.max(0, -z) * 0.35)
  if (stain > 0.8) return tint(0x7a3b10, 1.15, 3)
  if (stain > 0.7) return tint(0x8a6234, 1)
  return cream(Math.sin(y * 62 + Math.sin(z * 7)) > 0.55 ? 0.72 : 0.98)
}
const form: Form = {
  shoulder: 0.9,
  depth: 0.94,
  waist: 0.86,
  hip: 1.02,
  limb: 0.9,
  belly: 0,
  chest: 0.7,
  jaw: 0.88,
  nose: 0.8,
  head: 1,
  neck: 0.86,
  stoop: 0,
}
const skirt = skirted({
  key: 'liese',
  long: 0.74,
  flare: 0.075,
  hip: form.hip,
  ink: green,
  lining: (x, y, z) => tint(0x3b3128, 0.8 + mottle(x, y, z, 14, 2) * 0.5),
  over: (shell) => [
    {
      field: within(swell(shell, 0.014), (x, y, z) =>
        Math.max(0.03 - x, Math.abs(y) - 0.15 - z * 0.04, -0.62 + Math.abs(y) * 0.3 - z),
      ),
      ink: apron,
    },
  ],
})
// 腰に下げた薬瓶の革帯。
const vials = () =>
  once('folk/liese/vials', () =>
    sculpt(
      grain,
      [-0.05, -0.11, -0.2],
      [0.06, 0.11, 0.05],
      [
        { field: limb(0, -0.08, 0.01, 0, 0.08, 0, 0.022), ink: leather(1.3) },
        { field: ball(0.01, -0.062, -0.07, 0.028, 0.028, 0.045), ink: blood },
        { field: ball(0.01, 0, -0.09, 0.03, 0.03, 0.055), ink: plain(0x5b7a5a, 5) },
        { field: ball(0.01, 0.064, -0.066, 0.026, 0.026, 0.04), ink: blood },
        ...[-0.062, 0, 0.064].map((y) => ({
          field: limb(0.01, y, -0.02, 0.01, y, -0.036, 0.0155),
          ink: cream(1),
        })),
      ],
    ),
  )
// 干した薬草の束。
const herbs = () =>
  once('folk/liese/herbs', () =>
    sculpt(
      grain,
      [-0.06, -0.07, -0.26],
      [0.06, 0.07, 0.03],
      [
        { field: limb(0, 0, 0.01, 0, 0, -0.06, 0.017), ink: cream(0.9) },
        {
          field: join(
            0,
            ...[-1, 0, 1].map((i) =>
              limb(0, i * 0.012, -0.05, 0.02 * (i % 2), i * 0.04, -0.21, 0.017, 0.026),
            ),
          ),
          ink: (x, y, z) =>
            tint(z < -0.17 ? 0x6e5a78 : 0x52663a, 0.8 + mottle(x, y, z, 40, 3) * 0.6),
        },
      ],
    ),
  )
const braid = () =>
  once('folk/liese/braid', () =>
    sculpt(
      grain,
      [-0.05, -0.05, -0.36],
      [0.05, 0.05, 0.04],
      [
        {
          field: join(
            0.006,
            ...[0, 1, 2, 3, 4, 5].map((i) =>
              ball(
                0,
                i % 2 ? 0.009 : -0.009,
                -0.02 - i * 0.046,
                0.026 - i * 0.0015,
                0.027 - i * 0.0015,
                0.032,
              ),
            ),
          ),
          ink: (_x, y, z) => plait(Math.sin(z * 68 + y * 60) > 0.1 ? 1.15 : 0.62),
        },
        { field: limb(0, 0, -0.27, 0, 0, -0.33, 0.021, 0.026), ink: plait(0.95) },
        { field: ball(0, 0, -0.27, 0.021), ink: tint(0x7a3b10, 1.3) },
      ],
    ),
  )
export const liese: Person = {
  key: 'liese',
  size: 0.93,
  form,
  // 薬で染まった指先。
  mark: (part, _side, base) => (x, y, z, d) =>
    part === 'hand' && z < -0.33 ? tint(0x8a4a18, 1.1, 2) : base(x, y, z, d),
  torso: (body) => [
    { field: within(swell(body, 0.013), (_x, y, z) => z - 0.4 + Math.abs(y) * 0.1), ink: green },
    {
      // 胸当て。肩から紐で吊る。
      field: within(swell(body, 0.024), (x, y, z) =>
        Math.max(0.02 - x, Math.abs(y) - 0.1 - Math.max(0, 0.1 - z) * 0.5, z - 0.285),
      ),
      ink: apron,
    },
    {
      field: within(swell(body, 0.024), (_x, y, z) =>
        Math.max(Math.abs(Math.abs(y) - 0.088) - 0.0145, 0.27 - z),
      ),
      ink: cream(0.85),
    },
    {
      field: within(swell(body, 0.03), (_x, _y, z) => Math.abs(z - 0.03) - 0.018),
      ink: leather(1.2),
    },
    // 首の左から顎へ、布の縁を越えて伸びる血管。
    amber(limb(-0.01, -0.02, 0.4, 0.01, -0.02, 0.53, 0.05), 6, (_x, y, z) =>
      Math.max(y - 0.004, 0.43 - z),
    ),
    {
      field: join(
        0.02,
        lathe([
          [0.37, 0.09, 0.105],
          [0.42, 0.074, 0.08],
          [0.475, 0.064, 0.066],
        ]),
        ball(0.08, 0.05, 0.385, 0.035, 0.045, 0.03),
      ),
      ink: (x, y, z) =>
        tint(0x7d4a3a, Math.sin(z * 110 + x * 26 + Math.abs(y) * 20) > 0.3 ? 0.66 : 1.1),
    },
  ],
  hips: (base) => [{ field: swell(base, 0.012), ink: green }],
  hat: (skull) => [
    {
      // 額と耳の前に残した髪。
      field: within(swell(skull, 0.011), (x, y, z) =>
        Math.max(0.15 - z, x - 0.075 - Math.abs(y) * 0.35),
      ),
      ink: (x, y, z) => plait(Math.sin(Math.atan2(y, x) * 12 + z * 8) > 0 ? 1.15 : 0.75),
    },
    {
      field: join(
        0.02,
        within(swell(skull, 0.02), (x, _y, z) => 0.232 - z + x * 0.62),
        ball(-0.085, 0, 0.17, 0.05, 0.062, 0.062),
        limb(-0.1, 0, 0.13, -0.135, 0.02, 0.05, 0.03, 0.022),
      ),
      ink: (x, y, z) => cream(Math.sin(y * 48 + z * 30 + x * 20) > 0.5 ? 0.78 : 1.12),
    },
  ],
  sleeve: (arm, _side, n) => [
    { field: within(swell(arm, 0.013), (_x, _y, z) => -n - 0.02 - z), ink: green },
  ],
  // 肘の下までまくった袖と、右手首の薬布。
  cuff: (arm, side) => [
    {
      field: within(swell(arm, 0.022), (_x, _y, z) => -0.075 - z),
      ink: (_x, _y, z) => (z < -0.045 ? cream(0.9) : moss(1.3)),
    },
    ...(side < 0
      ? [
          {
            field: within(
              swell(arm, 0.012),
              (_x: number, _y: number, z: number) => Math.abs(z + 0.19) - 0.03,
            ),
            ink: (_x: number, y: number, z: number) =>
              cream(Math.sin(z * 180 + y * 30) > 0 ? 1.05 : 0.7),
          },
        ]
      : []),
  ],
  hose: (leg, _side, n) => [
    { field: within(swell(leg, 0.01), (_x, _y, z) => -n - z), ink: moss(0.9) },
  ],
  boot: (leg, _side, n) => [
    { field: swell(leg, 0.009), ink: plain(0x4a4238) },
    { field: within(swell(leg, 0.018), (_x, _y, z) => z + n * 0.55), ink: plain(0x3d2a1d, 1) },
  ],
  shoe: plain(0x3d2a1d, 1),
  drapes: (p, bobs, dt) => [
    ...skirt(p, bobs, dt),
    [
      vials(),
      trail(
        bobs,
        'vials',
        chain(p.hips, frame(0.05, 0.165, 0.01, 1.35)),
        [0, 0, 0],
        [0, 0, -0.16],
        dt,
        130,
        6,
        0.7,
      ),
    ],
    [
      herbs(),
      trail(
        bobs,
        'herbs',
        chain(p.hips, frame(0.05, -0.17, 0.02, -0.4)),
        [0, 0, 0],
        [0, 0, -0.22],
        dt,
        90,
        5,
        0.8,
      ),
    ],
    [
      braid(),
      trail(
        bobs,
        'braid',
        chain(p.head, frame(-0.05, 0.07, 0.1)),
        [0, 0, 0],
        [0.02, 0.02, -0.3],
        dt,
        90,
        6,
        0.9,
      ),
    ],
  ],
}
