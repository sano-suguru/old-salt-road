import { once } from '../../core/carvings.ts'
import { parts, type Build } from '../../core/figure.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  type Field,
  type Ink,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, pit, ramps, shade, type Ramp } from './ink.ts'
import { bald, hide, layer, rough, weave } from './skin.ts'

// 汲み手の部品。坑夫の背に桶、右腕に汲み口、胸に血を押し出す袋が食い込んでいる。
const grain = 0.032,
  fine = 3.6
const upper = 0.5,
  fore = 0.46,
  thigh = 0.42,
  shin = 0.42
const skin: Ramp = [0x201a22, 0x83786c, 0xe2d6be]
const sore: Ramp = [0x1f1016, 0x673c38, 0xa1705c]
const leather: Ramp = [0x110c0e, 0x43332a, 0x86694a]
const rag: Ramp = [0x14121a, 0x4a4643, 0x96897a]
const crust: Ramp = [0x180608, 0x3c1212, 0x7c3426]
const membrane: Ramp = [0x240f14, 0x74433a, 0xb98a70]
const flesh = (seed: number, base = 0.56) => hide(skin, sore, seed, base, fine)
const tube = hide(ramps.tube, ramps.sinew, 7, 0.45, fine)
const soaked: Ink = (x, y, z, d) =>
  mottle(x, y, z * 0.6, 7, 56) > 0.72 ? molten(0.8) : tube(x, y, z, d)
const wrap =
  (r: number, n: number, seed: number): Field =>
  (x, y, z) =>
    Math.abs(Math.hypot(x, y) - r) - 0.022 - 0.018 * Math.sin(z * n + Math.atan2(y, x) + seed)

// 左腕だけが、押し続けて太くなっている。
function arm(side: number): Volume {
  const big = side < 0 ? 1.25 : 0.95
  const meat = join(
    0.05,
    ball(0, 0.02 * side, 0.01, 0.16 * big, 0.15 * big, 0.15 * big),
    limb(0, 0, 0, 0, 0.01 * side, -upper, 0.12 * big, 0.085 * big),
    ball(0.04, 0, -0.24, 0.1 * big, 0.09 * big, 0.14),
  )
  const veins = join(
    0.02,
    limb(-0.06, 0.02, 0.12, -0.09, 0.06, -0.12, 0.05, 0.046),
    limb(-0.09, 0.06, -0.12, 0.03, 0.12, -0.32, 0.046, 0.042),
    limb(0.03, 0.12, -0.32, 0.03, 0.06, -upper, 0.042, 0.04),
  )
  return sculpt(
    grain,
    [-0.28, -0.28, -upper - 0.12],
    [0.28, 0.28, 0.24],
    [
      layer(rough(meat, 11 + side, 0.05, fine), flesh(13 + side, side < 0 ? 0.6 : 0.5)),
      ...(side > 0 ? [{ field: veins, ink: soaked }] : []),
      layer(
        (x, y, z) =>
          Math.max(
            Math.hypot(x, y * 0.95) - 0.17 * big - 0.05 * Math.max(0, -z),
            0.13 * big - Math.hypot(x, y * 0.95),
            -z - 0.12 - 0.22 * mottle(x * 1.5, y * 1.5, 0, 6, 15 + side),
            z - 0.15,
          ),
        weave(rag, 16 + side, 0.42, 0.12, fine),
      ),
    ],
  )
}
// 開いた左手。指が太く、板に沿って曲がったまま固まっている。
function palm(grip: boolean): Volume {
  const n = fore,
    bend = grip ? 0.09 : 0.03
  return sculpt(
    0.03,
    [-0.24, -0.28, -n - 0.42],
    [0.3, 0.28, 0.16],
    [
      layer(
        rough(
          join(
            0.03,
            limb(0, 0, 0, 0, 0, -n, 0.12, 0.08),
            ball(0.02, 0.01, -0.14, 0.13, 0.12, 0.16),
            ball(0.01, 0, -n - 0.07, 0.07, 0.13, 0.1),
            ...[-1.5, -0.5, 0.5, 1.5].flatMap((v) => [
              limb(0.02, v * 0.062, -n - 0.13, 0.03 + bend, v * 0.075, -n - 0.24, 0.042, 0.038),
              limb(
                0.03 + bend,
                v * 0.075,
                -n - 0.24,
                0.07 + bend,
                v * 0.078,
                -n - 0.33,
                0.038,
                0.028,
              ),
            ]),
            limb(0.03, 0.09, -n - 0.03, 0.12, 0.15, -n - 0.15, 0.044, 0.03),
          ),
          21,
          0.03,
          fine,
        ),
        flesh(22, 0.64),
      ),
      layer(
        (x, y, z) => Math.max(wrap(0.11, 60, 1)(x, y, z), z + 0.18, -z - 0.36),
        weave(rag, 23, 0.55, 0.05, fine),
      ),
    ],
  )
}
// 汲み口の先。手首の座標。
export const mouth = [0.05, 0, -0.88] as const
const slit: Field = (x, y, z) =>
  Math.max(Math.hypot((x - 0.1) * 1.2, y) - 0.034, z + 0.84, -z - 1.3)
// 右の前腕。指が汲み口の木に巻き付いたまま癒着している。
function spile(): Volume {
  const n = fore
  const wood = join(
    0.03,
    limb(0.03, 0, -0.1, 0.05, 0, -0.95, 0.075, 0.062),
    limb(0.05, 0, -0.95, 0.05, 0, -1.3, 0.062, 0.03),
    ball(0.04, 0, -0.62, 0.09, 0.09, 0.05),
  )
  return sculpt(
    0.03,
    [-0.24, -0.24, -1.42],
    [0.26, 0.26, 0.16],
    [
      layer(
        rough(
          join(
            0.03,
            limb(0, 0, 0, 0, 0, -n, 0.1, 0.075),
            ball(0.02, 0.02, -0.16, 0.12, 0.11, 0.14),
            ball(0.02, 0, -n - 0.04, 0.11, 0.12, 0.1),
            // 木へ伸びた指。
            limb(0.1, 0.06, -n - 0.05, 0.12, 0.05, -n - 0.28, 0.036, 0.018),
            limb(-0.02, 0.09, -n - 0.05, 0.01, 0.08, -n - 0.34, 0.036, 0.018),
            limb(0.06, -0.09, -n - 0.05, 0.09, -0.06, -n - 0.24, 0.036, 0.018),
          ),
          31,
          0.04,
          fine,
        ),
        flesh(32, 0.55),
      ),
      layer(carved(rough(wood, 33, 0.02, fine), slit), weave(ramps.ivory, 34, 0.62, 0, fine)),
      {
        field: (x, y, z) => Math.max(slit(x, y, z), wood(x, y, z) + 0.02),
        ink: (_x, _y, z) => molten(z < -1.12 ? 0.6 : 0.95),
      },
      {
        field: join(
          0.02,
          limb(0.03, 0.08, 0.05, -0.1, 0.04, -0.2, 0.042, 0.04),
          limb(-0.1, 0.04, -0.2, -0.03, -0.09, -0.4, 0.04, 0.038),
          limb(-0.03, -0.09, -0.4, 0.05, -0.02, -0.62, 0.038, 0.03),
        ),
        ink: soaked,
      },
      ...[-0.6, -0.86].map((h) =>
        layer(
          (x, y, z) =>
            Math.max(Math.hypot(x - 0.045, y) - 0.088, Math.abs(z - h - 0.15 * y) - 0.032),
          weave(ramps.sinew, 35, 0.5, 0, fine),
        ),
      ),
    ],
  )
}
const leg = (n: number, a: number, b: number, seed: number) => (): Volume =>
  sculpt(
    grain,
    [-0.2, -0.2, -n - 0.12],
    [0.2, 0.2, 0.14],
    [
      layer(
        rough(limb(0, 0, 0, 0, 0, -n, a, b), seed, 0.05, fine),
        weave(rag, seed, 0.38, 0, fine),
      ),
      layer(
        (x, y, z) => Math.max(wrap(b + 0.03, 42, seed)(x, y, z), z + n * 0.35),
        weave(leather, seed + 1, 0.5, 0.05, fine),
      ),
    ],
  )
const foot = (): Volume =>
  sculpt(
    grain,
    [-0.2, -0.17, -0.12],
    [0.36, 0.17, 0.14],
    [
      layer(
        rough(
          join(
            0.05,
            limb(-0.08, 0, 0, 0.06, 0, -0.02, 0.1, 0.1),
            limb(0.06, 0, -0.03, 0.24, 0.02, -0.05, 0.09, 0.075),
          ),
          41,
          0.04,
          fine,
        ),
        weave(leather, 42, 0.42, 0, fine),
      ),
    ],
  )
const apron: Field = (x, y, z) => {
  const d = -z,
    low = 0.62 + 0.2 * Math.sin(y * 7 + 1) + 0.3 * (mottle(0, y * 2, 0, 5, 43) - 0.5)
  return Math.max(
    Math.abs(x - 0.23 - 0.08 * d - 0.035 * Math.sin(y * 16 + d * 2) + 0.9 * y * y) - 0.03,
    Math.abs(y - 0.02) - 0.23 - 0.08 * d,
    z - 0.2,
    d - low,
  )
}
function pelvis(): Volume {
  return sculpt(
    grain,
    [-0.42, -0.42, -0.95],
    [0.5, 0.42, 0.34],
    [
      layer(
        rough(
          join(
            0.06,
            ball(0, 0, 0.02, 0.25, 0.28, 0.2),
            ball(0.09, 0.02, 0.16, 0.24, 0.27, 0.18),
            limb(0, -0.12, -0.02, 0.02, -0.16, -0.3, 0.17, 0.15),
            limb(0, 0.12, -0.02, 0.02, 0.17, -0.26, 0.17, 0.15),
          ),
          44,
          0.05,
          fine,
        ),
        weave(rag, 45, 0.36, 0, fine),
      ),
      layer(apron, weave(leather, 46, 0.55, 0.08, fine)),
      layer(
        (x, y, z) =>
          Math.hypot(Math.hypot(x - 0.03, y * 0.92) - 0.27, z - 0.12 - 0.1 * y) -
          0.04 -
          0.012 * Math.sin(Math.atan2(y, x) * 26 + z * 30),
        weave(ramps.thatch, 47, 0.5, 0, fine),
      ),
    ],
  )
}
// 桶の底と袋の付く所。胴の座標。
export const seat = [-0.38, 0.05, 0.24] as const
export const sac = [0.3, -0.13, 0.25] as const
function torso(): Volume {
  const trunk = join(
    0.1,
    ball(0.04, 0, 0.1, 0.27, 0.3, 0.24),
    ball(-0.02, 0, 0.36, 0.25, 0.36, 0.24),
    ball(-0.02, -0.25, 0.46, 0.15, 0.17, 0.15),
    ball(-0.02, 0.26, 0.45, 0.14, 0.15, 0.13),
    limb(0, 0, 0.5, 0.16, 0, 0.58, 0.15, 0.12),
  )
  // 桶を背負う帯が、肩の肉に沈んでいる。
  const straps = join(
    0.015,
    ...[-1, 1].flatMap((v) => [
      limb(-0.24, 0.16 * v, 0.56, 0.05, 0.2 * v, 0.62, 0.05, 0.05),
      limb(0.05, 0.2 * v, 0.62, 0.24, 0.17 * v, 0.4, 0.05, 0.045),
      limb(0.24, 0.17 * v, 0.4, 0.25, 0.2 * v, 0.12, 0.045, 0.04),
    ]),
  )
  const veins = join(
    0.03,
    limb(-0.3, 0.12, 0.64, -0.08, 0.3, 0.63, 0.066, 0.06),
    limb(-0.08, 0.3, 0.63, -0.04, 0.38, 0.5, 0.06, 0.05),
    limb(-0.3, 0.04, 0.64, -0.06, -0.06, 0.7, 0.05, 0.05),
    limb(-0.06, -0.06, 0.7, 0.2, -0.14, 0.5, 0.05, 0.046),
    limb(0.2, -0.14, 0.5, 0.3, -0.13, 0.36, 0.046, 0.05),
    limb(-0.28, 0.2, 0.3, -0.1, 0.33, 0.22, 0.05, 0.03),
    limb(-0.1, 0.33, 0.22, 0.12, 0.29, 0.16, 0.03, 0.02),
  )
  return sculpt(
    grain,
    [-0.44, -0.5, -0.2],
    [0.46, 0.5, 0.84],
    [
      layer(rough(trunk, 52, 0.07, fine), flesh(53, 0.5)),
      layer(
        (x, y, z) =>
          Math.max(
            trunk(x, y, z) - 0.035,
            0.01 - trunk(x, y, z),
            z - 0.3 - 0.5 * Math.abs(y) - 0.12 * mottle(x * 2, y * 2, 0, 5, 54),
          ),
        weave(rag, 55, 0.4, 0.1, fine),
      ),
      layer(straps, weave(leather, 56, 0.62, 0, fine)),
      { field: veins, ink: soaked },
    ],
  )
}
const hood: Field = (x, y, z) =>
  Math.max(
    ball(-0.03, 0, 0.17, 0.18, 0.165, 0.17)(x, y, z),
    Math.min(0.19 - z, x - 0.02 + 0.25 * (z - 0.05)),
  )
// 首が沈み、顎の長い顔。革の頭巾に、燃え尽きた蝋燭が並ぶ。頬へ袋の管が入っている。
function head(): Volume {
  const skull = join(
    0.04,
    ball(-0.01, 0, 0.14, 0.13, 0.12, 0.14),
    limb(0.06, 0, 0.08, 0.11, 0.01, -0.07, 0.095, 0.06),
    limb(0.11, 0, 0.14, 0.175, 0.005, 0.06, 0.028, 0.034),
    limb(0.08, 0.06, 0.09, 0.03, 0.1, 0.11, 0.042, 0.036),
    limb(0.08, -0.06, 0.09, 0.03, -0.1, 0.11, 0.042, 0.036),
    limb(-0.04, 0, 0.05, -0.08, 0, -0.12, 0.09, 0.1),
  )
  const face = carved(
    skull,
    ball(0.135, 0.056, 0.135, 0.034, 0.034, 0.028),
    ball(0.135, -0.058, 0.128, 0.034, 0.038, 0.034),
    ball(0.17, 0.012, -0.03, 0.05, 0.05, 0.026),
  )
  const wax = join(
    0.02,
    ball(0.06, 0.02, 0.31, 0.07, 0.09, 0.03),
    limb(0.05, 0.05, 0.3, 0.04, 0.055, 0.42, 0.028, 0.024),
    limb(0.09, -0.01, 0.29, 0.1, -0.015, 0.37, 0.028, 0.024),
    limb(0.02, -0.05, 0.31, 0.01, -0.06, 0.45, 0.028, 0.022),
    limb(0.13, 0.03, 0.27, 0.15, 0.035, 0.17, 0.024, 0.014),
  )
  return sculpt(
    0.026,
    [-0.26, -0.24, -0.24],
    [0.27, 0.24, 0.5],
    [
      layer(
        (x, y, z) => Math.max(skull(x, y, z) + 0.018, 0.04 - x),
        () => pit,
      ),
      layer(face, bald([0x2a2026, 0xa09482, 0xf0e6ce], 62, 0.86, fine)),
      layer(rough(hood, 63, 0.04, fine), weave(leather, 64, 0.5, 0, fine)),
      layer(wax, bald(ramps.ivory, 65, 0.72, fine)),
      {
        field: limb(0.1, -0.09, 0.02, 0.06, -0.15, -0.16, 0.034, 0.034),
        ink: soaked,
      },
    ],
  )
}
export const bailerBuild: Build = {
  bones: {
    hip: thigh + shin + 0.03,
    ankle: 0.11,
    apart: 0.17,
    thigh,
    shin,
    waist: 0.2,
    neck: [0.2, 0, 0.56],
    head: 1.2,
    shoulders: [
      [0, -0.38, 0.47],
      [0, 0.37, 0.46],
    ],
    upper,
    fore,
    flow: 0.7,
  },
  parts: parts(
    'foe/bailer',
    {
      pelvis,
      torso,
      head,
      arm,
      hand: (side, grip) => (side < 0 ? palm(grip) : spile()),
      thigh: leg(thigh, 0.15, 0.12, 36),
      shin: leg(shin, 0.12, 0.085, 38),
      foot,
    },
    true,
  ),
  trail: () => [],
}
// 背の桶。底の中央が原点。板は不揃いで、割れた桶は一枚が抜けて中が見える。
export const depth = 0.68
const wide = (z: number) => 0.27 + 0.1 * z + 0.035 * Math.sin(Math.min(1, z / depth) * Math.PI)
const tub = (burst: boolean) => (): Volume => {
  const n = 11
  const staves: Field = (x, y, z) => {
    const l = Math.hypot(x, y * 0.94),
      a = (Math.atan2(y, x) / (Math.PI * 2) + 0.5) * n,
      i = Math.floor(a),
      edge = Math.abs(a - i - 0.5),
      odd = Math.sin(i * 5.3)
    const top =
      depth +
      0.06 * odd -
      (burst && (i < 2 || i === 10) ? 0.46 + 0.1 * odd : 0) -
      (i === 4 ? 0.12 : 0)
    const r = wide(z) + 0.012 * odd - (edge > 0.42 ? 0.025 : 0)
    return Math.max(l - r - 0.022, Math.min(r - 0.03 - l, z - 0.06), -z - 0.03, z - top)
  }
  return sculpt(
    0.032,
    [-0.5, -0.5, -0.1],
    [0.5, 0.5, 0.84],
    [
      layer(staves, weave(ramps.wood, 71, 0.62, 0, 4)),
      ...[0.13, 0.5].map((h, i) =>
        layer(
          (x, y, z) =>
            Math.max(
              // 割れた桶では、上の帯も切れている。
              burst && i && x < -0.12 ? 0.1 : -1,
              Math.hypot(
                Math.hypot(x, y * 0.94) - wide(h) - 0.035,
                z - h - 0.04 * Math.sin(Math.atan2(y, x) * 2 + i * 2),
              ) -
                0.04 -
                0.012 * Math.sin(Math.atan2(y, x) * 17 + z * 40),
            ),
          hide(ramps.sinew, ramps.tube, 73 + i, 0.55, fine),
        ),
      ),
      // 縁から垂れた血と、肉へ伸びた根。
      ...(burst
        ? []
        : [
            {
              field: join(
                0.03,
                limb(-0.3, 0.12, 0.7, -0.35, 0.14, 0.42, 0.045, 0.02),
                limb(0.05, 0.33, 0.7, 0.05, 0.37, 0.5, 0.04, 0.018),
              ),
              ink: () => molten(0.95),
            },
          ]),
      layer(
        join(
          0.03,
          limb(0.18, 0.2, 0.2, 0.36, 0.14, 0.05, 0.06, 0.05),
          limb(0.2, -0.2, 0.1, 0.36, -0.14, 0, 0.055, 0.05),
          limb(0.1, 0.28, 0.45, 0.32, 0.16, 0.36, 0.05, 0.05),
        ),
        tube,
      ),
    ],
  )
}
// 桶に溜まった血の面。揺れて傾くので、桶とは別に描く。
const pool = (): Volume =>
  sculpt(
    0.032,
    [-0.36, -0.36, -0.1],
    [0.36, 0.36, 0.08],
    [
      {
        field: (x, y, z) =>
          Math.max(
            Math.hypot(x, y * 0.94) - 0.3,
            Math.abs(z + 0.03) - 0.04 - 0.012 * Math.sin(x * 14 + y * 9),
          ),
        // 冷えて黒ずんだ膜の割れ目だけが光る。
        ink: (x, y) =>
          mottle(x, y, 0, 7, 81) > 0.7 ? molten(0.8) : shade(crust, mottle(x, y, 0, 11, 82), 6),
      },
    ],
  )
// 二枚の板に挟まれた、血の袋。付け根が原点で、+x が前。
const press = (): Volume => {
  const boards = join(
    0.005,
    (x, y, z) =>
      Math.max(Math.abs(y + 0.15 - 0.03 * z) - 0.028, Math.hypot(x - 0.06, z * 0.8) - 0.17),
    (x, y, z) =>
      Math.max(Math.abs(y - 0.14 - 0.05 * z) - 0.028, Math.hypot(x - 0.05, z * 0.8) - 0.15),
  )
  return sculpt(
    0.03,
    [-0.2, -0.26, -0.3],
    [0.32, 0.26, 0.3],
    [
      {
        field: rough(ball(0.06, 0, 0, 0.17, 0.14, 0.2), 83, 0.06, fine),
        ink: (x, y, z, d) =>
          mottle(x, y, z, 9, 84) > 0.66
            ? molten(0.85)
            : hide(membrane, ramps.sinew, 85, 0.6, fine)(x, y, z, d),
      },
      layer(boards, weave(ramps.wood, 86, 0.6, 0, fine)),
    ],
  )
}
// 噴き出した血の一節。長さ1で +z へ伸びる。
const jet = (): Volume =>
  sculpt(
    0.034,
    [-0.16, -0.16, -0.08],
    [0.16, 0.16, 1.08],
    [
      {
        field: rough(
          join(
            0.03,
            limb(0, 0, 0, 0.02, 0, 1, 0.06, 0.07),
            limb(0.05, 0.03, 0.1, -0.05, 0.05, 0.8, 0.035, 0.04),
            ball(-0.07, -0.05, 0.62, 0.035, 0.035, 0.06),
          ),
          91,
          0.12,
          6,
        ),
        ink: (x, y, z) => molten(0.3 + mottle(x, y, z * 0.4, 8, 92)),
      },
    ],
  )
const made = { tub: tub(false), burst: tub(true), pool, press, jet }
export const gear = (name: keyof typeof made) => once(`foe/bailer/${name}`, made[name])
