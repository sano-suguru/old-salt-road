import { hit, type Form } from '../bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { wrap, type Glow, type Part, type Solid } from '../part.ts'
import { box, dye, egg, put, rod, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { crest } from '../crest.ts'
import { knotted } from './cloth.ts'
import { taper } from './fittings.ts'
import { curve, join } from './relics.ts'

type P = readonly [number, number, number]
const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// 地面から這い上がった血管。太さは節ごとに膨らむ。
// tie は柱への留め方。nail は後から釘で打った鉄の又釘、band は初めから作られた淡い金の輪。
type Vessel = {
  path: readonly P[]
  r: number
  end?: number
  seed: number
  tie?: 'nail' | 'band'
}
export function vessel(o: Vessel): Form {
  const { path, r, end = r, seed, tie } = o
  let run = 0
  const parts = path.slice(1).map((b, i) => {
    const a = path[i]!,
      long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      q = { a, b, from: run, long }
    run += long
    return q
  })
  const middle = (k: 0 | 1 | 2) => {
      const v = path.map((p) => p[k])
      return (Math.min(...v) + Math.max(...v)) / 2
    },
    mid: P = [middle(0), middle(1), middle(2)],
    far = Math.max(...path.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]))) + r
  return (x, y, z) => {
    const out = Math.hypot(x - mid[0], y - mid[1], z - mid[2]) - far
    if (out > 0.7) {
      put(out, stuff.flesh)
      return
    }
    let best = 1e9,
      s = 0,
      ex = 0,
      ey = 0,
      ez = 0
    for (const q of parts) {
      const ux = q.b[0] - q.a[0],
        uy = q.b[1] - q.a[1],
        uz = q.b[2] - q.a[2],
        px = x - q.a[0],
        py = y - q.a[1],
        pz = z - q.a[2],
        h = clamp((px * ux + py * uy + pz * uz) / (q.long * q.long)),
        d = Math.hypot(px - ux * h, py - uy * h, pz - uz * h)
      if (d < best) {
        best = d
        s = q.from + q.long * h
        ex = px - ux * h
        ey = py - uy * h
        ez = pz - uz * h
      }
    }
    // 弁の所で締まり、その先で膨らむ。
    const knot = fract(s / 0.34 + seed * 0.37),
      wide = mix(r, end, s / run) * (0.86 + 0.34 * Math.sin(Math.PI * knot) ** 0.7),
      d = best - wide
    if (tie) {
      const at = Math.abs(fract(s / 0.46 + 0.5) - 0.5) * 0.46
      if (tie === 'band') put(Math.max(d - 0.018, at - 0.03), stuff.tint, tone.wax, 0.38, 1)
      else {
        put(Math.max(d - 0.022, at - 0.026), stuff.iron, 0, 0, 0.2)
        // 又釘の頭と、刺した所からにじんだ血。
        put(Math.max(d - 0.05, at - 0.034, 0.02 - Math.abs(ez)), stuff.iron, 0, 0, 0.9)
      }
    }
    if (d >= hit.d) return
    const line = grain(s * 3, Math.atan2(ey, ex) * 1.6, seed),
      thin = tie === 'band'
    // 壁の薄い所だけ、中の血が透ける。
    const clear = cloud(s * 1.7, seed, 3) > 0.62 && knot > 0.3 && knot < 0.75 && line > 0.4
    if (clear) put(d, stuff.tint, line > 0.7 ? special.vein : special.ember, 0, 1)
    else
      put(
        d,
        stuff.tint,
        thin && line > 0.62 ? tone.pallor : line < 0.3 ? tone.gore : tone.flesh,
        (thin ? 0.34 : 0.22) + 0.3 * line - (knot < 0.12 ? 0.14 : 0),
        1,
      )
  }
}
// 人の胴ほどもある太い血管。縦に走る筋の束を薄い膜が包み、細い枝が表を這う。
// rings は淡い金の帯で締めた所、clamps は後から鉄の帯で留めた所。道筋に沿う長さで測る。
type Duct = {
  path: readonly P[]
  r: number
  end?: number
  seed: number
  rings?: readonly number[]
  clamps?: readonly number[]
  // 暗い所で形が沈まないよう、膜を明るくする量。
  pale?: number
}
export function duct(o: Duct): Form {
  const { path, r, end = r, seed, rings = [], clamps = [], pale = 0 } = o
  let run = 0
  const parts = path.slice(1).map((b, i) => {
    const a = path[i]!,
      v: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      long = Math.hypot(...v),
      q = { a, v, from: run, long }
    run += long
    return q
  })
  return (x, y, z) => {
    let best = 1e9,
      s = 0,
      a = 0
    for (const { a: p, v, from, long } of parts) {
      const px = x - p[0],
        py = y - p[1],
        pz = z - p[2],
        t = clamp((px * v[0] + py * v[1] + pz * v[2]) / (long * long)),
        e = px - v[0] * t,
        f = py - v[1] * t,
        g = pz - v[2] * t,
        d = Math.hypot(e, f, g)
      if (d >= best) continue
      best = d
      s = from + long * t
      a =
        Math.abs(v[2]) > long * 0.7
          ? Math.atan2(f, e)
          : Math.atan2(g, Math.abs(v[0]) > Math.abs(v[1]) ? f : e)
    }
    if (best > r + 0.9) {
      put(best - r - 0.1, stuff.flesh)
      return
    }
    let band = 9,
      iron = 9
    for (const at of rings) band = Math.min(band, Math.abs(s - at))
    for (const at of clamps) iron = Math.min(iron, Math.abs(s - at))
    const tight = Math.min(band, iron),
      twist = a + s * 0.32 + 0.3 * Math.sin(s * 0.9 + seed),
      cord = Math.abs(Math.sin(twist * 2.5)) ** 0.5,
      // 所々でゆるく膨らみ、帯の所で締まる。
      wide =
        mix(r, end, s / run) *
        (1 +
          0.12 * Math.sin(s * 1.1 + seed) +
          0.07 * Math.sin(s * 2.7 + a) -
          0.2 * step(0.4, 0, tight)),
      d = best - wide * (0.86 + 0.14 * cord)
    if (band < 0.12) put(d - 0.05, stuff.tint, tone.wax, 0.42 + 0.08 * Math.sin(a * 10), 1)
    if (iron < 0.07) put(d - 0.04, stuff.iron, a, s, 0.3)
    if (d >= hit.d) return
    const line = grain(s * 1.1, twist * 3.2, seed),
      fat = cloud(s * 0.55, Math.cos(a) * 1.3, seed + 4),
      branch = Math.abs(fract(twist * 0.32 + 0.16 * Math.sin(s * 2.3 + seed)) - 0.5)
    put(
      d - (branch < 0.02 ? 0.02 : 0),
      stuff.tint,
      branch < 0.02
        ? line > 0.45
          ? special.ember
          : tone.gore
        : fat + 0.35 * line > 0.76 - pale
          ? tone.pallor
          : cord < 0.4
            ? tone.gore
            : tone.flesh,
      branch < 0.02
        ? line > 0.45
          ? 0
          : 0.24
        : pale + 0.16 + 0.24 * line + 0.16 * cord - 0.14 * step(0.24, 0.1, tight),
      1,
    )
  }
}
// 柱に巻き付く道筋。
export const coil = (r: number, z0: number, z1: number, turns: number, from: number): P[] =>
  Array.from({ length: Math.ceil(turns * 9) + 1 }, (_, i) => {
    const t = i / Math.ceil(turns * 9),
      a = from + t * turns * TAU
    return [Math.cos(a) * r, Math.sin(a) * r, mix(z0, z1, t)]
  })

// 血を溜める薄い膜の袋。上を縛って吊り、底に溜まった血が光る。clear は血の澄み具合。
export const sac = (x: number, y: number, z: number, r: number, clear: boolean, seed: number) => {
  const l = Math.hypot(x, y, z)
  if (l > r * 2.6 + 0.6) {
    put(l - r * 2.2, stuff.wax)
    return
  }
  const a = Math.atan2(y, x),
    // 上はすぼまり、下は重みで膨らむ。
    neck = z > 0 ? 1 - 0.62 * step(0, r * 1.7, z) : 1 + 0.06 * Math.sin((z / r) * 4),
    d =
      (Math.hypot(x / neck, y / neck, z * (z > 0 ? 0.62 : 0.92)) - r) * 0.8 +
      0.012 * Math.sin(a * 5 + seed) * step(-r, r, z)
  // 膜を走る細い血管。
  const net =
      Math.abs(fract((a / TAU) * 4 + 0.22 * Math.sin(z * 14 + seed) + 0.1 * seed) - 0.5) * r * 1.6,
    // 血は口の近くまで満ち、上の膜だけが空いて透ける。
    level = z / r - 0.95 - 0.2 * Math.sin(a * 2 + seed),
    flow = grain(x * 9, y * 9, z * 7 + seed)
  if (net < 0.012 && level > -0.9) put(d - 0.012, stuff.tint, tone.gore, 0.5, 1)
  else if (level < 0) {
    // 底に溜まった濃い所ほど明るい。
    const hot = 0.2 - level * 0.3 + flow * 0.5
    put(
      d,
      stuff.tint,
      clear
        ? hot > 0.62
          ? special.fire
          : hot > 0.3
            ? special.spark
            : special.flare
        : hot > 0.84
          ? special.spark
          : hot > 0.5
            ? special.flare
            : special.blaze,
      0,
      1,
    )
  } else
    put(
      d,
      stuff.tint,
      level < 0.3 ? special.blaze : clear ? tone.wax : tone.pallor,
      clear ? 0.42 : 0.5 + 0.2 * flow,
      1,
    )
}
// 這い出した所。敷石か土が割れて持ち上がり、細い根が広がる。
const mouth = (seed: number, count: number, reach: number): Form => {
  const legs = Array.from({ length: count }, (_, i) => {
    const a = i * 2.4 + seed,
      far = reach * (0.7 + 0.5 * chance(i, 1, seed))
    return vessel({
      path: curve(
        [
          [0.1 * Math.cos(a), 0.1 * Math.sin(a), 0.2],
          [far * 0.45 * Math.cos(a + 0.3), far * 0.45 * Math.sin(a + 0.3), 0.075],
          [far * 0.8 * Math.cos(a - 0.1), far * 0.8 * Math.sin(a - 0.1), 0.05],
          [far * Math.cos(a + 0.15), far * Math.sin(a + 0.15), -0.08],
        ],
        3,
      ),
      r: 0.052,
      end: 0.026,
      seed: seed + i,
    })
  })
  return join(...legs, (x, y, z) => {
    if (z > 0.7) return
    const l = Math.hypot(x, y)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + seed * 2,
        q = 0.24 + 0.16 * chance(i, 5, seed),
        c = Math.cos(a),
        n = Math.sin(a),
        u = x * c + y * n - q,
        v = y * c - x * n,
        // 柱の側が持ち上がる。
        w = z - 0.05 + u * 0.5
      put(
        box(u, v, w, 0.11, 0.09 + 0.05 * chance(i, 6, seed), 0.045) - 0.01,
        i % 3 ? stuff.stone : stuff.rubble,
        u,
        v,
        0.2 + 0.5 * chance(i, 7, seed),
      )
    }
    put(l * 0.45 + z * 0.9 - 0.2 + (cloud(x * 4, y * 4, 2) - 0.5) * 0.12, stuff.earth)
  })
}
const post: readonly Solid[] = [
  { x: 0, y: 0, w: 0.26, d: 0.26, z0: 0, z1: 2.9, look: false, stuff: 'wood' },
]
// 後から街道と村に立てた物。曲がった丸太に管を又釘で留め、肋の先へ袋を縛り付けた。
const arm = { y: 0.86, z: 2.42 } as const
const rough = (full: boolean, ground = true): Form => {
  const wound = coil(0.13, 0.12, 2.75, 2.4, 0.4)
  return join(
    ...(ground ? [mouth(3, 4, 0.72)] : []),
    (x, y, z) => {
      const p = x - 0.05 * Math.sin(z * 1.4),
        q = y + 0.03 * Math.sin(z * 2.1)
      const l = Math.hypot(p, q),
        a = Math.atan2(q, p)
      if (l < 0.9)
        put(
          Math.max(
            l - 0.1 - 0.016 * Math.sin(a * 3 + z * 1.2) + 0.012 * z,
            z - 2.95 - 0.14 * chance(Math.floor(a * 3), 1, 4),
            -0.4 - z,
          ) * 0.9,
          stuff.bark,
          z,
          a * 0.12,
        )
      // 木口に釘で留めた肋骨
      if (z > 2) {
        for (const [i, [ya, za, yb, zb, r]] of (
          [
            [-0.16, 2.74, 0.24, 2.96, 0.055],
            [0.24, 2.96, 0.62, 2.95, 0.05],
            [0.62, 2.95, 0.88, 2.78, 0.04],
          ] as const
        ).entries())
          put(rod(x, y, z, [0.02, ya, za], [0.02, yb, zb], r, r * 0.9), stuff.bone, y, i, 1)
        for (const e of [-0.07, 0.12])
          put(rod(x, y, z, [-0.1, e, 2.86], [0.13, e, 2.86], 0.02), stuff.iron, 0, 0, 0.9)
      }
      // 継ぎ目から垂れて乾いた血
      if (z < 2.7 && cloud(a * 2, 1, 7) > 0.56 && z > 0.5)
        put(Math.max(l - 0.108, Math.abs(z - 1.9) - 0.7 * cloud(a * 5, 2, 3)), stuff.gore)
    },
    vessel({
      path: curve(
        [...wound, [0.1, 0.1, 2.98], [0.09, 0.42, 3.05], [0.05, 0.78, 2.93], [0, arm.y, 2.76]],
        2,
      ),
      r: 0.055,
      end: 0.04,
      seed: 5,
      tie: 'nail',
    }),
    (x, y, z) => {
      const v = y - arm.y
      if (full) sac(x, v, z - arm.z, 0.2, false, 2)
      else if (Math.hypot(x, v, z - 2.45) < 0.8) {
        // 切り取られた袋。口だけが縮んで残る。
        const l = Math.hypot(x, v),
          low = 2.5 - 0.14 * cloud(x * 14, v * 14, 2)
        put(
          Math.max(Math.abs(l - 0.05 - (2.72 - z) * 0.24) - 0.022, z - 2.7, low - z) * 0.8,
          stuff.tint,
          tone.flesh,
          0.3,
          1,
        )
      }
      // 袋の口を縛った紐
      put(Math.max(Math.hypot(x, v) - 0.062, Math.abs(z - 2.73) - 0.035), stuff.rope, z, 0)
    },
    (x, y, z) => knotted(x, y, z - 1.12, 0.13, 0.42, 4, true),
  )
}
// 古い灯り。淡い金色の骨の柱を彫り、血管を溝に沿わせ、指の骨が花のように袋を支える。
const pillar = (full: boolean): Form =>
  join(
    mouth(8, 3, 0.62),
    (x, y, z) => {
      const l = Math.hypot(x, y)
      if (l > 1.2) return
      const a = Math.atan2(y, x)
      // 八角の台と、供え物を置く縁
      if (z < 0.8) {
        const oct = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * Math.SQRT1_2)
        put(Math.max(oct - 0.34, z - 0.12, -0.3 - z), stuff.dressed, a * 0.3, z, 0.5)
        put(
          Math.max(oct - 0.24 + 0.04 * Math.sin((z - 0.12) * 14), z - 0.42, 0.1 - z),
          stuff.dressed,
          a * 0.3,
          z,
          0.8,
        )
      }
      // 縦溝のある柱。節ごとに輪を彫る。
      const node = Math.exp(-(((fract(z / 0.86) - 0.5) / 0.09) ** 2)),
        flute = 0.012 * Math.cos(a * 8)
      dye(
        Math.max(l - 0.1 + 0.012 * z - flute - 0.035 * node, z - 2.5, 0.36 - z) * 0.9,
        node > 0.4 ? tone.wax : tone.bone,
        node > 0.4 ? 0.46 : 0.74 + flute * 14,
        0.16,
      )
      // 袋を受ける五本の指
      if (z > 2.2)
        for (let i = 0; i < 5; i++) {
          const t = (i / 5) * TAU + 0.3,
            c = Math.cos(t),
            n = Math.sin(t)
          for (const [r0, z0, r1, z1, w] of [
            [0.05, 2.42, 0.2, 2.56, 0.04],
            [0.2, 2.56, 0.265, 2.78, 0.034],
            [0.265, 2.78, 0.22, 2.98, 0.026],
          ] as const) {
            put(
              rod(x, y, z, [c * r0, n * r0, z0], [c * r1, n * r1, z1], w, w * 0.86),
              stuff.tint,
              tone.bone,
              0.82,
              1,
            )
            put(Math.hypot(x - c * r1, y - n * r1, z - z1) - w * 1.15, stuff.tint, tone.wax, 0.5, 1)
          }
        }
    },
    vessel({
      path: [...coil(0.135, 0.3, 2.36, 1.5, 1.2), [0, 0.02, 2.5]],
      r: 0.038,
      end: 0.03,
      seed: 2,
      tie: 'band',
    }),
    (x, y, z) => {
      if (full) sac(x, y, z - 2.82, 0.2, true, 6)
      else
        put(
          Math.max(Math.hypot(x, y) - 0.09, Math.abs(z - 2.52) - 0.06) * 0.8,
          stuff.tint,
          tone.flesh,
          0.3,
          1,
        )
    },
    (x, y, z) => {
      // 縁に残る蝋と、結んだ布
      if (z < 1) {
        taper(x - 0.26, y - 0.06, z - 0.12, 0.03, 0.12)
        taper(x - 0.14, y - 0.25, z - 0.12, 0.032, 0.07)
        taper(x + 0.05, y - 0.28, z - 0.12, 0.028, 0.1)
      }
      knotted(x, y, z - 1.5, 0.125, 0.36, 2)
    },
  )
// 壁のくぼみの祭壇。背を壁に付け、+y を通りへ向ける。血管は敷石を割って上がり、くぼみの中で袋になる。
const niche: Form = join(
  (x, y, z) => {
    const u = Math.abs(x)
    if (u > 1.4 || y < -1 || y > 1.4) return
    // 縁取りのある石の壁と、尖った屋根
    const top = 2.72 - u * 0.95,
      arch = z > 1.72 ? Math.hypot(u + 0.12, z - 1.72) - 0.46 : u - 0.34,
      hollow = Math.max(arch, 0.96 - z, -0.16 - y)
    const wall = Math.max(u - 0.62, y - 0.1, -0.3 - y, z - top)
    put(
      Math.max(wall, -hollow),
      y > 0 && arch < 0.14 && z > 0.9 ? stuff.dressed : stuff.stone,
      x,
      z,
      arch < 0.14
        ? 0.8
        : 0.3 +
            0.5 *
              chance(
                Math.floor(z / 0.34),
                Math.floor(x / 0.5 + (Math.floor(z / 0.34) & 1) * 0.5),
                3,
              ),
    )
    // くぼみの奥は、漆喰に淡い金を塗った跡が残る。
    if (hollow < 0.1 && y < -0.08)
      put(
        Math.max(Math.abs(y + 0.17) - 0.03, arch - 0.02, 0.94 - z),
        stuff.tint,
        cloud(x * 5, z * 5, 4) > 0.4 ? tone.wax : tone.plaster,
        0.42 + 0.16 * (1 - arch),
        1,
      )
    // 骨の柱と、弧を描く縁
    put(
      Math.max(
        Math.hypot(u - 0.42, y - 0.12) - 0.05 - 0.02 * Math.exp(-(((z - 1.7) / 0.06) ** 2)),
        0.96 - z,
        z - 1.76,
      ),
      stuff.tint,
      tone.bone,
      0.8,
      1,
    )
    if (z > 1.7)
      put(
        Math.max(Math.abs(arch - 0.05) - 0.05, Math.abs(y - 0.12) - 0.05),
        stuff.tint,
        tone.bone,
        0.74 + 0.1 * Math.sin(Math.atan2(z - 1.72, u) * 18),
        1,
      )
    // 破風の印
    if (z > 2.2)
      put(
        Math.max(crest(x, z - 2.36, 0.09), Math.abs(y - 0.12) - 0.05),
        stuff.tint,
        tone.wax,
        0.5,
        1,
      )
    // 供え物の台
    put(box(x, y - 0.1, z - 0.88, 0.6, 0.3, 0.07), stuff.dressed, x, z, 0.9)
    put(
      box(x, y - 0.02, z - 0.42, 0.44 + 0.05 * Math.cos(z * 7), 0.2, 0.42),
      stuff.dressed,
      x,
      z,
      0.4,
    )
    put(box(x, y - 0.12, z - 0.05, 0.66, 0.34, 0.08), stuff.stone, x, z, 0.5)
  },
  vessel({
    path: curve(
      [
        [0.62, 0.62, -0.1],
        [0.5, 0.5, 0.06],
        [0.3, 0.42, 0.2],
        [0.34, 0.3, 0.6],
        [0.2, 0.42, 0.9],
        [0.12, 0.2, 1.02],
        [0.24, 0.02, 1.4],
        [0.1, 0, 1.95],
        [0, 0.02, 2.02],
        [0, 0.03, 1.86],
      ],
      3,
    ),
    r: 0.048,
    end: 0.034,
    seed: 4,
    tie: 'band',
  }),
  (x, y, z) => {
    sac(x, y - 0.03, z - 1.5, 0.19, true, 3)
    // 蝋、花、結んだ布
    if (z > 0.7 && z < 1.6) {
      for (const [u, v, h] of [
        [-0.48, 0.28, 0.16],
        [-0.38, 0.32, 0.08],
        [0.45, 0.26, 0.12],
        [-0.28, 0.2, 0.05],
      ] as const)
        taper(x - u, y - v, z - 0.94, 0.032, h)
      for (let i = 0; i < 5; i++) {
        const u = x - 0.02 - i * 0.08,
          v = y - 0.3 - 0.05 * Math.sin(i * 5)
        dye(egg(u, v, z - 0.97, 0.04, 0.035, 0.03), i % 3 ? tone.linen : tone.cloth, 0.6)
      }
    }
    if (x < 0) knotted(x + 0.42, y - 0.12, z - 1.5, 0.05, 0.34, 7, true)
  },
  (x, y, z) => {
    // 血管の這い出した敷石
    if (z > 0.6) return
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3,
        u = x - 0.6 - 0.2 * Math.cos(a),
        v = y - 0.62 - 0.17 * Math.sin(a)
      put(
        box(u, v, z - 0.03 + (u * Math.cos(a) + v * Math.sin(a)) * 0.4, 0.1, 0.08, 0.05),
        stuff.stone,
        u,
        v,
        0.2 + 0.5 * chance(i, 2, 9),
      )
    }
  },
)
const shine = (x: number, y: number, z: number, power = 1.25, reach = 8.5): Glow => ({
  x,
  y,
  z,
  kind: 'blood',
  power,
  reach,
  flame: 0,
})
// 桟橋の灯り。血管は水の中から杭を伝って上がる。
export const lampOver = (leg: Form, root: number): Part => ({
  lo: [-0.45, -0.45, root],
  hi: [0.45, 1.2, 3.25],
  form: wrap(
    join(
      leg,
      rough(true, false),
      vessel({
        path: [...coil(0.15, root, 0.1, 2.2, 0.4 - TAU * 0.2)],
        r: 0.06,
        seed: 9,
        tie: 'nail',
      }),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.1 },
  solids: [{ x: 0, y: 0, w: 0.2, d: 0.2, z0: root, z1: 2.9, look: false, stuff: 'wood' }],
  glows: [shine(0, arm.y, arm.z)],
})
const upright = { growth: { moss: 0.12 }, slack: 0.08, solids: post } as const
export const lampBlood: Part = {
  lo: [-0.95, -0.95, -0.25],
  hi: [0.95, 1.2, 3.25],
  form: wrap(rough(true)),
  glows: [shine(0, arm.y, arm.z)],
  ...upright,
}
export const lampEmpty: Part = {
  lo: [-0.95, -0.95, -0.25],
  hi: [0.95, 1.2, 3.25],
  form: wrap(rough(false)),
  ...upright,
}
const old = { lo: [-0.8, -0.8, -0.25], hi: [0.8, 0.8, 3.2], ...upright } as const
export const lampOld: Part = { form: wrap(pillar(true)), glows: [shine(0, 0, 2.86)], ...old }
export const lampOldEmpty: Part = { form: wrap(pillar(false)), ...old }
export const lampNiche: Part = {
  lo: [-0.75, -0.35, -0.2],
  hi: [0.95, 0.95, 2.85],
  form: wrap(niche),
  glows: [shine(0, 0.35, 1.5, 1.2, 7)],
  growth: { moss: 0.24, seed: 4, shelter: (x, _, z) => Math.abs(x) < 0.46 && z > 0.9 && z < 2.2 },
  slack: 0.1,
  solids: [
    { x: 0, y: -0.05, w: 1.24, d: 0.42, z0: 0, z1: 2.4 },
    { x: 0, y: 0.12, w: 1.2, d: 0.6, z0: 0, z1: 0.95, look: false },
  ],
}
