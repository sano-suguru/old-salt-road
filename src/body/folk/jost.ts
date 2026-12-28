import { once } from '../core/carvings.ts'
import { grain, hot, tint } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt, slab, swell, within, type Ink } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// ヨースト。坑夫。灯りを付けた革帽子、煤けた顔、包帯を巻いた左腕、尻に敷く革で見分ける。
const blue = woven(0x3b4654, 6, 3, 0.35)
const hide = (v: number) => tint(0x4a3020, v, 2)
const linen = (v: number) => tint(0xa99c84, v)
const brass = (v: number) => tint(0x8a6a30, v, 5)
const beard = (v: number) => tint(0x3a2c24, v, 1)
const form: Form = {
  shoulder: 1.2,
  depth: 1.2,
  waist: 1.14,
  hip: 0.98,
  limb: 1.24,
  belly: 0.15,
  chest: 0,
  jaw: 1.18,
  nose: 1.25,
  head: 1,
  neck: 1.2,
  stoop: 0.03,
}
const soot =
  (seed: number, much: number, base: Ink): Ink =>
  (x, y, z, d) =>
    mottle(x, y, z, 10, seed) > much ? tint(0x3a302c, 1.05, 1) : base(x, y, z, d)
const bandage: Ink = (_x, y, z) => {
  const v = (z + y * 0.35) / 0.032
  const f = v - Math.floor(v)
  if (mottle(0, y, z, 13, 9) > 0.68) return tint(0x6e2a1c, 1.1, 2)
  return linen(f < 0.25 ? 0.58 : 1.05)
}
const jerkin = skirted({
  key: 'jost',
  long: 0.24,
  flare: 0.02,
  hip: 1.04,
  ink: blue,
  open: 0.012,
  grow: 0.022,
  ragged: 0.03,
})
// 坑道の濡れた床に座るための革。
const seat = () =>
  once('folk/jost/seat', () =>
    sculpt(
      grain,
      [-0.09, -0.18, -0.42],
      [0.05, 0.18, 0.05],
      [
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(x + 0.01 + y * y * -1.2 + z * 0.06) - 0.015,
              Math.hypot(y / 0.155, Math.max(0, -z - 0.2) / 0.19) * 0.155 - 0.155,
              z - 0.02,
            ),
          ink: (x, y, z) => hide(0.75 + mottle(x, y, z, 9, 2) * 0.7),
        },
      ],
    ),
  )
// 腰の工具。小さな槌と楔。
const tools = () =>
  once('folk/jost/tools', () =>
    sculpt(
      grain,
      [-0.06, -0.08, -0.3],
      [0.09, 0.08, 0.05],
      [
        { field: limb(0, 0.02, 0.02, 0, 0.02, -0.25, 0.0155), ink: tint(0x6a4a2c, 1.1) },
        { field: slab(0, 0.02, 0.0, 0.06, 0.026, 0.026, 0.008), ink: plain(0x565a60, 6) },
        {
          field: limb(0.02, -0.035, 0, 0.02, -0.035, -0.16, 0.022, 0.0149),
          ink: plain(0x565a60, 6),
        },
      ],
    ),
  )
const sag = (i: number, n: number): [number, number, number] => [
  0.155 * n,
  0.05 * Math.sin(n * 1.2 + i * 2),
  -0.2 * Math.sin((n / 6) * Math.PI) * (1 - 0.25 * i),
]
// 背から血の管へ伸びる綱。付け根が原点、+x へ伸びる。口金は、後から縫い付けてある。
export const tether = (i: number) =>
  once(`folk/jost/tether${i}`, () =>
    sculpt(
      grain,
      [-0.06, -0.16, -0.34],
      [0.98, 0.16, 0.16],
      [
        {
          field: join(
            0.02,
            ...Array.from({ length: 6 }, (_, k) =>
              limb(...sag(i, k), ...sag(i, k + 1), 0.034 + 0.006 * (k % 2)),
            ),
          ),
          ink: (x, y, z) => {
            const v = mottle(x * 0.5, y, z, 18, i + 3)
            return v > 0.76
              ? hot
              : v > 0.67
                ? tint(0x7a3418, 1.1, 5)
                : tint(0x3a1e1c, 0.75 + v * 0.7, 4)
          },
        },
        { field: slab(0.02, 0, 0, 0.026, 0.05, 0.05, 0.02), ink: brass(0.9) },
        {
          field: slab(0.93, 0.05 * Math.sin(7.2 + i * 2), 0, 0.03, 0.05, 0.05, 0.02),
          ink: brass(0.7),
        },
      ],
    ),
  )
export const jost: Person = {
  key: 'jost',
  size: 0.985,
  form,
  mark: (part, side, base) => soot(3 + side, part === 'head' ? 0.6 : 0.52, base),
  torso: (body) => [
    {
      field: within(
        swell(body, 0.012),
        (x, y, z) => z - 0.4 + Math.max(0, 0.05 - Math.abs(y)) * (x > 0 ? 1.6 : 0),
      ),
      ink: woven(0x7a7262, 8, 5),
    },
    {
      // 袖のない革の胴着。前を紐で締める。
      field: within(swell(body, 0.028), (x, y, z) =>
        Math.max(z - 0.385, x > 0 ? 0.022 + Math.max(0, z - 0.16) * 0.35 - Math.abs(y) : -1),
      ),
      ink: (x, y, z) =>
        hide(
          Math.abs(Math.abs(y) - 0.035) < 0.012 && x > 0
            ? 0.55
            : 0.85 + mottle(x, y, z, 8, 6) * 0.55,
        ),
    },
    {
      field: within(swell(body, 0.036), (_x, y, z) =>
        Math.max(Math.abs(y * 0.85 - z + 0.17) - 0.022),
      ),
      ink: hide(1.7),
    },
    {
      field: within(swell(body, 0.036), (_x, _y, z) => Math.abs(z + 0.02) - 0.024),
      ink: (x, y) => (x > 0.08 && Math.abs(y) < 0.03 ? brass(1.2) : hide(0.6)),
    },
  ],
  hips: (base) => [{ field: swell(base, 0.014), ink: blue }],
  hat: (skull) => [
    {
      field: join(
        0.02,
        within(swell(skull, 0.012), (x, y, z) =>
          Math.max(z - 0.14 - Math.abs(y) * 0.2 + x * 0.1, 0.01 - x),
        ),
        ball(0.075, 0, 0.075, 0.045, 0.052, 0.04),
      ),
      ink: (x, y, z) =>
        x > 0.085 && Math.abs(y) < 0.025 && z > 0.1 ? 0 : beard(0.8 + mottle(x, y, z, 26, 4) * 0.7),
    },
    {
      field: join(
        0.025,
        within(swell(skull, 0.022), (x, _y, z) => 0.228 - z + x * 0.1),
        within(swell(skull, 0.024), (x, _y, z) => Math.max(x + 0.015, 0.06 - z)),
        limb(-0.03, 0, 0.3, -0.05, 0, 0.33, 0.055, 0.035),
      ),
      ink: (x, y, z) =>
        Math.abs(z - 0.245 - x * 0.1) < 0.012
          ? hide(0.5)
          : hide(0.95 + mottle(x, y, z, 9, 4) * 0.5),
    },
    { field: slab(0.12, 0, 0.268, 0.022, 0.03, 0.032, 0.01), ink: brass(1.15) },
    { field: ball(0.147, 0, 0.27, 0.018, 0.022, 0.022), ink: hot },
    { field: limb(0.12, 0, 0.3, 0.115, 0, 0.32, 0.02, 0.016), ink: brass(0.7) },
  ],
  sleeve: (arm, side, n) => [
    side < 0
      ? { field: within(swell(arm, 0.017), (_x, _y, z) => z + n * 0.62), ink: bandage }
      : {
          field: within(swell(arm, 0.02), (_x, _y, z) => Math.abs(z + n * 0.52) - 0.02),
          ink: linen(0.8),
        },
    { field: within(swell(arm, 0.014), (_x, _y, z) => -n * 0.55 - z), ink: woven(0x7a7262, 6, 5) },
  ],
  cuff: (arm, side, n, hand) =>
    side < 0
      ? [
          { field: within(swell(arm, 0.016), (_x, _y, z) => -n - 0.02 - z), ink: bandage },
          {
            field: within(swell(hand, 0.009), (_x, _y, z) => Math.max(z + n, -n - 0.065 - z)),
            ink: bandage,
          },
        ]
      : [
          {
            field: within(swell(arm, 0.016), (_x, _y, z) => Math.abs(z + n * 0.82) - 0.034),
            ink: hide(1.1),
          },
        ],
  hose: (leg, _side, n) => [
    { field: swell(leg, 0.02), ink: blue },
    {
      // 膝の革当て。
      field: within(swell(leg, 0.034), (x, _y, z) => Math.max(-x, z + n - 0.06)),
      ink: hide(1.15),
    },
  ],
  boot: (leg, _side, n) => [
    { field: within(swell(leg, 0.018), (_x, _y, z) => -n * 0.5 - z), ink: blue },
    {
      field: within(
        join(0.02, swell(leg, 0.018), limb(-0.01, 0, -n * 0.45, -0.01, 0, -n, 0.06, 0.05)),
        (_x, _y, z) => z + n * 0.36,
      ),
      ink: (x, y, z) =>
        Math.abs(z + n * 0.42) < 0.014 ? hide(1.4) : plain(0x2b211c, 2)(x, y, z, 0),
    },
  ],
  shoe: plain(0x2b211c, 2),
  drapes: (p, bobs, dt) => [
    ...jerkin(p, bobs, dt),
    [
      seat(),
      trail(
        bobs,
        'seat',
        chain(p.hips, frame(-0.15, 0, 0.02, 0, 0.06)),
        [0, 0, 0],
        [-0.03, 0, -0.36],
        dt,
        110,
        8,
        0.7,
      ),
    ],
    [
      tools(),
      trail(
        bobs,
        'tools',
        chain(p.hips, frame(0.02, 0.19, 0.01, 0.2)),
        [0, 0, 0],
        [0, 0, -0.24],
        dt,
        130,
        6,
        0.6,
      ),
    ],
  ],
}
