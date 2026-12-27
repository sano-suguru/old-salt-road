import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { chain, frame } from '../core/rig.ts'
import { ball, join, lathe, limb, mottle, sculpt, swell, within, type Ink } from '../core/sculpt.ts'
import type { Piece } from '../core/figure.ts'
import { trail } from '../core/sway.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// クレメンス。海の向こうの修道士。染めていない灰の長衣、縄の帯、剃った頭、裸足、地面に触れて赤く染まった掌で見分ける。
const ash = woven(0x8b867a, 9, 3, 0.26)
const shade = plain(0x4f4b44)
const cord = (v: number) => tint(0xb7a985, v)
const wax = plain(0xd8c79a, 6)
const form: Form = {
  shoulder: 0.98,
  depth: 0.94,
  waist: 0.94,
  hip: 0.96,
  limb: 0.9,
  belly: 0,
  chest: 0,
  jaw: 0.94,
  nose: 1.1,
  head: 0.99,
  neck: 0.94,
  stoop: 0.03,
}
// 裾は泥と、地面からにじむ血を吸っている。
const hem: Ink = (x, y, z, d) => {
  const wet = mottle(x, y, z * 0.6, 7, 9) * 0.2 - 0.76
  if (z < wet) return tint(0x3b2a24, 0.9 + mottle(x, y, z, 12, 4) * 0.4, 1)
  if (z < wet + 0.06) return tint(0x5d5349, 1)
  return ash(x, y, z, d)
}
const robe = skirted({
  key: 'monk',
  long: 0.82,
  flare: 0.055,
  hip: 1,
  ink: hem,
  grow: 0.03,
  ragged: 0.05,
  lining: shade,
})
// 帯の縄の余り。三つの結び目がある。
const tail = () =>
  once('folk/monk/tail', () =>
    sculpt(
      grain,
      [-0.04, -0.05, -0.46],
      [0.04, 0.05, 0.04],
      [
        {
          field: join(
            0.004,
            limb(0, 0, 0.02, 0, 0, -0.42, 0.0155),
            ...[-0.14, -0.24, -0.34].map((z) => ball(0, 0, z, 0.026, 0.026, 0.024)),
          ),
          ink: (_x, _y, z) => cord(Math.sin(z * 190) > 0 ? 1.05 : 0.62),
        },
      ],
    ),
  )
// 膝をついた時の長衣。膝で前へ張り、裾が地面に広がる。原点は腰。
const pooled = () =>
  once('folk/monk/pooled', () => {
    const shell = join(
      0.07,
      lathe([
        [-0.5, 0.24, 0.27],
        [-0.36, 0.19, 0.23],
        [-0.1, 0.14, 0.18],
        [0.1, 0.115, 0.145],
      ]),
      limb(0.02, -0.09, -0.12, 0.14, -0.11, -0.42, 0.1, 0.11),
      limb(0.02, 0.09, -0.12, 0.14, 0.11, -0.42, 0.1, 0.11),
      // 後ろへ畳んだ脚の上の布。
      limb(-0.05, -0.06, -0.38, -0.42, -0.09, -0.44, 0.13, 0.09),
      limb(-0.05, 0.06, -0.38, -0.42, 0.09, -0.44, 0.13, 0.09),
    )
    return sculpt(
      grain,
      [-0.58, -0.36, -0.54],
      [0.34, 0.36, 0.14],
      [
        {
          field: within(shell, (_x, _y, z) => -0.5 - z),
          ink: (x, y, z, d) =>
            z < -0.46 + mottle(x, y, 0, 9, 4) * 0.05
              ? tint(0x3b2a24, 0.9 + mottle(x, y, z, 12, 4) * 0.4, 1)
              : ash(x * 0.7, y, z, d),
        },
      ],
    )
  })
const person = (low: boolean): Person => ({
  key: low ? 'monk/low' : 'monk',
  size: 1.01,
  form,
  mark: (part, _side, base) => (x, y, z, d) => {
    if (part === 'hand' && z < -0.27)
      return mottle(x, y, z, 16, 3) > 0.34 ? tint(0x4c241c, 1, 2) : tint(0x7d5140, 1, 1)
    return base(x, y, z, d)
  },
  torso: (body) => [
    { field: within(swell(body, 0.026), (_x, _y, z) => z - 0.42), ink: ash },
    {
      // 肩へ下ろした頭巾。
      field: join(
        0.05,
        limb(0.06, -0.1, 0.37, -0.1, -0.09, 0.42, 0.05),
        limb(0.06, 0.1, 0.37, -0.1, 0.09, 0.42, 0.05),
        limb(-0.1, -0.09, 0.42, -0.1, 0.09, 0.42, 0.062),
        ball(-0.15, 0, 0.36, 0.06, 0.1, 0.09),
        limb(0.075, -0.06, 0.35, 0.075, 0.06, 0.35, 0.035),
      ),
      ink: (x, y, z, d) => (z > 0.44 && x > -0.1 ? shade(x, y, z, d) : ash(x, y, z, d)),
    },
    {
      field: within(swell(body, 0.044), (_x, y, z) => Math.abs(z - 0.01 + y * 0.05) - 0.019),
      ink: (x, y) => cord(Math.sin(Math.atan2(y, x) * 34) > 0 ? 1.05 : 0.6),
    },
  ],
  hips: (base) => [{ field: swell(base, 0.02), ink: ash }],
  hat: (skull) => [
    {
      // 頭の周りだけに残した、短い髪。
      field: within(swell(skull, 0.0125), (x, y, z) =>
        Math.max(Math.abs(z - 0.222 - x * 0.16) - 0.026, x - 0.07, 0.035 - Math.hypot(x, y)),
      ),
      ink: (x, y, z) => tint(0x4b3c30, 0.8 + mottle(x, y, z, 30, 2) * 0.6, 1),
    },
    {
      // 伸びかけのひげ。
      field: within(swell(skull, 0.0085), (x, _y, z) => Math.max(z - 0.112, 0.045 - x)),
      ink: (x, y, z) => (mottle(x, y, z, 34, 7) > 0.45 ? tint(0x6b5444, 1) : 0),
    },
  ],
  // 肘から先が広く垂れる袖。蝋が落ちて固まっている。
  sleeve: (arm) => [{ field: swell(arm, 0.028), ink: ash }],
  cuff: (arm, side, n) => [
    {
      field: within(
        join(0.02, swell(arm, 0.022), limb(0, 0, -0.03, -0.012, 0, -n * 0.8, 0.056, 0.078)),
        (_x, _y, z) => -n * 0.8 - z,
      ),
      ink: (x, y, z, d) => {
        if (z < -n * 0.77) return shade(x, y, z, d)
        if (side < 0 && mottle(x, y, z * 0.5, 22, 5) > 0.76) return wax(x, y, z, d)
        return ash(x, y, z, d)
      },
    },
  ],
  // 膝をつくと、腿の上にも衣が張る。
  hose: (leg) => (low ? [{ field: swell(leg, 0.034), ink: ash }] : []),
  boot: (leg, _side, n) =>
    low ? [{ field: within(swell(leg, 0.044), (_x, _y, z) => -n * 0.4 - z), ink: ash }] : [],
  shoe: (x, y, z) =>
    mottle(x, y, z, 14, 2) > 0.55
      ? tint(0x4a2a24, 1, 1)
      : tint(0x9a7760, 0.9 + mottle(x, y, z, 9, 3) * 0.2, 1),
  drapes: (p, bobs, dt) => [
    ...(low ? [[pooled(), p.hips] satisfies Piece] : robe(p, bobs, dt)),
    [
      tail(),
      trail(
        bobs,
        'cord',
        chain(p.skirt, frame(0.15, 0.05, -0.02)),
        [0, 0, 0],
        [0, 0, -0.4],
        dt,
        110,
        5,
        0.6,
      ),
    ],
  ],
})
export const monk = person(false)
export const monkLow = person(true)
