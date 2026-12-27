import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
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
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// ユッタ。隣国の測量士。つばの広い帽子、背に負った図面の筒、肩に掛けた測り縄、短い外套で見分ける。
const ochre = woven(0x57543f, 6, 4, 0.34)
const lining = plain(0x3a3b33)
const shirt = woven(0x9b9079, 8, 5)
const hose = woven(0x42413c, 5, 2)
const hide = (v: number) => tint(0x4d3522, v, 3)
const felt = (v: number) => tint(0x3d3a2e, v)
const hair = (v: number) => tint(0x7a5230, v, 2)
const cord = (v: number) => tint(0xb0a27c, v)
const brass = (v: number) => tint(0x93763a, v, 6)
const form: Form = {
  shoulder: 1,
  depth: 0.98,
  waist: 0.98,
  hip: 1.02,
  limb: 0.98,
  belly: 0,
  chest: 0.7,
  jaw: 0.96,
  nose: 1.15,
  head: 0.98,
  neck: 0.98,
  stoop: 0.02,
}
const coatOf = (lame: boolean) =>
  skirted({
    key: lame ? 'surveyor/lame' : 'surveyor',
    // 傷めた脚に掛からないように、裾を折り込む。
    long: lame ? 0.17 : 0.4,
    flare: 0.05,
    hip: 1.04,
    ink: ochre,
    open: 0.03,
    grow: 0.026,
    ragged: 0.05,
    lining,
  })
// 図面を入れる革の筒。蓋を紐で留め、巻いた紙の端が出ている。
const tube = () =>
  once('folk/surveyor/tube', () =>
    sculpt(
      grain,
      [-0.09, -0.09, -0.42],
      [0.09, 0.09, 0.42],
      [
        {
          field: limb(0, 0, -0.32, 0, 0, 0.27, 0.052),
          ink: (x, y, z) =>
            hide(
              Math.abs(z - 0.2) < 0.014 || Math.abs(z + 0.26) < 0.014
                ? 0.5
                : 1 + mottle(x, y, z, 9, 2) * 0.5,
            ),
        },
        { field: limb(0.012, 0.01, 0.25, 0.02, 0.014, 0.37, 0.03), ink: plain(0xc9bd9c) },
        { field: limb(-0.018, -0.012, 0.25, -0.026, -0.016, 0.33, 0.022), ink: plain(0xb7a988) },
      ],
    ),
  )
// 結び目で長さを測る縄を、輪に束ねた物。
const coil = () =>
  once('folk/surveyor/coil', () =>
    sculpt(
      grain,
      [-0.06, -0.14, -0.3],
      [0.06, 0.14, 0.05],
      [
        {
          field: (x, y, z) =>
            Math.hypot(Math.hypot(y / 0.09, (z + 0.12) / 0.135) * 0.11 - 0.11, x) - 0.026,
          ink: (_x, y, z) => cord(Math.sin(Math.atan2(y, z + 0.12) * 16) > 0.55 ? 0.5 : 1.05),
        },
        ...[0.4, 2.3, 4.1].map((a) => ({
          field: ball(0.012, Math.sin(a) * 0.09, -0.12 + Math.cos(a) * 0.135, 0.026),
          ink: tint(0x7d4132, 1.1),
        })),
      ],
    ),
  )
// 開いた帳面。描くのをやめた後は、図面を膝に広げている。
export const board = () =>
  once('folk/surveyor/board', () =>
    sculpt(
      grain,
      [-0.16, -0.2, -0.04],
      [0.16, 0.2, 0.05],
      [
        { field: slab(0, 0, 0, 0.12, 0.165, 0.0145), ink: hide(0.9) },
        {
          field: slab(0, 0, 0.02, 0.108, 0.15, 0.0145),
          // 島の輪郭の線。内側は白いまま残してある。
          ink: (x, y) => {
            const r = Math.hypot(x / 0.075, y / 0.115),
              edge = 1 + 0.18 * Math.sin(Math.atan2(y, x) * 5 + 0.6)
            return Math.abs(r - edge) < 0.12 ? tint(0x3a302a, 1) : tint(0xb0a78e, 1)
          },
        },
      ],
    ),
  )
const brim = (x: number, y: number) =>
  0.262 + x * 0.05 + Math.abs(y) * 0.14 - Math.max(0, Math.hypot(x, y) - 0.1) * 0.12
const linen: Ink = (_x, y, z) => {
  const v = (z + y * 0.3) / 0.034,
    f = v - Math.floor(v)
  if (mottle(0, y, z, 12, 4) > 0.7) return tint(0x6e2a1c, 1.1, 2)
  return tint(0xb3a68c, f < 0.25 ? 0.6 : 1.05)
}
const person = (lame: boolean, coat = coatOf(lame)): Person => ({
  key: lame ? 'surveyor/lame' : 'surveyor',
  size: 1,
  form,
  // 炭で汚れた指先。
  mark: (part, _side, base) => (x, y, z, d) =>
    part === 'hand' && mottle(x, y, z, 14, 6) > 0.56 ? tint(0x3b3430, 1.1, 1) : base(x, y, z, d),
  torso: (body) => [
    { field: within(swell(body, 0.012), (_x, _y, z) => z - 0.41), ink: shirt },
    {
      field: within(swell(body, 0.03), (x, y, z) =>
        Math.max(z - 0.4, x > 0 ? 0.026 + Math.max(0, z - 0.12) * 0.36 - Math.abs(y) : -1),
      ),
      ink: ochre,
    },
    {
      // 肩から斜めに掛けた帯。筒を背で支える。
      field: within(swell(body, 0.044), (_x, y, z) => Math.abs(y * 1.05 + z - 0.2) - 0.02),
      ink: hide(1.35),
    },
    {
      field: within(swell(body, 0.044), (_x, _y, z) => Math.abs(z + 0.01) - 0.02),
      ink: (x, y) => (x > 0.08 && Math.abs(y) < 0.026 ? brass(1.2) : hide(0.7)),
    },
    {
      // 首に巻いた布。
      field: join(
        0.02,
        limb(0.055, -0.06, 0.4, -0.06, -0.06, 0.44, 0.032),
        limb(0.055, 0.06, 0.4, -0.06, 0.06, 0.44, 0.032),
        limb(-0.06, -0.06, 0.44, -0.06, 0.06, 0.44, 0.032),
        limb(0.055, -0.06, 0.4, 0.055, 0.06, 0.4, 0.034),
      ),
      ink: woven(0x7f4636, 5, 8),
    },
  ],
  hips: (base) => [{ field: swell(base, 0.012), ink: hose }],
  hat: (skull) => [
    {
      // 首の後ろで一つに結んだ髪。
      field: join(
        0.014,
        within(swell(skull, 0.014), (x, _y, z) => Math.max(0.1 - z, x - 0.02)),
        limb(-0.09, 0, 0.16, -0.12, 0.03, 0.02, 0.03, 0.02),
        limb(0.062, -0.062, 0.24, 0.05, -0.074, 0.12, 0.0149),
      ),
      ink: (x, y, z) => hair(Math.sin(y * 120 + z * 30 + x * 40) > 0.1 ? 1.1 : 0.66),
    },
    {
      field: (x, y, z) =>
        Math.max(Math.hypot(x * 0.96, y) - 0.198, Math.abs(z - brim(x, y)) * 0.86 - 0.0145),
      ink: (x, y, z) => felt(z < brim(x, y) - 0.002 ? 0.5 : 0.95 + mottle(x, y, z, 9, 3) * 0.6),
    },
    {
      field: join(
        0.03,
        ball(-0.004, 0, 0.285, 0.094, 0.085, 0.07),
        ball(-0.02, 0, 0.35, 0.06, 0.05, 0.03),
      ),
      ink: (x, y, z) => (z < 0.292 ? tint(0xa0937a, 0.95) : felt(1 + mottle(x, y, z, 11, 3) * 0.5)),
    },
  ],
  sleeve: (arm, _side, n) => [
    { field: within(swell(arm, 0.022), (_x, _y, z) => -n * 0.96 - z), ink: ochre },
  ],
  cuff: (arm, _side, n) => [
    { field: within(swell(arm, 0.014), (_x, _y, z) => -n * 0.62 - z), ink: shirt },
    { field: within(swell(arm, 0.024), (_x, _y, z) => Math.abs(z + 0.05) - 0.05), ink: ochre },
  ],
  hose: (leg, _side, n) => [{ field: within(swell(leg, 0.013), (_x, _y, z) => -n - z), ink: hose }],
  boot: (leg, side, n) => {
    const boot: Layer[] = [
      { field: swell(leg, 0.012), ink: hose },
      {
        field: within(
          join(0.02, swell(leg, 0.018), limb(-0.006, 0, -n * 0.3, -0.012, 0, -n, 0.056, 0.048)),
          (_x, _y, z) => z + n * 0.28,
        ),
        ink: (x, y, z) =>
          hide(Math.abs(z + n * 0.34) < 0.016 ? 0.5 : 0.8 + mottle(x, y, z, 9, 5) * 0.5),
      },
    ]
    // 右の脛に当てた添え木と、にじんだ布。
    return lame && side > 0
      ? [
          { field: swell(leg, 0.012), ink: hose },
          {
            field: within(swell(leg, 0.026), (_x, _y, z) => Math.abs(z + n * 0.52) - 0.15),
            ink: linen,
          },
          ...[-1, 1].map((k) => ({
            field: slab(-0.005, 0.066 * k, -n * 0.52, 0.02, 0.0125, 0.185, 0.008),
            ink: tint(0x7a5c3a, 1.1),
          })),
        ]
      : boot
  },
  shoe: plain(0x33261c, 2),
  drapes: (p, bobs, dt) => [
    ...coat(p, bobs, dt),
    [tube(), chain(p.torso, frame(-0.165, -0.02, 0.2, 0, 0, 0.62))],
    [coil(), chain(p.torso, frame(0.03, 0.19, 0.3, 0.1))],
  ],
})
export const surveyor = person(false)
export const surveyorLame = person(true)
