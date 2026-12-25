import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'

// 鎚矛、手斧、槍、熊手、大槌。握りが原点、柄は x、刃や嘴は +y を向く。
const iron = (v: number) => tint(0x4c5058, v, 4)
const bright = (v: number) => tint(0x8d9299, v, 6)
const brass = (v: number) => tint(0x7a5c2a, v, 3)
const hide = (v: number) => tint(0x40251a, v, 1)
const linen = (v: number) => tint(0x7d7361, v)
const ash: Ink = (x, y, z) => tint(0x5a4230, 0.85 + mottle(x * 0.2, y, z, 70, 3) * 0.4, 1)
const rod = (a: number, b: number, r: number, r2 = r): Field => limb(a, 0, 0, b, 0, 0, r, r2)
const wrapped =
  (v: number): Ink =>
  (x) =>
    hide(Math.floor((x + 2) / 0.024) % 2 ? v * 1.25 : v * 0.75)
// 使い込んだ鉄。縁に錆を残す。
const worn =
  (v: number, seed: number): Ink =>
  (x, y, z) =>
    mottle(x, y, z, 14, seed) > 0.7
      ? tint(0x4d2f22, v, 1)
      : iron(v * (0.9 + mottle(x, y, z, 26, 2) * 0.25))

// 六枚羽の鎚矛。羽の先だけを光らせ、小さく映っても頭の重さが分かるようにする。
export const mace = (broken = false) =>
  once('mace' + broken, () => {
    const at = 0.54
    const flanges: Layer[] = [0, 1, 2, 3, 4, 5].map((i) => {
      const c = Math.cos((i * Math.PI) / 3),
        s = Math.sin((i * Math.PI) / 3)
      return {
        field: (x, y, z) => {
          const r = y * c + z * s,
            q = Math.abs(-y * s + z * c)
          const t = Math.abs(x - at) / 0.088
          return Math.max(
            -r,
            r - 0.098 + 0.055 * t * t,
            q - 0.0125,
            (t - (broken && i % 2 ? 0.45 : 1)) * 0.088,
          )
        },
        ink: (_x, y, z) => (y * c + z * s > 0.07 ? bright(1.05) : iron(0.8)),
      }
    })
    return sculpt(
      grain,
      [-0.26, -0.12, -0.12],
      [0.72, 0.12, 0.12],
      [
        { field: rod(-0.2, at + 0.02, 0.019, 0.021), ink: iron(1) },
        { field: rod(-0.17, 0.09, 0.0245), ink: wrapped(1) },
        { field: ball(-0.21, 0, 0, 0.034), ink: brass(1.1) },
        { field: rod(0.095, 0.115, 0.031), ink: brass(1) },
        { field: rod(at - 0.12, at - 0.1, 0.03), ink: brass(0.95) },
        { field: ball(at, 0, 0, 0.1, 0.046, 0.046), ink: iron(0.6) },
        ...flanges,
        {
          field: join(
            0.01,
            rod(at + 0.09, at + 0.12, 0.024),
            rod(at + 0.12, at + 0.15, 0.017, 0.01),
          ),
          ink: brass(1.15),
        },
      ],
    )
  })

// 片手の斧。髭のように下へ伸びた刃と、革を巻いた首。
export const hatchet = (broken = false) =>
  once('hatchet' + broken, () => {
    const at = 0.44
    const bit: Field = (x, y, z) => {
      const t = Math.max(0, y / 0.17)
      return (
        Math.max(
          -y,
          Math.hypot(x - at + 0.05, y - 0.01) - 0.165,
          x - at - 0.035 - 0.05 * t * t,
          at - 0.035 - 0.12 * t ** 1.4 - x,
          Math.abs(z) - 0.02 + 0.009 * t,
        ) * 0.9
      )
    }
    return sculpt(
      grain,
      [-0.22, -0.09, -0.05],
      [0.55, 0.2, 0.05],
      [
        { field: turned(rod(-0.18, at + 0.06, 0.0205, 0.0185), [0, 0, 0], 0, 0, 0.03), ink: ash },
        { field: rod(-0.12, 0.08, 0.0235), ink: wrapped(0.9) },
        { field: ball(-0.185, 0.004, 0, 0.026, 0.03, 0.024), ink: ash },
        {
          field: broken ? within(bit, (x, y) => y - 0.075 - Math.sin(x * 70) * 0.012) : bit,
          ink: (x, y, z) =>
            Math.hypot(x - at + 0.05, y - 0.01) > 0.137 ? bright(1.1) : worn(0.9, 4)(x, y, z, 0),
        },
        { field: slab(at, -0.012, 0, 0.042, 0.042, 0.03, 0.01), ink: iron(0.75) },
        {
          field: rod(at - 0.09, at - 0.045, 0.028),
          ink: (x) => linen(Math.floor(x * 60) % 2 ? 1 : 0.7),
        },
      ],
    )
  })

// 槍。柳の葉の穂先に、血止めの赤い房を結ぶ。
export const spear = (broken = false) =>
  once('spear' + broken, () => {
    const n = broken ? 0.86 : 1.02
    const leaf: Field = (x, y, z) => {
      const t = (x - n) / 0.3
      const wide = 0.05 * Math.sin(Math.min(1, Math.max(0, t) ** 0.75 * 0.93 + 0.07) * Math.PI)
      const ridge = 0.02 - (Math.abs(y) / 0.05) * 0.011
      return Math.max(-t, t - 1, Math.abs(y) - wide - 0.006, Math.abs(z) - ridge)
    }
    return sculpt(
      grain,
      [-0.98, -0.09, -0.09],
      [1.36, 0.09, 0.09],
      [
        { field: rod(-0.92, n - 0.02, 0.0185, 0.0165), ink: ash },
        { field: rod(-0.96, -0.86, 0.022, 0.024), ink: iron(0.9) },
        { field: rod(-0.14, 0.1, 0.0225), ink: wrapped(0.9) },
        { field: rod(0.4, 0.58, 0.0225), ink: wrapped(0.8) },
        { field: rod(n - 0.13, n + 0.03, 0.026, 0.019), ink: iron(1) },
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(x - n + 0.17) - 0.05,
              Math.hypot(y, z) -
                0.03 -
                Math.max(0, n - 0.13 - x) * 0.4 -
                mottle(x, y, z, 60, 2) * 0.012,
            ),
          ink: (x, y, z) => tint(0x5e161c, mottle(x * 0.3, y, z, 60, 5) > 0.5 ? 1.35 : 0.8),
        },
        ...(broken
          ? [{ field: rod(n - 0.02, n + 0.05, 0.017, 0.006), ink: linen(0.9) }]
          : [
              {
                field: leaf,
                ink: ((_x, y) => (Math.abs(y) < 0.011 ? iron(0.9) : bright(1.1))) as Ink,
              },
            ]),
      ],
    )
  })

// 熊手。二股の長い歯は先を細く、根元を布で縛り直してある。
export const fork = (broken = false) =>
  once('fork' + broken, () => {
    const n = 0.92
    const tine = (s: number, long: number): Field =>
      join(
        0.01,
        limb(n - 0.02, 0, 0, n + 0.05, 0.085 * s, 0, 0.022, 0.019),
        limb(n + 0.05, 0.085 * s, 0, n + long * 0.5, 0.092 * s, -0.012, 0.018, 0.016),
        limb(n + long * 0.5, 0.092 * s, -0.012, n + long, 0.074 * s, 0.018, 0.016, 0.004),
      )
    return sculpt(
      grain,
      [-0.98, -0.14, -0.08],
      [1.36, 0.14, 0.1],
      [
        {
          field: join(
            0.02,
            limb(-0.92, 0, 0, 0.1, 0.006, 0.004, 0.02, 0.0185),
            limb(0.1, 0.006, 0.004, n, 0, 0, 0.0185),
          ),
          ink: ash,
        },
        { field: ball(-0.92, 0, 0, 0.034, 0.026, 0.026), ink: ash },
        {
          field: rod(n - 0.17, n - 0.05, 0.028),
          ink: (x, y) => linen(Math.sin(x * 190 + y * 40) > 0 ? 1.05 : 0.65),
        },
        { field: rod(n - 0.06, n + 0.02, 0.028, 0.026), ink: worn(1, 6) },
        {
          field: tine(1, broken ? 0.16 : 0.34),
          ink: (x) => (x > n + 0.24 ? bright(1.1) : iron(1.15)),
        },
        { field: tine(-1, 0.34), ink: (x) => (x > n + 0.24 ? bright(1.1) : iron(1.15)) },
      ],
    )
  })

// 楔を打つ大槌。樫の頭を鉄の輪で締め、打つ面だけが白く潰れている。
export const maul = () =>
  once('maul', () => {
    const at = 0.62
    const block = lathe(
      [
        [-0.17, 0.1, 0.1],
        [-0.12, 0.112, 0.112],
        [0.12, 0.112, 0.112],
        [0.17, 0.1, 0.1],
      ],
      2.6,
    )
    return sculpt(
      grain,
      [-0.44, -0.2, -0.14],
      [0.76, 0.2, 0.14],
      [
        { field: rod(-0.4, at + 0.13, 0.022, 0.024), ink: ash },
        { field: rod(-0.36, 0.08, 0.026), ink: wrapped(0.9) },
        {
          field: (x, y, z) => block(x - at, z, y),
          ink: (x, y, z) =>
            Math.abs(Math.abs(y) - 0.115) < 0.021
              ? iron(1.1)
              : Math.abs(y) > 0.155
                ? tint(0x8c8273, 0.9 + mottle(x, y, z, 40, 2) * 0.3)
                : tint(0x4b3524, 0.8 + mottle(x, y * 0.3, z, 40, 6) * 0.6, 1),
        },
        { field: slab(at + 0.13, 0, 0, 0.02, 0.012, 0.03), ink: linen(1.1) },
      ],
    )
  })

// 円盾。握りが原点、表が +x。板を張り合わせ、中央に鉄の鉢を置く。
export const buckler = (broken = false) =>
  once('buckler' + broken, () => {
    const r = 0.225
    const dome: Field = (x, y, z) => {
      const q = Math.hypot(y, z)
      return Math.max(q - r, Math.abs(x - 0.06 + q * q * 0.5) - 0.02)
    }
    return sculpt(
      grain,
      [-0.07, -0.25, -0.25],
      [0.18, 0.25, 0.25],
      [
        {
          field: broken ? carved(dome, limb(0, 0.02, 0.26, 0, 0.2, 0.1, 0.07)) : dome,
          ink: (x, y, z) => {
            const q = Math.hypot(y, z)
            if (x < 0.045 - q * q * 0.5) return tint(0x3a281c, 0.9)
            if (q > r - 0.024) return iron(1.25)
            const a = Math.atan2(z, y)
            // 革を張った面に、鋲を一周打つ。
            if (Math.abs(q - 0.155) < 0.013 && Math.abs(((a / Math.PI) * 5 + 10) % 1) < 0.34)
              return brass(1.3)
            return tint(0x4a2a1f, 0.9 + mottle(x, y, z, 13, 4) * 0.4, 1)
          },
        },
        {
          field: ball(0.075, 0, 0, 0.055, 0.078, 0.078),
          ink: (x) => (x > 0.105 ? bright(1) : iron(0.95)),
        },
        { field: limb(-0.03, 0, -0.07, -0.03, 0, 0.07, 0.0149), ink: hide(1) },
      ],
    )
  })
