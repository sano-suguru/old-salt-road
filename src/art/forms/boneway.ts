import { build, join, type Shape } from '../bits.ts'
import { hit } from '../bake.ts'
import { chance, clamp, cloud, grain, step } from '../grain.ts'
import type { Part } from '../part.ts'
import { dye, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { ore, pile } from './mine.ts'
import { curve } from './relics.ts'
import { sinew, strand } from './sinew.ts'

const half = Math.PI / 2,
  TAU = Math.PI * 2,
  gauge = 0.36

// 骨の軌道。u は中心からの横のずれ、s は道に沿う位置で、long は一区切りの長さ。
// 長い骨を継いだ二本を、伏せた肋骨の上に腱で縛る。間を引き綱が通る。
function way(u: number, s: number, z: number, long: number, ends: number) {
  if (z > 0.6 || Math.abs(u) > 1.1) return
  // 枕の肋骨。両端が反り上がる。傷んだ所は丸太で直してある。
  const n = Math.floor(s / 0.6 + 0.5),
    // 継ぎ目に掛かる肋骨は置かない。
    out = Math.max(ends, Math.abs(n * 0.6) - long / 2 + 0.1),
    id = chance(n, 3, 4),
    e = s - n * 0.6 + u * 0.1 * (id - 0.5),
    p = u + 0.07 * (id - 0.5)
  if (id > 0.72)
    put(Math.max(Math.hypot(e, z + 0.02) - 0.085, Math.abs(p) - 0.62, out), stuff.timber, p, e, id)
  else
    put(
      Math.max(
        Math.hypot(e * 0.8, z + 0.03 - 0.44 * p * p) - 0.066 + 0.03 * step(0.4, 0.72, Math.abs(p)),
        Math.abs(p) - 0.68 + 0.1 * chance(n, p > 0 ? 1 : 2, 7),
        out,
      ) * 0.9,
      stuff.tint,
      tone.bone,
      // 半ば土に埋もれ、泥を吸って黒ずんでいる。
      0.12 + 0.16 * grain(p * 6, e * 9, n) + 0.25 * step(0.5, 0.68, Math.abs(p)),
    )
  // 骨の軌道。両端の膨らみどうしを突き合わせる。上は擦れて平ら。
  const side = u > 0 ? 1 : -1,
    v = Math.abs(u) - gauge,
    k = Math.floor(s / 0.75 + (side > 0 ? 0.33 : 0)),
    m = s - (k + 0.5 - (side > 0 ? 0.33 : 0)) * 0.75,
    q = chance(k, side, 9),
    knob = step(0.2, 0.34, Math.abs(m)),
    gone = q < 0.05
  const l = Math.hypot(Math.abs(v - 0.02 * Math.sin(m * 4 + q * 6)) - 0.026 * knob, z - 0.115),
    d = Math.max(l - 0.07 - 0.024 * knob, Math.abs(m) - 0.365, z - 0.19, ends) * 0.9
  if (!gone && d < hit.d) {
    if (z > 0.165) dye(d, tone.bone, 0.74 + 0.2 * grain(m * 3, v * 20, k), 0.1)
    else put(d, stuff.bone, m, v, 0.4 + 0.5 * q)
  }
  // 継ぎ目と肋骨を縛る腱。
  if (Math.abs(e) < 0.12 && !gone)
    strand(
      Math.max(l - 0.09 - 0.02 * knob, Math.abs(e + v * 0.3) - 0.045, out),
      e * 3,
      Math.atan2(z - 0.115, v),
      n,
    )
  // 引き綱。道の中ほどの背骨の輪をくぐる。
  const at = 0.07 * Math.sin((s / long) * TAU),
    h = 0.085 + 0.055 * Math.exp(-((s / 0.3) ** 2))
  strand(Math.max(Math.hypot(u - at, z - h) - 0.036, ends), s, Math.atan2(z - h, u - at), 2)
  if (Math.abs(s) < 0.2 && Math.abs(u) < 0.4) {
    const c = Math.hypot(u, z - 0.14)
    put(
      Math.max(
        Math.min(
          Math.abs(c - 0.1) - 0.034,
          Math.hypot(Math.abs(u) * 0.6 - 0.1, z - 0.1) - 0.035,
          Math.hypot(u, (z - 0.27) * 0.6) - 0.034,
        ),
        Math.abs(s) - 0.075,
        Math.abs(u) - 0.25,
      ) * 0.9,
      stuff.bone,
      z,
      u,
      0.7,
    )
  }
}
// y の向き。
export const track =
  (y0: number, y1: number): Shape =>
  (x, y, z) =>
    way(x, y, z, 3, Math.max(y0 - y, y - y1))
// 骨の軌道。y の向きに 3 m。端は y=±1.5。
export const boneway = (): Part =>
  build(
    [-0.85, -1.5, -0.15],
    [0.85, 1.5, 0.45],
    [
      {
        form: join(
          track(-1.5, 1.5),
          ore([
            { x: 0.66, y: 0.35, z: 0, r: 0.1, seed: 4 },
            { x: -0.16, y: -0.9, z: 0, r: 0.09, seed: 7 },
          ]),
        ),
      },
    ],
    { moss: 0.12, seed: 4 },
    0.08,
  )
// 曲がった軌道。(0, 1.5) から (1.5, 0) へ、半径 1.5 m の四分の一の円。
export const bonewayBend = (): Part =>
  build(
    [-0.8, -0.8, -0.15],
    [1.5, 1.5, 0.45],
    [
      {
        form: (x, y, z) => {
          const p = 1.5 - x,
            q = 1.5 - y,
            long = 1.5 * half,
            s = Math.atan2(q, p) * 1.5 - long / 2
          way(Math.hypot(p, q) - 1.5, s, z, long, Math.abs(s) - long / 2)
        },
      },
    ],
    { moss: 0.12, seed: 9 },
    0.08,
  )

// 石を運ぶ橇。骨の橇足が軌道をまたぎ、肋骨の枠に皮を張る。長い向きは y、+y から腱で引く。
const hull: Shape = (x, y, z) => {
  const far = Math.hypot(x, y, z - 0.7) - 1.3
  if (far > 0.4) {
    put(far, stuff.bone)
    return
  }
  // 橇足。前が反り上がる。
  const nose = Math.max(0, y - 0.45),
    foot = z - 0.24 - nose * nose * 0.75,
    a = Math.abs(x) - gauge
  const run = Math.max(Math.hypot(a, foot * 0.85) - 0.072, Math.abs(y - 0.04) - 0.98, 0.18 - z)
  if (run < hit.d) put(run * 0.9, stuff.bone, y, a, x > 0 ? 0.8 : 0.5)
  for (const v of [-0.62, 0, 0.55])
    put(rod(x, y, z, [-0.46, v, 0.35], [0.46, v + 0.03, 0.35], 0.05), stuff.timber, x, z, 0.5 + v)
  // 皮の舟。底は丸く、縁へ向かって開く。肋骨の間で垂れる。
  const h = clamp((z - 0.36) / 0.72),
    wide = 0.24 + 0.36 * Math.sqrt(h),
    deep = 0.62 + 0.22 * h,
    gap = 0.31,
    n = Math.round(y / gap),
    e = y - n * gap,
    wave = Math.cos((e / gap) * TAU),
    round = (Math.abs(x / wide) ** 3 + Math.abs(y / deep) ** 3) ** (1 / 3),
    out = (round - 1) * (Math.abs(x) * deep > Math.abs(y) * wide ? wide : deep * 0.8) + 0.02 * wave,
    rim = 1 - 0.06 * wave + 0.05 * (grain(y * 5, x * 5, 2) - 0.5)
  const skin = Math.max(out, 0.36 - z, z - rim, Math.min(-out - 0.05, z - 0.44))
  if (skin < hit.d) put(skin * 0.8, stuff.skin, y, z + x * 0.4, 0.3 + 0.4 * cloud(y * 2, z * 2, 3))
  // 舟を囲む肋骨。先は縁の上へ出て、内へ曲がる。
  if (Math.abs(n) < 3) {
    const tip = 1.42 + 0.14 * chance(n, x > 0 ? 1 : 2, 5) - 0.05 * n * n,
      t = clamp((z - 0.3) / (tip - 0.3)),
      side = wide * Math.max(0, 1 - Math.abs(y / deep) ** 3) ** (1 / 3),
      line = side + 0.035 - 0.3 * step(0.62, 1.05, t)
    put(
      Math.max(Math.hypot(Math.abs(x) - line, e) - 0.068 + 0.036 * t, 0.28 - z, z - tip) * 0.75,
      stuff.bone,
      z,
      e,
      0.4 + 0.5 * chance(n, 4, 2),
    )
  }
  // 縁を回る腱。
  if (Math.abs(z - 0.98) < 0.2)
    strand(Math.hypot(out - 0.02, z - 0.98) - 0.034, x + y, Math.atan2(z - 0.98, out), 4)
}
// 橇の前へ伸びる引き綱。
const yoke = join(
  sinew(
    curve([
      [-gauge, 0.86, 0.36],
      [-0.2, 1.12, 0.2],
      [0, 1.34, 0.14],
      [0.03, 1.64, 0.1],
    ]),
    0.036,
    2,
  ),
  sinew(
    curve([
      [gauge, 0.86, 0.36],
      [0.2, 1.12, 0.2],
      [0, 1.34, 0.14],
    ]),
    0.036,
    6,
  ),
  (x, y, z) => strand(Math.hypot(x, y - 1.34, z - 0.14) - 0.075, y * 3, Math.atan2(z - 0.14, x), 3),
)
const load = pile(0, 0, 0.4, 0.58, 0.26, 17, 9, { z: 0.92, size: 0.85, lit: [3, 8, 12] })
export const sledge = (): Part =>
  build(
    [-0.85, -1.1, -0.05],
    [0.85, 1.7, 1.65],
    [
      {
        form: join(
          hull,
          yoke,
          ore(load),
          // 肋骨の先に結んだ布。
          (x, y, z) => knotted(x - 0.5, y + 0.66, z - 1.16, 0.05, 0.3, 7, true),
        ),
        solids: [{ x: 0, y: 0, w: 1.05, d: 1.6, z0: 0, z1: 1.2, stuff: 'wood', look: false }],
        glows: [{ x: 0, y: 0, z: 1.4, kind: 'blood', power: 0.5, reach: 2.6 }],
      },
    ],
    { moss: 0.1, seed: 3 },
    0.08,
  )
export const sledgeTipped = (): Part => {
  const t = 1.74,
    c = Math.cos(t),
    s = Math.sin(t)
  return build(
    [-1.3, -1.35, -0.15],
    [1.9, 1.75, 1.35],
    [
      {
        form: join(
          (x, y, z) => {
            const p = x + 0.35,
              q = z - 0.62
            hull(p * c - q * s, y + 0.08 * p, p * s + q * c)
          },
          // 切れた引き綱。
          sinew(
            curve([
              [-0.5, 0.9, 0.9],
              [-0.42, 1.2, 0.4],
              [-0.2, 1.42, 0.04],
              [0.25, 1.56, 0.03],
              [0.6, 1.4, 0.03],
            ]),
            0.036,
            5,
          ),
          ore(pile(1, 0.1, 0.75, 0.9, 0.42, 24, 14, { size: 0.95, lit: [2, 10, 18] })),
        ),
        solids: [
          { x: 0.1, y: 0, w: 1.3, d: 1.6, z0: 0, z1: 1.05, stuff: 'wood', look: false },
          { x: 1.05, y: 0.1, w: 0.7, d: 1.1, z0: 0, z1: 0.4, stuff: 'stone', look: false },
        ],
        glows: [{ x: 1.1, y: 0.2, z: 0.6, kind: 'blood', power: 0.5, reach: 2.6 }],
      },
    ],
    { moss: 0.1, seed: 3 },
    0.08,
  )
}
