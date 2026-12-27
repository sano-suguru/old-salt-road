import { once } from './core/carvings.ts'
import { grain, tint } from './core/ink.ts'
import { at, chain, frame, type Vec } from './core/rig.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  slab,
  within,
  type Field,
  type Ink,
  type Layer,
} from './core/sculpt.ts'
import type { Volumes } from './core/volume.ts'
import { lantern, lanternCore } from './gear/lights.ts'
import type { Drawn } from './motion/human.ts'
import type { Subject } from './subject.ts'

// 護送の舟。人と同じ細かさで彫る。原点は水面、舳先は -x。長いので前後に分けて彫る。
const long = 3.1,
  deck = 0.15
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const part = (v: number) => v - Math.floor(v)
const speck = (a: number, b: number) => part(Math.sin(a * 91.7 + b * 47.3) * 9341.7)
const bow = (x: number) => clamp((Math.abs(x) / long - 0.62) / 0.38)
const wide = (x: number) => 1.36 - 0.24 * bow(x) ** 2
const rim = (x: number) => {
  const t = Math.abs(x) / long
  return 0.6 + 0.13 * t * t + (x < 0 ? 0.2 * bow(x) ** 2 : -0.24 * clamp((t - 0.86) / 0.14))
}
const strake = 0.2
// 板は、下の端が外へ出るように重ねて張る。
const lap = (z: number) => 0.024 * (1 - part((z + 1) / strake))
// 木目は板に沿って長く流す。along は板の長さ、across は幅。
const wood = (c: number, along: number, across: number, seed: number, v = 1) => {
  const fibre = mottle(along * 0.12, across, seed, 34, 3),
    figure = Math.sin(across * 130 + 9 * mottle(along * 0.5, across * 2, seed, 3, 8)),
    knot = mottle(along * 0.7, across, seed + 5, 9, 6) > 0.82 ? 0.62 : 1
  return tint(c, v * knot * (0.62 + 0.46 * fibre + (figure > 0.55 ? -0.16 : 0.06)))
}
const board: Ink = (x, y, z) => {
  const row = Math.floor((z + 1) / strake),
    edge = part((z + 1) / strake),
    // 継ぎ目は段ごとにずらす。
    seam = part((x + row * 0.83) / 2.1) * 2.1,
    dry = clamp((z - 0.02) / 0.3)
  if (edge < 0.1 || seam < 0.022) return tint(0x15110f, 1)
  // 釘の頭と、そこから下へ流れた錆。
  const nail = part((x + row * 0.37) / 0.42) * 0.42 - 0.21
  if (Math.abs(nail) < 0.013 && Math.abs(edge - 0.8) < 0.07) return tint(0x6a5a4e, 1, 3)
  if (Math.abs(nail) < 0.012 && edge < 0.72 && speck(Math.floor(x / 0.42), row) > 0.45)
    return tint(0x5a3320, 0.8)
  // 水際は濡れて黒く、藻が筋になる。
  if (z < 0.1 + 0.09 * mottle(x, y, 0, 6, 4) && mottle(x * 0.5, y, z * 2, 16, 9) > 0.5)
    return tint(0x2c3a28, 0.7 + 0.5 * mottle(x, y, z, 40, 1), 2)
  const plank = 0.8 + 0.42 * speck(row, Math.floor((x + row * 0.83) / 2.1) + (y > 0 ? 9 : 0))
  return wood(0x41342a, x, z, row, plank * (0.5 + 0.5 * dry) * (edge > 0.9 ? 1.22 : 1))
}
const floorboard: Ink = (x, y, z) => {
  const n = Math.floor(x / 0.27),
    u = part(x / 0.27)
  if (u < 0.07) return tint(0x0d0b0b, 1)
  // 低い所に水が溜まり、灯りを返す。
  if (z > deck - 0.03 && mottle(x, y, 0, 2.2, 3) > 0.62) return tint(0x1c1b1c, 1, 6)
  return wood(0x483b2e, y, x, n, 0.62 + 0.5 * speck(n, 3) + (u > 0.92 || u < 0.13 ? 0.16 : 0))
}
const timber =
  (seed: number, v = 1): Ink =>
  (x, y, z) =>
    wood(0x47372b, x, y * 1.3 + z, seed, v)
const upright: Ink = (x, y, z) => wood(0x43352a, z, x * 1.4 + y, 4)
const hemp: Ink = (x, y, z) => tint(0x7d6a4a, Math.sin((x + y) * 120 + z * 170) > 0.1 ? 0.92 : 0.7)
const iron: Ink = (x, y, z) => tint(0x3e3d42, 0.8 + 0.5 * mottle(x, y, z, 30, 2), 5)
const rust: Ink = (x, y, z) =>
  mottle(x, y, z, 22, 7) > 0.55 ? tint(0x5b3524, 0.9, 2) : iron(x, y, z, 0)

const half = (fore: boolean): Field => (fore ? (x) => x : (x) => -x)
const side = (s: number, fore: boolean) =>
  once(`skiff-side${s}${fore}`, () => {
    const cut = half(fore),
      sheet: Field = (x, y, z) =>
        Math.max(
          Math.abs(s * y - wide(x) + 0.03 - lap(z) * 0.5) - 0.036 - lap(z) * 0.5,
          z - rim(x),
          -0.3 + 0.5 * bow(x) ** 1.6 - z,
          Math.abs(x) - long,
        ),
      cap: Field = (x, y, z) =>
        Math.max(
          Math.abs(s * y - wide(x) + 0.02) - 0.085,
          Math.abs(z - rim(x)) - 0.034,
          Math.abs(x) - long - 0.05,
        ),
      rib: Field = (x, y, z) =>
        Math.max(
          Math.abs(part(x / 0.8 + 0.5) - 0.5) * 0.8 - 0.045,
          Math.abs(s * y - wide(x) + 0.1) - 0.045,
          z - rim(x),
          deck - z,
          Math.abs(x) - 2.8,
        )
    return sculpt(
      grain,
      [fore ? -long - 0.08 : 0, s > 0 ? 0.9 : -1.5, -0.12],
      [fore ? 0 : long + 0.08, s > 0 ? 1.5 : -0.9, 1],
      [
        { field: within(sheet, cut), ink: board },
        { field: within(rib, cut), ink: upright },
        {
          field: within(cap, cut),
          // 縁は手と綱で擦れ、上の角だけが白く毛羽立つ。
          ink: (x, y, z) =>
            z > rim(x) + 0.016 && mottle(x, y, z, 7, 2) > 0.42
              ? wood(0x73644f, x, y, 2, 1)
              : wood(0x47372b, x, y, 2, part(x / 1.6) < 0.012 ? 0.3 : 0.95),
        },
      ],
    )
  })
const bottom = (fore: boolean) =>
  once(`skiff-floor${fore}`, () =>
    sculpt(
      grain,
      [fore ? -long : 0, -1.4, 0.05],
      [fore ? 0 : long, 1.4, 0.5],
      [
        {
          field: within(
            (x, y, z) =>
              Math.max(
                Math.abs(z - deck + 0.035 - 0.1 * bow(x) - 0.008 * speck(Math.floor(x / 0.27), 5)) -
                  0.034,
                Math.abs(y) - wide(x) + 0.06,
                Math.abs(x) - long + 0.04,
              ),
            half(fore),
          ),
          ink: floorboard,
        },
        {
          // 手枷の鎖を通す、床の鉄の輪。
          field: within(
            (x, y, z) =>
              Math.hypot(Math.hypot(part(x / 1.4) * 1.4 - 0.7, z - deck - 0.05) - 0.055, y - 0.2) -
              0.014,
            half(fore),
          ),
          ink: rust,
        },
      ],
    ),
  )
// 舳先と艫を塞ぐ横木と、岸へ渡す板。
const ends = (s: number) =>
  once(`skiff-end${s}`, () => {
    const x0 = s * long
    const layers: Layer[] = [
      {
        field: (x, y, z) =>
          Math.max(
            Math.abs(x - x0 + s * 0.02) - 0.055,
            Math.abs(y) - wide(x0) + 0.01,
            z - rim(x0) - 0.02,
            0.08 - z,
          ),
        ink: (x, y, z) => wood(0x47372b, y, z + x, 6, Math.abs(z - 0.3) < 0.012 ? 0.3 : 0.9),
      },
    ]
    if (s > 0)
      layers.push({
        field: (x, y, z) => {
          const u = x - x0 - 0.3
          return Math.max(
            Math.abs(z - 0.36 + 0.3 * u) - 0.03,
            Math.abs(u) - 0.34 - 0.06 * speck(Math.floor(y / 0.23), 2),
            Math.abs(y) - 0.93,
            0.012 - part(y / 0.23) * 0.23,
          )
        },
        ink: (x, y) => wood(0x483b2e, x, y, Math.floor(y / 0.23), 0.7 + 0.45 * speck(y / 0.23, 1)),
      })
    return sculpt(
      grain,
      s > 0 ? [x0 - 0.12, -1.3, 0] : [x0 - 0.12, -1.3, 0],
      s > 0 ? [x0 + 0.76, 1.3, 0.75] : [x0 + 0.12, 1.3, 1],
      layers,
    )
  })
// 岸の綱を通す枠。綱は片側へ寄せて巻き、余りを垂らす。
const gate = () =>
  once('skiff-gate', () =>
    sculpt(
      grain,
      [-0.86, -0.14, 0],
      [1.16, 0.14, 1.86],
      [
        {
          field: join(
            0.012,
            slab(-0.6, 0, 0.88, 0.062, 0.062, 0.88, 0.012),
            slab(0.9, 0.01, 0.86, 0.062, 0.062, 0.86, 0.012),
          ),
          ink: upright,
        },
        {
          field: join(
            0,
            limb(-0.8, 0, 1.6, 1.08, 0, 1.56, 0.058),
            limb(-0.6, 0, 1.0, -0.12, 0, 1.52, 0.034),
          ),
          ink: timber(8),
        },
        {
          field: join(
            0,
            ...[0.42, 0.47, 0.52, 0.57].map(
              (on): Field =>
                (x, y, z) =>
                  Math.hypot(Math.hypot(y, z - 1.575) - 0.075, x - on) - 0.026,
            ),
            limb(0.57, 0.07, 1.56, 0.62, 0.09, 1.16, 0.024),
            limb(0.62, 0.09, 1.16, 0.59, 0.09, 0.9, 0.022, 0.03),
          ),
          ink: hemp,
        },
      ],
    ),
  )
const mast = { x: -2.95, y: 0.95, arm: 0.34, tall: 1.92 }
const post = () =>
  once('skiff-post', () =>
    sculpt(
      grain,
      [-0.06, -0.06, 0],
      [0.42, 0.06, 2.02],
      [
        {
          field: join(
            0.02,
            limb(0, 0, 0.02, 0.02, 0, 1.94, 0.034, 0.024),
            limb(0.02, 0, 1.9, mast.arm + 0.03, 0, 1.96, 0.022, 0.016),
            limb(0.01, 0, 1.55, 0.17, 0, 1.91, 0.014),
          ),
          ink: upright,
        },
      ],
    ),
  )
const crate = () =>
  once('skiff-crate', () => {
    const w = 0.4,
      d = 0.33,
      h = 0.45
    return sculpt(
      grain,
      [-w - 0.03, -d - 0.03, 0],
      [w + 0.03, d + 0.03, h + 0.03],
      [
        {
          field: carved(
            slab(0, 0, h / 2, w, d, h / 2, 0.012),
            (_x, _y, z) => Math.abs(part(z / 0.15) - 0.03) * 0.15 - 0.006,
          ),
          ink: (x, y, z) =>
            z > h - 0.02
              ? wood(0x6a543c, x, y, Math.floor(y / 0.16), part((y + 1) / 0.16) < 0.09 ? 0.3 : 1)
              : wood(0x6a543c, x + y, z, Math.floor(z / 0.15), 0.72 + 0.4 * speck(z / 0.15, 2)),
        },
        {
          field: within(
            slab(0, 0, h / 2, w + 0.016, d + 0.016, h / 2 + 0.004),
            (x) => Math.abs(Math.abs(x) - w + 0.07) - 0.028,
          ),
          ink: rust,
        },
      ],
    )
  })
// 中身の重みで裾が広がり、口を縛った麻袋。
const sack = (n: number) =>
  once(`skiff-sack${n}`, () => {
    const tall = [0.62, 0.42][n]!,
      fat = [0.29, 0.34][n]!
    const shape: Field = (x, y, z) => {
      const a = Math.atan2(y, x),
        fold = 0.016 * Math.sin(a * 9 + z * 7 + n) * clamp((z - 0.1) / tall),
        t = z / tall,
        r =
          t < 0.86
            ? fat * (0.94 + 0.16 * Math.sin(t * 3)) * (1 - 0.72 * clamp((t - 0.3) / 0.56) ** 2)
            : fat * (0.27 + 1.1 * (t - 0.86))
      return Math.max(Math.hypot(x * (1 + 0.1 * n), y) - r - fold, -z, z - tall) * 0.8
    }
    return sculpt(
      grain,
      [-0.42, -0.42, 0],
      [0.42, 0.42, tall],
      [
        {
          field: within(
            (x, y) => Math.hypot(x, y) - fat * 0.36,
            (_x, _y, z) => Math.abs(z - tall * 0.85) - 0.02,
          ),
          ink: hemp,
        },
        {
          field: shape,
          ink: (x, y, z) => {
            const a = Math.atan2(y, x),
              weave = (Math.floor(a * 26) + Math.floor(z * 48)) % 2 ? 1 : 0.88,
              fold = Math.sin(a * 9 + z * 7 + n) > 0.4 ? 1.12 : 0.88
            if (mottle(x, y, z, 7, n + 3) > 0.76) return tint(0x4b3d2c, weave)
            return tint(0x85745a, weave * fold * (0.62 + 0.42 * clamp(z / 0.3)))
          },
        },
      ],
    )
  })
const coil = () =>
  once('skiff-coil', () =>
    sculpt(
      grain,
      [-0.3, -0.3, 0],
      [0.3, 0.3, 0.2],
      [
        {
          field: join(
            0,
            ...[0, 1, 2, 3, 4].map(
              (i): Field =>
                (x, y, z) =>
                  Math.hypot(
                    Math.hypot(x - 0.012 * (i % 2), y) - 0.235 + 0.03 * (i % 3),
                    z - 0.026 - i * 0.034,
                  ) - 0.024,
            ),
          ),
          ink: hemp,
        },
        {
          field: join(0, ball(0.1, 0.1, 0.02, 0.022), limb(0.2, 0.1, 0.02, 0.28, -0.1, 0.02, 0.02)),
          ink: hemp,
        },
      ],
    ),
  )
// left に灯りを持たせると、舳先の柱に吊る。
export function skiff(out: Volumes, s: Subject, seconds: number): Drawn {
  const root = frame(s.x, s.y, s.z, s.facing),
    put = (v: Parameters<Volumes['put']>[0], x: number, y: number, z: number, turn = 0) =>
      out.put(v, chain(root, frame(x, y, z, turn)), {})
  for (const fore of [true, false]) {
    put(bottom(fore), 0, 0, 0)
    for (const y of [-1, 1]) put(side(y, fore), 0, 0, 0)
  }
  for (const x of [-1, 1]) put(ends(x), 0, 0, 0)
  put(gate(), 0, -1.24, deck - 0.1)
  put(post(), mast.x, mast.y, 0.3, Math.PI)
  put(crate(), -0.98, -0.72, deck, 0.13)
  put(sack(0), 1.52, -0.66, deck, 0.4)
  put(sack(1), 1.86, -0.86, deck, 2)
  put(sack(1), -2.02, -0.8, deck, 1.1)
  put(coil(), -2.55, 0.62, deck + 0.06, 0.6)
  const here: Vec = [s.x, s.y, s.z]
  const drawn: Drawn = { head: here, chest: here, hands: [here, here], feet: [here, here] }
  if (!s.left?.lit) return drawn
  // 吊った灯りは、波に合わせてゆっくり振れる。
  const hung = chain(
    chain(root, frame(mast.x, mast.y, 0.3, Math.PI)),
    frame(mast.arm, 0, mast.tall, 0, 0.07 * Math.sin(seconds * 1.1)),
  )
  out.put(lantern(true), hung, {})
  drawn.flame = at(hung, [0, 0, lanternCore])
  return drawn
}
