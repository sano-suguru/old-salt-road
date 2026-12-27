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
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Vec } from '../../core/rig.ts'
import { bone, dull, hot, pit, skin, tint, warm } from '../../dead/rot.ts'
import { hung, strip } from '../../dead/strips.ts'
import { bodied, framed, mitt, shaft, soleOf } from './body.ts'
import { mantle, sheet } from './cloth.ts'

// 徴兵官オズヴァルト。黒い官服の痩せた役人が、骨と木を腱で縛った巻き上げ機を背負う。
// 体は身長1.85 mとして彫り、大きくして置く。巻き上げ機は胴の座標で彫る。
const unit = 1 / 60
const robe = 0x1d1917
const pallid: Ink = (x, y, z) => skin(0.85 + mottle(x, y, z, 9, 4) * 0.35, 2)
const cloth =
  (seed: number, c = robe): Ink =>
  (x, y, z) =>
    tint(c, 0.6 + mottle(x, y, z * 0.4, 12, seed) * 0.5 + mottle(x, y, z, 5, seed + 3) * 0.3, 1)
const fur: Ink = (x, y, z) => tint(0x40362b, 0.45 + mottle(x, y, z * 0.6, 30, 6) * 0.9)
const ivory =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 8, seed),
      w = mottle(x, y, z, 24, seed + 2)
    return v > 0.7 ? tint(0x3b2c22, 0.7 + w * 0.6, 1) : bone(0.42 + v * 0.45 + w * 0.15)
  }
const timber =
  (seed: number): Ink =>
  (x, y, z) =>
    tint(0x2b2118, 0.55 + mottle(x * 1.4, y * 1.4, z * 0.4, 16, seed) * 0.8, 1)
// 神の腱。乾いた白い筋の間に、生の赤みが残る。
export const gut =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 14, seed)
    return v > 0.68 ? tint(0x3f1f1b, 0.8 + v * 0.4, 5) : tint(0x7d6c56, 0.45 + v * 0.7, 5)
  }

// 関節から関節へ、点をつないだ太さの変わる棒。
const path = (k: number, r: readonly number[], ...p: readonly Vec[]): Field =>
  join(
    k,
    ...p.slice(1).map((b, i) => limb(...p[i]!, ...b, r[i] ?? r.at(-1)!, r[i + 1] ?? r.at(-1)!)),
  )
// 腱で縛った継ぎ目。
const lash = (x: number, y: number, z: number, r: number): Field =>
  join(
    0.012,
    limb(x - r * 0.5, y - r, z - r * 0.7, x + r * 0.4, y + r, z + r * 0.6, 0.02),
    limb(x - r * 0.5, y + r, z - r * 0.6, x + r * 0.4, y - r, z + r * 0.7, 0.02),
    ball(x, y, z, r * 0.95, r * 0.95, r * 0.85),
  )
export const tip: Vec = [0.66, -0.42, 1.5]
export const axle: Vec = [-0.4, 0, 0.62]
// 背負う枠。左の柱は巨人の腿の骨、右は折れた梁で、上から肋骨が前へ張り出す。
export const rack = (whole: boolean) =>
  once(`foe/oswald/rack${whole}`, () => {
    const femur = join(
      0.05,
      path(
        0.05,
        [0.062, 0.045, 0.05],
        [-0.15, -0.28, -0.24],
        [-0.27, -0.33, 0.45],
        [-0.33, -0.36, 1.14],
      ),
      ball(-0.33, -0.31, 1.19, 0.085, 0.07, 0.07),
      ball(-0.34, -0.42, 1.17, 0.07, 0.06, 0.065),
      ball(-0.13, -0.28, -0.27, 0.075, 0.08, 0.06),
    )
    const beam = path(0.02, [0.05, 0.046], [-0.14, 0.29, -0.28], [-0.35, 0.36, whole ? 1.28 : 0.9])
    const cross = path(0.02, [0.04, 0.045], [-0.31, -0.5, 1.02], [-0.33, 0.52, 1.1])
    const low = path(0.02, [0.034], [-0.2, -0.36, -0.06], [-0.22, 0.38, -0.12])
    const brace = path(0.02, [0.03], [-0.25, -0.34, 0.2], [-0.36, 0.34, 1.0])
    const rib = path(
      0.04,
      whole ? [0.07, 0.066, 0.055, 0.036] : [0.07, 0.055, 0.03],
      [-0.34, -0.2, 0.98],
      [-0.28, -0.26, 1.4],
      [whole ? 0.08 : -0.14, -0.34, 1.64],
      ...(whole ? [[0.44, -0.4, 1.66] as Vec, tip] : []),
    )
    // 折れた二本目の肋骨。
    const stub = path(
      0.03,
      [0.045, 0.026],
      [-0.34, 0.2, 1.06],
      [-0.3, 0.24, 1.34],
      [-0.18, 0.27, 1.46],
    )
    const joints = join(
      0.01,
      lash(-0.32, -0.35, 1.04, 0.088),
      lash(-0.34, 0.36, 1.08, 0.08),
      lash(-0.34, -0.2, 1.04, 0.085),
      lash(-0.21, -0.32, -0.07, 0.08),
      lash(-0.21, 0.32, -0.1, 0.075),
      ...(whole ? [lash(0.64, -0.42, 1.52, 0.05)] : []),
    )
    // 胴から肋骨の先へ張った腱。
    const lines = whole
      ? join(
          0.004,
          ...[-0.16, -0.05, 0.07, 0.18].map((y, i) =>
            path(
              0.004,
              [0.0155],
              [axle[0] - 0.12, y, axle[2] + 0.1],
              [-0.24, y * 0.4 - 0.26, 1.49 + i * 0.008],
              [0.1, -0.34 + y * 0.16, 1.72],
              [0.64, -0.42 + y * 0.12, 1.57],
            ),
          ),
        )
      : undefined
    const straps = join(
      0.01,
      path(
        0.03,
        [0.028],
        [-0.22, -0.16, 0.5],
        [-0.02, -0.17, 0.5],
        [0.13, -0.14, 0.26],
        [0.02, -0.2, 0.02],
      ),
      path(
        0.03,
        [0.028],
        [-0.22, 0.16, 0.5],
        [-0.02, 0.17, 0.48],
        [0.13, 0.14, 0.24],
        [0.02, 0.2, 0.0],
      ),
    )
    return sculpt(
      1 / 54,
      [-0.62, -0.62, -0.4],
      [0.78, 0.62, 1.8],
      [
        { field: straps, ink: dull(0x241912, 2) },
        { field: beam, ink: timber(3) },
        { field: join(0, cross, low, brace), ink: timber(6) },
        { field: femur, ink: ivory(2) },
        { field: join(0, rib, stub), ink: ivory(5) },
        { field: joints, ink: gut(7) },
        ...(lines ? [{ field: lines, ink: gut(9) }] : []),
      ],
    )
  })
const wound: Field = (x, y, z) => {
  const l = Math.hypot(x, z)
  const lump = 0.05 * Math.sin(y * 15 + 1) + 0.03 * mottle(x, y, z, 9, 4)
  return Math.max(
    l - 0.165 - lump - 0.012 * Math.abs(Math.sin(y * 58 + Math.atan2(z, x))),
    Math.abs(y + 0.0) - 0.25,
  )
}
const cheek =
  (y: number, r: number, seed: number): Field =>
  (x, v, z) => {
    const a = Math.atan2(z, x)
    return Math.max(
      Math.hypot(x, z) - r * (1 + 0.1 * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 5 + seed)),
      Math.abs(v - y) - 0.026,
    )
  }
const wrapped =
  (burnt: number): Ink =>
  (x, y, z, d) => {
    const v = mottle(x, y, z, 13, 8)
    if (burnt && v < burnt * 0.17)
      return v < burnt * 0.17 - 0.09 ? tint(0x110d0b, 1) : v < burnt * 0.17 - 0.045 ? warm : hot
    return gut(11)(x, y, z, d)
  }
// 腱を巻いた胴。右の端へ梃子の棒を挿し、棒を押し下げて回す。burnt は焼けた段階（0〜3）。
export const drum = (burnt: number, whole: boolean) =>
  once(`foe/oswald/drum${burnt}${whole}`, () => {
    const core = limb(0, -0.33, 0, 0, 0.47, 0, 0.07)
    const bars = join(
      0,
      ...[0.2, 1.75, 3.4, 4.9].map((a, i) =>
        limb(
          0,
          0.41 + 0.01 * i,
          0,
          Math.cos(a) * (0.42 - 0.07 * (i % 2)),
          0.42,
          Math.sin(a) * (0.42 - 0.07 * (i % 2)),
          0.03,
          0.024,
        ),
      ),
    )
    return sculpt(
      1 / 56,
      [-0.48, -0.42, -0.48],
      [0.48, 0.52, 0.48],
      [
        { field: core, ink: timber(8) },
        ...(whole ? [{ field: wound, ink: wrapped(burnt) }] : []),
        { field: cheek(-0.28, 0.27, 1), ink: timber(9) },
        { field: cheek(0.29, 0.25, 3), ink: timber(10) },
        { field: bars, ink: (x, y, z, d) => (x > 0 === z > 0 ? ivory(4) : timber(12))(x, y, z, d) },
      ],
    )
  })
// 張った腱の一節。長さ1 mで彫り、x だけを伸ばして置く。
export const sinew = () =>
  once('foe/oswald/sinew', () =>
    sculpt(
      1 / 40,
      [0, -0.08, -0.08],
      [1, 0.08, 0.08],
      [
        {
          field: (x, y, z) => Math.hypot(y, z) - 0.022 - 0.024 * mottle(x, y, z, 7, 3),
          ink: gut(17),
        },
      ],
    ),
  )
// 梃子の棒。巨人の細い骨に、腱を掛ける鉄の鉤が付く。握る所が原点で、鉤が +x。
export const gaff = () =>
  once('foe/oswald/gaff', () => {
    const shank = join(
      0.03,
      path(0.03, [0.036, 0.028, 0.03], [-0.9, 0, 0], [0.1, 0.012, 0], [1.12, 0, 0]),
      ball(-0.93, 0.02, 0, 0.065, 0.045, 0.05),
      ball(-0.94, -0.03, 0, 0.055, 0.04, 0.045),
    )
    const hook = path(
      0.01,
      [0.026, 0.024, 0.021, 0.0149],
      [1.06, 0, 0],
      [1.36, 0.01, 0],
      [1.44, -0.09, 0],
      [1.38, -0.2, 0],
      [1.26, -0.23, 0],
    )
    return sculpt(
      1 / 60,
      [-1.02, -0.3, -0.1],
      [1.5, 0.12, 0.1],
      [
        { field: shank, ink: ivory(14) },
        { field: hook, ink: (x, y, z) => tint(0x4a4a4c, 0.6 + mottle(x, y, z, 15, 3) * 0.7, 5) },
        {
          field: join(0.01, lash(1.08, 0, 0, 0.05), limb(-0.12, 0, 0, 0.12, 0.012, 0, 0.044)),
          ink: gut(15),
        },
      ],
    )
  })

const body = join(
  0.05,
  lathe([
    [-0.12, 0.1, 0.14],
    [0.02, 0.095, 0.125],
    [0.18, 0.105, 0.15, -0.01],
    [0.32, 0.105, 0.175, -0.04],
    [0.4, 0.08, 0.14, -0.04],
    [0.47, 0.045, 0.055, 0.0],
  ]),
  limb(-0.05, -0.19, 0.37, -0.05, 0.19, 0.37, 0.055),
)
const collar: Field = (x, y, z) =>
  Math.max(
    Math.abs(Math.hypot((x + 0.02) * 1.05, y * 0.62) - 0.11 - (0.42 - z) * 0.18) - 0.036,
    Math.abs(z - 0.38) - 0.07,
  )
const torso = (): Layer[] => {
  // 首から提げた認識票。白い石の札を糸に通してある。
  const tags = [-0.1, -0.068, -0.035, 0, 0.035, 0.068, 0.1].map((y, i) =>
    slab(0.135 - y * y * 4, y, 0.2 + y * y * 9 - (i % 2) * 0.012, 0.0155, 0.0155, 0.026, 0.006),
  )
  return [
    { field: swell(body, 0.014), ink: cloth(3) },
    // 前の合わせを留める角釦と、縁の毛皮。
    {
      field: within(swell(body, 0.03), (x, y) => Math.max(Math.abs(y - 0.02) - 0.026, 0.03 - x)),
      ink: fur,
    },
    {
      field: within(swell(body, 0.032), (_x, _y, z) => Math.abs(z + 0.06) - 0.024),
      ink: dull(0x3a2a1c, 2),
    },
    { field: collar, ink: fur },
    { field: join(0, ...tags), ink: bone(0.95) },
  ]
}
const brim: Field = (x, y, z) =>
  Math.max(Math.hypot(x + 0.03, y) - 0.112, Math.abs(z - 0.258 - y * 0.2 - x * 0.2) - 0.017)
const head = (): Layer[] => {
  // 頬のこけた長い顔。顎が細く、鼻が下へ垂れる。
  const skull = join(
    0.03,
    ball(-0.015, 0, 0.21, 0.085, 0.07, 0.09),
    ball(0.045, 0, 0.13, 0.042, 0.042, 0.07),
    limb(0.055, 0, 0.09, 0.07, 0, 0.045, 0.03, 0.02),
  )
  const nose = limb(0.08, 0, 0.2, 0.122, 0.004, 0.132, 0.014, 0.017)
  const sockets = join(
    0,
    ball(0.082, -0.031, 0.188, 0.028, 0.02, 0.017),
    ball(0.082, 0.031, 0.188, 0.028, 0.02, 0.017),
  )
  const cheeks = join(
    0,
    ball(0.07, -0.06, 0.12, 0.03, 0.022, 0.04),
    ball(0.07, 0.06, 0.12, 0.03, 0.022, 0.04),
  )
  // 役人の丸い布の帽子。耳当てが垂れ、頂は後ろへ潰れている。
  const crown = join(
    0.03,
    lathe([
      [0.24, 0.096, 0.084, -0.02],
      [0.29, 0.092, 0.084, -0.035],
      [0.31, 0.06, 0.055, -0.045],
    ]),
    ball(-0.085, 0.02, 0.27, 0.06, 0.07, 0.045),
  )
  const flaps = join(
    0,
    slab(-0.035, -0.086, 0.15, 0.045, 0.014, 0.1, 0.012),
    slab(-0.035, 0.086, 0.165, 0.045, 0.014, 0.085, 0.012),
  )
  return [
    { field: limb(-0.03, 0, -0.08, -0.01, 0, 0.12, 0.046, 0.042), ink: pallid },
    { field: carved(join(0.012, skull, nose), sockets, cheeks), ink: pallid },
    { field: within(sockets, swell(skull, -0.004)), ink: (_x, _y, z) => (z < 0.183 ? warm : pit) },
    {
      field: within(limb(0.09, -0.022, 0.09, 0.09, 0.022, 0.092, 0.0149), swell(skull, 0.001)),
      ink: pit,
    },
    { field: join(0, crown, flaps), ink: cloth(20, 0x181412) },
    { field: brim, ink: fur },
    // 耳に挟んだ羽根の筆。
    { field: limb(0.03, 0.1, 0.2, -0.16, 0.125, 0.36, 0.0149, 0.02), ink: bone(0.85) },
  ]
}
const paper: Ink = (x, y, z) => tint(0x9a8a66, 0.55 + mottle(x, y, z, 8, 5) * 0.55)
// 名簿。上から下まで名前が書かれ、いくつかは黒く潰されている。
const written = (y: number, z: number) => {
  const row = Math.floor(z / 0.042),
    v = z / 0.042 - row
  if (Math.abs(y) > 0.062 || v > 0.42) return 0
  return mottle(y, 0, row * 3.1, 26, 4) > 0.4 ? tint(0x54452f, 0.8) : 0
}
const skirt = (seed: number, half: number, long: number) =>
  sheet({ key: `oswald${seed}`, seed, half, long, ink: mantle(robe, seed, long) })
// 垂れた袖口。中から痩せた腕が出る。
const cuff: Field = (x, y, z) => {
  const l = Math.hypot(x + 0.03 * Math.max(0, -z) * 3, y * 1.15)
  return Math.max(
    Math.abs(l - 0.052 - Math.max(0, -z) * 0.27) - 0.017,
    -0.24 - z - x * 0.5,
    z - 0.03,
  )
}
export const build = () =>
  bodied('oswald', () => {
    const thigh = 0.46,
      shin = 0.45,
      upper = 0.36,
      fore = 0.35
    return {
      unit,
      bones: framed({
        thigh,
        shin,
        upper,
        fore,
        wide: 0.2,
        tall: [0.37, 0.37],
        neck: [0.05, 0, 0.42],
        head: 1.12,
        apart: 0.09,
      }),
      torso,
      pelvis: () => {
        const hips = lathe([
          [-0.33, 0.14, 0.18],
          [-0.1, 0.115, 0.155],
          [0.13, 0.095, 0.13],
        ])
        return [{ field: hips, ink: cloth(6) }]
      },
      head: () => sculpt(1 / 76, [-0.24, -0.2, -0.13], [0.2, 0.2, 0.48], head()),
      arm: () => [{ field: swell(shaft(upper, 0.05, 0.05, 0.052), 0.014), ink: cloth(9) }],
      hand: (side, grip) => {
        const { palm, fingers } = mitt(fore, side, grip, 0.19, 1.25)
        // 指先は墨で黒い。
        const inky: Ink = (x, y, z, d) =>
          z < -fore - 0.13 ? tint(0x15110f, 1, 2) : pallid(x, y, z, d)
        return [
          { field: join(0.02, shaft(fore, 0.03, 0.026, 0.034), palm), ink: pallid },
          { field: fingers, ink: inky },
          {
            field: cuff,
            ink: (x, y, z, d) => (z < -0.2 - x * 0.5 ? fur(x, y, z, d) : cloth(12)(x, y, z, d)),
          },
        ]
      },
      thigh: () => [{ field: shaft(thigh, 0.07, 0.05, 0.068), ink: cloth(14) }],
      shin: () => [{ field: shaft(shin, 0.045, 0.034, 0.048, -0.012), ink: cloth(16, 0x2a221b) }],
      foot: () => [{ field: swell(soleOf(1.15), 0.004), ink: dull(0x1c1410, 2) }],
      trail: hung([
        {
          model: skirt(3, 0.17, 0.94),
          on: 'hips',
          from: [-0.12, -0.05, 0.02],
          to: [-0.22, -0.06, -0.8],
          pull: 34,
          most: 1.2,
        },
        {
          model: skirt(6, 0.16, 0.9),
          on: 'hips',
          from: [-0.1, 0.09, 0.02],
          to: [-0.19, 0.12, -0.8],
          pull: 38,
          most: 1.2,
        },
        {
          model: skirt(9, 0.14, 0.88),
          on: 'hips',
          from: [0.1, -0.09, 0.02],
          to: [0.17, -0.13, -0.8],
          pull: 48,
          most: 1.2,
        },
        {
          model: skirt(12, 0.13, 0.84),
          on: 'hips',
          from: [0.1, 0.1, 0.02],
          to: [0.17, 0.13, -0.8],
          pull: 48,
          most: 1.2,
        },
        {
          model: sheet({
            key: 'oswald/roll',
            seed: 15,
            half: 0.07,
            long: 1.02,
            ink: paper,
            sign: written,
          }),
          on: 'hips',
          from: [0.15, -0.02, 0.05],
          to: [0.24, -0.02, -0.8],
          pull: 60,
          most: 1.3,
        },
        // 枠に留めた召集の紙。
        strip('oswald/note0', 21, {
          on: 'torso',
          from: [-0.27, -0.44, 1.0],
          to: [-0.29, -0.45, 0.7],
          wide: 0.055,
          ink: paper,
          pull: 80,
        }),
        strip('oswald/note1', 24, {
          on: 'torso',
          from: [-0.29, 0.22, 1.06],
          to: [-0.3, 0.23, 0.78],
          wide: 0.05,
          ink: paper,
          pull: 74,
        }),
        strip('oswald/note2', 27, {
          on: 'torso',
          from: [-0.29, 0.46, 1.08],
          to: [-0.3, 0.47, 0.72],
          wide: 0.06,
          ink: paper,
          pull: 70,
        }),
      ]),
    }
  })
