import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt, swell, within, type Ink } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// マティス。渡守の老人。青灰色の長い外套、垂れたつばの帽子、白い髭、竿、結び目を付けた数え紐で見分ける。
const slate = woven(0x46545e, 7, 9, 0.3)
const felt = (v: number) => tint(0x4c4a3a, v)
const white = (v: number) => tint(0xd2cdc2, v, 1)
const cordage = (v: number) => tint(0x9a7f4c, v)
const form: Form = {
  shoulder: 0.98,
  depth: 0.94,
  waist: 1,
  hip: 0.92,
  limb: 0.86,
  belly: 0,
  chest: 0,
  jaw: 0.94,
  nose: 1.5,
  head: 1.02,
  neck: 0.84,
  stoop: 0.09,
}
const coat = skirted({
  key: 'mathis',
  long: 0.7,
  flare: 0.075,
  hip: 1.02,
  ink: (x, y, z, d) =>
    // 裾は沼の水に浸かって黒い。
    z < -0.5 + mottle(x, y, 0, 14, 4) * 0.12 ? tint(0x262c2c, 1, 2) : slate(x, y, z, d),
  open: 0.02,
  grow: 0.03,
  ragged: 0.07,
  lining: plain(0x3a3426),
})
// 沈んだ村の人数だけ結び目を作った紐。何本も束ねて下げる。
const tally = () =>
  once('folk/mathis/tally', () =>
    sculpt(
      grain,
      [-0.05, -0.09, -0.46],
      [0.05, 0.09, 0.04],
      [
        { field: limb(0, -0.05, 0, 0, 0.05, 0, 0.02), ink: cordage(0.7) },
        ...[-0.05, -0.012, 0.028, 0.06].map((y, i) => {
          const long = [0.34, 0.42, 0.28, 0.38][i]!
          return {
            field: join(
              0,
              limb(0, y, 0, 0.01 * (i % 2), y * 1.2, -long, 0.0149),
              ...Array.from({ length: Math.floor(long / 0.062) }, (_, k) =>
                ball(0.01 * (i % 2), y * 1.1, -0.045 - k * 0.062, 0.021),
              ),
            ),
            ink: (_x: number, _y: number, z: number) => {
              const v = (z + 0.045) / 0.062
              return Math.abs(v - Math.round(v)) < 0.3 ? cordage(1.25) : cordage(0.62)
            },
          }
        }),
      ],
    ),
  )
const whiskers = () =>
  once('folk/mathis/beard', () =>
    sculpt(
      grain,
      [-0.06, -0.08, -0.26],
      [0.08, 0.08, 0.05],
      [
        {
          field: join(
            0.02,
            ball(0.004, 0, 0.005, 0.05, 0.062, 0.05),
            limb(0.006, 0.01, -0.02, 0.02, 0.01, -0.2, 0.052, 0.022),
            limb(0.004, -0.022, -0.02, 0.012, -0.03, -0.15, 0.04, 0.018),
          ),
          ink: (x, y, z) => white(Math.sin(y * 130 + z * 22 + x * 30) > 0.1 ? 1.1 : 0.7),
        },
      ],
    ),
  )
const brim = (x: number, y: number) =>
  0.272 + x * 0.14 - Math.max(0, Math.hypot(x, y) - 0.1) ** 1.5 * 1.1
// 舟を押す竿。握りが原点、水へ入る先が -x、先端に鉄の叉がある。
export const pole = () =>
  once('folk/mathis/pole', () =>
    sculpt(
      grain,
      [-1.1, -0.05, -0.05],
      [1.25, 0.05, 0.05],
      [
        {
          field: limb(-1, 0, 0, 1.2, 0, 0, 0.022, 0.019),
          ink: (x, y, z) =>
            tint(0x7a6346, (x < -0.6 ? 0.6 : 0.95) + mottle(x * 0.3, y, z, 40, 3) * 0.3),
        },
        {
          field: join(
            0,
            limb(-1, 0, 0, -1.07, 0.028, 0, 0.018),
            limb(-1, 0, 0, -1.07, -0.028, 0, 0.018),
          ),
          ink: plain(0x4e5258, 5),
        },
        ...[0.12, -0.1].map((at) => ({
          field: within(limb(-1, 0, 0, 1.2, 0, 0, 0.029), (x: number) => Math.abs(x - at) - 0.05),
          ink: ((x) => cordage(Math.floor(x / 0.021) % 2 ? 0.95 : 0.55)) as Ink,
        })),
      ],
    ),
  )
export const mathis: Person = {
  key: 'mathis',
  size: 0.985,
  form,
  mark: (_part, _side, base) => (x, y, z, d) =>
    // 日に焼けた老いた肌の、大きな染み。
    mottle(x, y, z, 15, 31) > 0.76 ? tint(0x7d5842, 1, 1) : base(x, y, z, d),
  torso: (body) => [
    {
      field: within(swell(body, 0.013), (_x, _y, z) => z - 0.4),
      ink: plain(0x6e6654),
    },
    {
      field: within(swell(body, 0.032), (x, y, z) =>
        Math.max(z - 0.41, x > 0 ? 0.014 + Math.max(0, z - 0.2) * 0.35 - Math.abs(y) : -1),
      ),
      ink: slate,
    },
    {
      // 立てた襟。
      field: join(
        0.02,
        limb(0.05, -0.085, 0.4, -0.1, -0.05, 0.47, 0.032),
        limb(0.05, 0.085, 0.4, -0.1, 0.05, 0.47, 0.032),
        limb(-0.1, -0.05, 0.47, -0.1, 0.05, 0.47, 0.036),
      ),
      ink: tint(0x35404a, 1.05),
    },
    {
      field: within(swell(body, 0.042), (_x, y, z) => Math.abs(z - 0.02 + y * 0.08) - 0.017),
      ink: (x, y) => cordage(Math.floor(Math.atan2(y, x) * 14) % 2 ? 1 : 0.55),
    },
  ],
  hips: (base) => [{ field: swell(base, 0.016), ink: slate }],
  hat: (skull) => [
    {
      field: join(
        0.015,
        within(swell(skull, 0.014), (x, _y, z) => Math.max(0.1 - z, x + 0.005)),
        limb(0.085, 0, 0.125, 0.075, 0.05, 0.09, 0.022, 0.016),
        limb(0.085, 0, 0.125, 0.075, -0.05, 0.09, 0.022, 0.016),
      ),
      ink: (x, y, z) => white(Math.sin(Math.atan2(y, x) * 14 + z * 20) > 0.1 ? 1.05 : 0.65),
    },
    {
      field: (x, y, z) =>
        Math.max(Math.hypot(x + 0.02, y) - 0.178, Math.abs(z - brim(x, y)) * 0.8 - 0.0145),
      ink: (x, y, z) => felt(z < brim(x, y) - 0.002 ? 0.5 : 0.85 + mottle(x, y, z, 9, 3) * 0.5),
    },
    {
      field: join(
        0.03,
        ball(-0.005, 0, 0.285, 0.1, 0.088, 0.07),
        ball(-0.03, 0.02, 0.33, 0.06, 0.055, 0.04),
      ),
      ink: (x, y, z) => (z < 0.288 ? cordage(0.75) : felt(0.9 + mottle(x, y, z, 11, 3) * 0.5)),
    },
  ],
  sleeve: (arm) => [{ field: swell(arm, 0.024), ink: slate }],
  cuff: (arm, _side, n) => [
    {
      field: within(
        join(0.01, swell(arm, 0.022), limb(0, 0, -0.1, 0, 0, -n, 0.05, 0.06)),
        (_x, _y, z) => -n * 0.92 - z,
      ),
      ink: (x, y, z, d) => (z < -n * 0.72 ? tint(0x35404a, 1.1) : slate(x, y, z, d)),
    },
  ],
  hose: (leg) => [{ field: swell(leg, 0.014), ink: woven(0x4c4438, 5, 2) }],
  // 膝まである渡守の長靴。
  boot: (leg, _side, n) => [
    {
      field: join(0.02, swell(leg, 0.016), limb(-0.004, 0, -0.03, -0.012, 0, -n, 0.06, 0.05)),
      ink: (x, y, z) => (z > -0.07 ? tint(0x5a4632, 1, 2) : plain(0x2b2621, 3)(x, y, z, 0)),
    },
  ],
  shoe: plain(0x2b2621, 3),
  drapes: (p, bobs, dt) => [
    ...coat(p, bobs, dt),
    [
      tally(),
      trail(
        bobs,
        'tally',
        chain(p.hips, frame(0.09, -0.15, 0.03, -0.5)),
        [0, 0, 0],
        [0, 0, -0.38],
        dt,
        80,
        4,
        0.9,
      ),
    ],
    [
      whiskers(),
      trail(
        bobs,
        'beard',
        chain(p.head, frame(0.108, 0, 0.078)),
        [0, 0, 0],
        [0.045, 0, -0.16],
        dt,
        130,
        9,
        0.6,
      ),
    ],
  ],
}
