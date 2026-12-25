import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import { carved, join, lathe, limb, mottle, sculpt, swell, within } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// ティル。少年。大人の上着を縄で締め、灰と泥を顔に塗って死者の群れに紛れる。
const rust = woven(0x6d4526, 6, 4, 0.35)
const lining = (v: number) => tint(0x8d7a56, v)
const straw = (v: number) => tint(0x9a7a42, v, 1)
const rope = (v: number) => tint(0x8a7448, v)
const form: Form = {
  shoulder: 0.82,
  depth: 0.8,
  waist: 0.8,
  hip: 0.8,
  limb: 0.72,
  belly: 0,
  chest: 0,
  jaw: 0.9,
  nose: 0.7,
  head: 1.14,
  neck: 0.72,
  stoop: 0.02,
}
const tails = skirted({
  key: 'till',
  long: 0.44,
  flare: 0.1,
  hip: 0.98,
  ink: rust,
  open: 0.03,
  grow: 0.034,
  ragged: 0.08,
  lining: (x, y, z) => lining(0.7 + mottle(x, y, z, 20, 2) * 0.4),
})
// 死者の服から裂いた布。匂いを付けるために首へ巻く。
const rag = () =>
  once('folk/till/rag', () =>
    sculpt(
      grain,
      [-0.04, -0.07, -0.34],
      [0.04, 0.07, 0.04],
      [
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(x) - 0.0125,
              Math.abs(y) - 0.045 + z * 0.03,
              z - 0.02,
              -0.24 - mottle(y, 0, 0, 40, 6) * 0.1 - z,
            ),
          ink: (x, y, z) =>
            mottle(x, y, z, 12, 8) > 0.62
              ? tint(0x3a1418, 1.1, 2)
              : tint(0x55606a, z < -0.2 ? 0.7 : 1),
        },
      ],
    ),
  )
export const till: Person = {
  key: 'till',
  size: 0.835,
  form,
  // 灰を塗った顔と手。目の周りだけを黒くする。
  mark: (part, _side, base) => (x, y, z, d) => {
    if (part === 'arm') return base(x, y, z, d)
    if (part === 'hand') return mottle(x, y, z, 16, 3) > 0.5 ? tint(0x6f675c, 1) : base(x, y, z, d)
    if (x > 0.04 && Math.abs(z - 0.19) < 0.03 && Math.abs(Math.abs(y) - 0.036) < 0.026)
      return tint(0x3a3032, 1)
    return mottle(x, y, z, 11, 5) > 0.42 ? tint(0xa59c8c, 1) : base(x, y, z, d)
  },
  torso: (body) => {
    // 肩から余って落ちる、大人の寸法の上着。
    const coat = join(
      0.05,
      swell(body, 0.03),
      limb(0, -0.165, 0.32, 0, 0.165, 0.32, 0.075),
      lathe([
        [-0.1, 0.14, 0.165],
        [0.2, 0.135, 0.17],
        [0.36, 0.09, 0.14],
      ]),
    )
    return [
      {
        field: within(swell(body, 0.012), (_x, _y, z) => z - 0.39),
        ink: plain(0x8a8272),
      },
      {
        field: carved(
          within(coat, (_x, _y, z) => z - 0.4),
          (x, y, z) => Math.max(0.03 - x, Math.abs(y) - 0.028 - Math.max(0, z - 0.1) * 0.22),
        ),
        ink: (x, y, z, d) =>
          // 肘と胸の継ぎ当て。
          x > 0 && y > 0.06 && y < 0.13 && z > 0.12 && z < 0.21
            ? tint(0x54603f, 1)
            : rust(x, y, z, d),
      },
      {
        field: within(swell(coat, 0.014), (_x, y, z) => Math.abs(z - 0.0 - y * 0.12) - 0.016),
        ink: (x, y) => rope(Math.floor(Math.atan2(y, x) * 15) % 2 ? 1.1 : 0.62),
      },
      {
        field: join(
          0.02,
          limb(0.075, -0.1, 0.36, -0.07, -0.06, 0.43, 0.033),
          limb(0.075, 0.1, 0.36, -0.07, 0.06, 0.43, 0.033),
          limb(-0.07, -0.06, 0.43, -0.07, 0.06, 0.43, 0.034),
        ),
        ink: (x, y, z) => tint(0x4d3018, 0.8 + mottle(x, y, z, 24, 2) * 0.6),
      },
    ]
  },
  hips: (base) => [{ field: swell(base, 0.012), ink: woven(0x4a4a50, 5, 3) }],
  hat: (skull) => [
    {
      // 刈らずに伸びた、向きの揃わない髪。
      field: join(
        0.02,
        within(swell(skull, 0.02), (x, y, z) =>
          Math.max(0.165 - z - Math.max(0, -x) * 0.7, x - 0.07 - Math.sin(y * 70) * 0.012),
        ),
        limb(0.03, 0.03, 0.3, 0.085, 0.05, 0.245, 0.022, 0.0149),
        limb(0.04, -0.01, 0.3, 0.1, -0.025, 0.25, 0.022, 0.0149),
        limb(-0.03, -0.03, 0.3, -0.07, -0.07, 0.35, 0.026, 0.0149),
        limb(-0.05, 0.03, 0.29, -0.12, 0.05, 0.31, 0.026, 0.0149),
        limb(-0.08, 0, 0.18, -0.1, 0.01, 0.07, 0.04, 0.02),
      ),
      ink: (x, y, z) => straw(Math.sin(Math.atan2(y, x) * 14 + z * 24) > 0.1 ? 1.12 : 0.62),
    },
  ],
  sleeve: (arm, _side, n) => [
    {
      field: join(0.02, swell(arm, 0.024), limb(0, 0, -0.05, -0.01, 0, -n, 0.062, 0.062)),
      ink: rust,
    },
  ],
  // 手の甲まで隠れる袖。折り返しに裏地を見せる。
  cuff: (_arm, _side, n) => [
    {
      field: within(limb(0, 0, 0.02, 0, 0, -n - 0.03, 0.058, 0.062), (_x, _y, z) => -n - 0.035 - z),
      ink: (x, y, z, d) => (z < -n + 0.045 ? lining(0.95) : rust(x, y, z, d)),
    },
  ],
  hose: (leg, side, n) => [
    {
      field: within(
        swell(leg, 0.016),
        (x, y, z) => -n * (side < 0 ? 1.1 : 0.92) - mottle(x, y, 0, 30, 2) * 0.05 - z,
      ),
      ink: woven(0x4a4a50, 5, 3 + side),
    },
  ],
  boot: (leg, side, n) => [
    // 左は布を巻いただけ、右は拾った大人の長靴。
    side < 0
      ? {
          field: within(swell(leg, 0.013), (_x, _y, z) => z + n * 0.4),
          ink: (_x, y, z) => lining(Math.sin(z * 120 + y * 30) > 0.2 ? 0.95 : 0.55),
        }
      : {
          field: within(
            join(0.02, swell(leg, 0.02), limb(-0.01, 0, -n * 0.45, -0.012, 0, -n, 0.056, 0.048)),
            (_x, _y, z) => z + n * 0.38,
          ),
          ink: plain(0x33251d, 2),
        },
  ],
  shoe: plain(0x3b2d22, 1),
  drapes: (p, bobs, dt) => [
    ...tails(p, bobs, dt),
    [
      rag(),
      trail(
        bobs,
        'rag',
        chain(p.torso, frame(-0.07, -0.05, 0.42, 0.2)),
        [0, 0, 0],
        [-0.03, 0, -0.28],
        dt,
        60,
        5,
        1.1,
      ),
    ],
  ],
}
