import { tint } from '../core/ink.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  slab,
  swell,
  within,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { plain, skirted, woven, type Form, type Person } from './common.ts'

// 城塞の見張りを捨てた4人。同じ綿入れを着ているが、胸の印を切り取り、
// 毛皮、頭巾、前掛け、大きすぎる兜で、離れていても見分けられる。
const quilt = 0x4b4d4a
const padded =
  (c: number, seed: number): Ink =>
  (x, y, z) => {
    // 縦に縫い留めた綿入れ。脇腹ほど汚れる。
    const u = Math.atan2(y, x) * 5.2,
      seam = Math.abs(u - Math.round(u)) < 0.12
    return tint(c, (seam ? 0.56 : 1) * (0.78 + mottle(x, y, z, 7, seed) * 0.42), 1)
  }
const hide = (v: number) => tint(0x4a3626, v, 3)
const iron = (v: number) => tint(0x4c4c4a, v, 18)
const rust = (v: number) => tint(0x6b4230, v, 4)
const metal =
  (seed: number, worn = 0.62): Ink =>
  (x, y, z) =>
    mottle(x, y, z, 12, seed) > worn ? rust(1) : iron(0.72 + mottle(x, y, z, 6, seed) * 0.6)
const fur: Ink = (x, y, z) =>
  tint(
    0x5c5347,
    0.55 + 0.7 * mottle(x * 1.4, y * 1.4, z * 0.7, 26, 4) + mottle(x, y, z, 7, 1) * 0.2,
  )
const grime =
  (seed: number): NonNullable<Person['mark']> =>
  (part, _side, base) =>
  (x, y, z, d) =>
    mottle(x, y, z, part === 'head' ? 11 : 14, seed) > (part === 'hand' ? 0.52 : 0.68)
      ? tint(0x5d4636, 1)
      : base(x, y, z, d)
// 胸の印を切り取った跡。下の麻が見える。
const torn = (body: Parameters<Person['torso']>[0], grow: number): Layer => ({
  field: within(swell(body, grow), (x, y, z) =>
    Math.max(Math.abs(y - 0.03) - 0.058, Math.abs(z - 0.24) - 0.062, 0.02 - x),
  ),
  ink: (x, y, z) => tint(0xb5a88c, 0.8 + mottle(x, y, z, 16, 3) * 0.4),
})
const belt = (body: Parameters<Person['torso']>[0], grow: number): Layer => ({
  field: within(swell(body, grow), (_x, _y, z) => Math.abs(z + 0.005) - 0.022),
  ink: (x, y) => (x > 0.07 && Math.abs(y) < 0.026 ? iron(1.2) : hide(0.7)),
})
const base = (o: Partial<Form>): Form => ({
  shoulder: 1.06,
  depth: 1.04,
  waist: 1.04,
  hip: 1,
  limb: 1.04,
  belly: 0,
  chest: 0,
  jaw: 1.05,
  nose: 1.1,
  head: 0.97,
  neck: 1.04,
  stoop: 0.02,
  ...o,
})
type Suit = {
  key: string
  size: number
  form: Form
  seed: number
  cloth?: number
  long?: number
  over?: (body: Parameters<Person['torso']>[0]) => Layer[]
  hat: Person['hat']
  bare?: boolean
  drapes?: Person['drapes']
}
const suit = (o: Suit): Person => {
  const coat = padded(o.cloth ?? quilt, o.seed),
    hose = woven(0x3d3a37, 5, o.seed),
    wrap = woven(0x7d7159, 0, o.seed)
  const skirt = skirted({
    key: `band/${o.key}`,
    long: o.long ?? 0.3,
    flare: 0.035,
    hip: o.form.hip * 1.03,
    ink: coat,
    open: 0.02,
    grow: 0.028,
    ragged: 0.06,
    lining: plain(0x2f2c29),
  })
  return {
    key: `band/${o.key}`,
    size: o.size,
    form: o.form,
    mark: grime(o.seed),
    torso: (body) => [
      { field: within(swell(body, 0.03), (_x, _y, z) => z - 0.395), ink: coat },
      torn(body, 0.034),
      belt(body, 0.044),
      ...(o.over?.(body) ?? []),
    ],
    hips: (b) => [{ field: swell(b, 0.014), ink: hose }],
    hat: o.hat,
    sleeve: (arm, _side, n) => [
      { field: within(swell(arm, 0.024), (_x, _y, z) => -n - z), ink: coat },
    ],
    cuff: (arm, _side, n) =>
      o.bare
        ? [
            {
              field: within(swell(arm, 0.013), (_x, _y, z) => Math.abs(z + n * 0.62) - 0.06),
              ink: wrap,
            },
          ]
        : [
            { field: within(swell(arm, 0.022), (_x, _y, z) => -n * 0.42 - z), ink: coat },
            {
              field: within(swell(arm, 0.02), (_x, _y, z) => Math.abs(z + n * 0.7) - 0.05),
              ink: hide(1.1),
            },
          ],
    hose: (leg, _side, n) => [
      { field: within(swell(leg, 0.014), (_x, _y, z) => -n - z), ink: hose },
    ],
    boot: (leg, side, n) => [
      { field: swell(leg, 0.012), ink: hose },
      {
        // 脛に巻いた布。左右で高さが違う。
        field: within(
          join(0.02, swell(leg, 0.018), limb(-0.006, 0, -n * 0.4, -0.012, 0, -n, 0.054, 0.046)),
          (_x, _y, z) => z + n * (side > 0 ? 0.2 : 0.34),
        ),
        ink: (x, y, z) => {
          const v = (z + y * 0.35) / 0.045
          return tint(
            0x6a5c48,
            (v - Math.floor(v) < 0.22 ? 0.55 : 1) * (0.8 + mottle(x, y, z, 9, 5) * 0.4),
          )
        },
      },
    ],
    shoe: plain(0x2c211a, 2),
    drapes: (p, bobs, dt) => [...skirt(p, bobs, dt), ...(o.drapes?.(p, bobs, dt) ?? [])],
  }
}
const locks = (c: number, skull: Parameters<Person['hat']>[0], cut: number): Layer => ({
  field: within(swell(skull, 0.013), (x, _y, z) => Math.max(cut - z, x * 1.1 - 0.075)),
  ink: (x, y, z) => tint(c, Math.sin(y * 130 + z * 40 + x * 50) > 0.1 ? 1.1 : 0.62),
})
const beard = (c: number, long: number): Layer => ({
  field: join(
    0.02,
    ball(0.062, 0, 0.088, 0.05, 0.056, 0.036),
    limb(0.085, 0, 0.08, 0.09, 0, 0.08 - long, 0.032, 0.016),
  ),
  ink: (x, y, z) => tint(c, Math.sin(y * 150 + z * 30 + x * 30) > 0 ? 1.05 : 0.62),
})
// 隊長。肩に狼の毛皮を掛け、頭には何も被らない。
export const sergeant = suit({
  key: 'sergeant',
  size: 1.05,
  seed: 2,
  form: base({ shoulder: 1.16, chest: 0.2, neck: 1.12, jaw: 1.12 }),
  long: 0.36,
  over: (body) => [
    {
      field: join(
        0.03,
        within(swell(body, 0.075), (x, _y, z) =>
          Math.max(0.275 - z - Math.max(0, -x) * 0.9, z - 0.43),
        ),
        limb(-0.07, -0.15, 0.36, -0.12, -0.17, 0.12, 0.07, 0.05),
        limb(-0.07, 0.15, 0.36, -0.12, 0.17, 0.1, 0.07, 0.05),
      ),
      ink: fur,
    },
    { field: ball(0.115, 0.055, 0.33, 0.024), ink: iron(1.1) },
  ],
  hat: (skull) => [locks(0x6d675d, skull, 0.2), beard(0x77705f, 0.05)],
})
// 石弓。深い頭巾で目元まで隠し、矢筒を腰に下げる。
export const bolter = suit({
  key: 'bolter',
  size: 1.01,
  seed: 5,
  form: base({ shoulder: 0.95, limb: 0.92, waist: 0.94, jaw: 0.92, nose: 1.4, stoop: 0.07 }),
  cloth: 0x484b41,
  over: (body) => [
    {
      field: within(swell(body, 0.056), (x, _y, z) =>
        Math.max(0.29 - z - Math.abs(x) * 0.3, z - 0.44),
      ),
      ink: woven(0x3c4034, 6, 3),
    },
    {
      field: slab(-0.03, 0.18, -0.08, 0.04, 0.03, 0.11, 0.012),
      ink: (_x, _y, z) => hide(z > 0.01 ? 0.6 : 1.1),
    },
    ...[-0.024, 0, 0.024].map((x) => ({
      field: limb(x - 0.03, 0.18, 0, x - 0.034, 0.182, 0.07, 0.0115),
      ink: tint(0xa79a7c, 1),
    })),
  ],
  hat: (skull) => [
    {
      field: carved(
        join(0.03, swell(skull, 0.036), limb(-0.08, 0, 0.24, -0.2, 0.02, 0.1, 0.045, 0.02)),
        join(0.02, ball(0.15, 0, 0.13, 0.1, 0.058, 0.082)),
      ),
      ink: (x, y, z) => tint(0x3c4034, 0.72 + mottle(x, y, z, 8, 2) * 0.5),
    },
  ],
})
// 斧。首が太く、腹が出ている。片目に布を当て、革の前掛けをしている。
export const axeman = suit({
  key: 'axeman',
  size: 1.1,
  seed: 8,
  form: base({
    shoulder: 1.26,
    depth: 1.2,
    waist: 1.26,
    hip: 1.1,
    limb: 1.26,
    belly: 0.8,
    neck: 1.34,
    jaw: 1.24,
  }),
  cloth: 0x544a40,
  bare: true,
  over: (body) => [
    {
      field: within(swell(body, 0.05), (x, y, z) => Math.max(z - 0.3, Math.abs(y) - 0.12, -x)),
      ink: (x, y, z) => (mottle(x, y, z, 6, 9) > 0.62 ? tint(0x46241c, 1, 3) : hide(1.1)),
    },
    {
      field: within(
        swell(body, 0.052),
        (_x, y, z) => Math.abs(Math.abs(y) - 0.1 + (z - 0.3) * 0.5) - 0.018,
      ),
      ink: hide(0.6),
    },
  ],
  hat: (skull) => [
    beard(0x5a3a24, 0.09),
    {
      field: within(swell(skull, 0.02), (_x, y, z) => Math.abs(z - 0.205 - y * 0.3) - 0.03),
      ink: (x, y, z) => tint(0xb9ab8e, 0.75 + mottle(x, y, z, 14, 3) * 0.5),
    },
  ],
})
// 槍。いちばん若い。借りた兜が大きく、襟巻きに顎を埋めている。
export const spearman = suit({
  key: 'spearman',
  size: 0.98,
  seed: 11,
  form: base({ shoulder: 0.94, limb: 0.9, waist: 0.92, jaw: 0.9, nose: 0.95, neck: 0.92 }),
  over: (body) => [
    {
      field: join(
        0.02,
        limb(0.06, -0.07, 0.42, -0.06, -0.07, 0.45, 0.04),
        limb(0.06, 0.07, 0.42, -0.06, 0.07, 0.45, 0.04),
        limb(0.075, -0.06, 0.42, 0.075, 0.06, 0.42, 0.04),
        limb(-0.07, -0.05, 0.45, -0.07, 0.05, 0.45, 0.038),
        within(swell(body, 0.052), (x, y, z) => Math.max(Math.abs(y + 0.07) - 0.035, 0.16 - z, -x)),
      ),
      ink: woven(0x57432f, 7, 6),
    },
  ],
  hat: (skull) => [
    locks(0x57432c, skull, 0.12),
    {
      // つばの狭い鉄の兜。前後に稜線が通る。
      field: join(
        0.012,
        within(swell(skull, 0.03), (_x, _y, z) => 0.225 - z),
        ball(0.004, 0, 0.29, 0.1, 0.022, 0.034),
        (x, y, z) =>
          Math.max(
            Math.hypot(x * 0.9, y) - 0.142,
            Math.abs(z - 0.236 + Math.hypot(x, y) * 0.42) - 0.0125,
          ),
      ),
      ink: metal(7, 0.72),
    },
  ],
})
