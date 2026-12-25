import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  within,
  type Ink,
} from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// ベルタ。鐘を作る人。太い腕と広い肩、焦げた革の前掛け、束ねた灰色の髪、赤茶の服で見分ける。
const brick = woven(0x6b332a, 7, 6, 0.3)
const grey = (v: number) => tint(0x8d8a88, v, 2)
const hide = (v: number) => tint(0x452c1e, v, 3)
const iron = plain(0x4e5258, 6)
const bronze = (v: number) => tint(0x8c6428, v, 6)
// 鋳込みの火の粉で焦げた革。
const apron: Ink = (x, y, z) => {
  const burnt = mottle(x * 0.6, y, z, 10, 21)
  if (burnt > 0.76) return tint(0x1f1614, 1, 1)
  return hide(Math.abs(Math.abs(y) - 0.115) < 0.011 ? 0.6 : 0.95 + mottle(x, y, z, 6, 3) * 0.6)
}
const form: Form = {
  shoulder: 1.14,
  depth: 1.18,
  waist: 1.24,
  hip: 1.16,
  limb: 1.24,
  belly: 0.35,
  chest: 1,
  jaw: 1.06,
  nose: 1,
  head: 1,
  neck: 1.12,
  stoop: 0.01,
}
const skirt = skirted({
  key: 'berta',
  long: 0.58,
  flare: 0.06,
  hip: form.hip,
  ink: brick,
  lining: plain(0x3a241e),
  over: (shell) => [
    {
      field: within(swell(shell, 0.018), (x, y, z) =>
        Math.max(0.02 - x, Math.abs(y) - 0.175, -0.52 - z),
      ),
      ink: apron,
    },
  ],
})
// 帯に差した火挟みと槌。
const tools = () =>
  once('folk/berta/tools', () =>
    sculpt(
      grain,
      [-0.07, -0.08, -0.36],
      [0.1, 0.08, 0.1],
      [
        {
          field: join(
            0,
            limb(0, 0.03, 0.06, 0.02, 0.05, -0.32, 0.0149),
            limb(0.03, 0.03, 0.06, 0, 0.05, -0.32, 0.0149),
          ),
          ink: iron,
        },
        { field: limb(0.01, -0.03, 0.06, 0.01, -0.03, -0.22, 0.018), ink: tint(0x7a5632, 1.1) },
        { field: slab(0.01, -0.03, 0.06, 0.062, 0.03, 0.03, 0.01), ink: iron },
      ],
    ),
  )
// 首に下げた、小さな鐘の見本。
const bell = () =>
  once('folk/berta/bell', () =>
    sculpt(
      grain,
      [-0.04, -0.04, -0.1],
      [0.04, 0.04, 0.02],
      [
        {
          field: lathe([
            [-0.075, 0.034, 0.034],
            [-0.05, 0.022, 0.022],
            [-0.015, 0.018, 0.018],
          ]),
          ink: (_x, _y, z) => bronze(z < -0.06 ? 1.5 : 1.1),
        },
        { field: limb(0, 0, -0.01, 0, 0, 0.01, 0.0149), ink: bronze(0.8) },
      ],
    ),
  )
export const berta: Person = {
  key: 'berta',
  size: 0.965,
  form,
  // 腕に残る、引きつった火傷の跡。右の前腕と左の頬に大きく出す。
  mark: (part, side, base) => (x, y, z, d) => {
    const v = mottle(x, y, z, 9, 11)
    if (part === 'arm' && side > 0 && z < -0.05 && v > 0.42)
      return tint(v > 0.6 ? 0xa85a4a : 0x8a4238, 1, 3)
    if (part === 'head' && y < -0.03 && z < 0.17 && z > 0.06 && v > 0.4) return tint(0x9a5344, 1, 2)
    if (part === 'hand' && v > 0.62) return tint(0x4a3a34, 1, 1)
    return base(x, y, z, d)
  },
  torso: (body) => [
    {
      field: within(
        swell(body, 0.014),
        (x, y, z) => z - 0.4 + Math.max(0, 0.07 - Math.abs(y)) * (x > 0 ? 1.1 : 0),
      ),
      ink: brick,
    },
    {
      field: within(swell(body, 0.03), (x, y, z) =>
        Math.max(0.015 - x, Math.abs(y) - 0.13 + Math.max(0, z - 0.16) * 0.25, z - 0.31),
      ),
      ink: apron,
    },
    {
      field: within(swell(body, 0.026), (x, y, z) =>
        Math.max(
          Math.abs(Math.abs(y) - 0.095 + (x < 0 ? (0.34 - z) * 0.35 : 0)) - 0.0175,
          0.06 - z,
        ),
      ),
      ink: hide(1.5),
    },
    {
      field: within(swell(body, 0.036), (_x, _y, z) => Math.abs(z + 0.005) - 0.026),
      ink: (x, y) => (x > 0.08 && Math.abs(y - 0.02) < 0.035 ? bronze(1.3) : hide(0.65)),
    },
  ],
  hips: (base) => [{ field: swell(base, 0.012), ink: brick }],
  hat: (skull) => [
    {
      field: join(
        0.015,
        within(swell(skull, 0.013), (x, _y, z) => 0.205 - z + x * 0.62),
        // 後ろで束ねた髪と、ほどけた束。
        ball(-0.105, 0, 0.255, 0.052, 0.058, 0.052),
        limb(0.045, 0.07, 0.24, 0.06, 0.08, 0.13, 0.016, 0.0149),
      ),
      ink: (x, y, z) =>
        x < -0.085 && Math.abs(z - 0.25) < 0.012
          ? tint(0x6b332a, 1.2)
          : grey(Math.sin(Math.atan2(y, z - 0.2) * 13 + x * 26) > 0.1 ? 1.1 : 0.62),
    },
    {
      // 額へ上げた、煤けた革の眼当て。
      field: within(swell(skull, 0.024), (x, _y, z) => Math.abs(z - 0.262 - x * 0.35) - 0.014),
      ink: hide(0.8),
    },
    ...[-1, 1].map((s) => ({
      field: ball(0.082, 0.036 * s, 0.288, 0.024, 0.026, 0.024),
      ink: plain(0x3b4a44, 7),
    })),
  ],
  // 肘の上で太く巻いた袖。
  sleeve: (arm, _side, n) => [
    { field: within(swell(arm, 0.014), (_x, _y, z) => -n * 0.8 - z), ink: brick },
    {
      field: within(swell(arm, 0.03), (_x, _y, z) => Math.abs(z + n * 0.76) - 0.027),
      ink: plain(0x86604e),
    },
  ],
  cuff: (arm, side, n) =>
    side < 0
      ? [
          {
            field: within(swell(arm, 0.016), (_x, _y, z) => Math.max(z + n * 0.35, -n * 0.95 - z)),
            ink: (_x, y, z) => hide(Math.abs(y) < 0.012 && Math.sin(z * 150) > 0 ? 0.4 : 1.35),
          },
        ]
      : [
          {
            field: within(swell(arm, 0.013), (_x, _y, z) => Math.abs(z + n * 0.9) - 0.016),
            ink: hide(1.2),
          },
        ],
  hose: (leg, _side, n) => [
    { field: within(swell(leg, 0.01), (_x, _y, z) => -n - z), ink: plain(0x4a4238) },
  ],
  boot: (leg, _side, n) => [
    { field: swell(leg, 0.01), ink: plain(0x5a5046) },
    {
      field: within(
        join(0.02, swell(leg, 0.018), limb(-0.01, 0, -n * 0.5, -0.01, 0, -n, 0.058, 0.05)),
        (_x, _y, z) => z + n * 0.42,
      ),
      ink: plain(0x2f231d, 2),
    },
  ],
  shoe: plain(0x2f231d, 2),
  drapes: (p, bobs, dt) => [
    ...skirt(p, bobs, dt),
    [
      tools(),
      trail(
        bobs,
        'tools',
        chain(p.hips, frame(0.03, 0.2, 0.02, 0.25)),
        [0, 0, 0],
        [0, 0, -0.28],
        dt,
        150,
        7,
        0.6,
      ),
    ],
    [
      bell(),
      trail(
        bobs,
        'bell',
        chain(p.torso, frame(0.165, 0, 0.33)),
        [0, 0, 0],
        [0, 0, -0.08],
        dt,
        140,
        4,
        0.9,
      ),
    ],
  ],
}
