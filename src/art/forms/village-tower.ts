import { hit, type Form } from '../bake.ts'
import { crest } from '../crest.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { course, dye, masonry, put, rod, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { bars, curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { coil, vessel } from './veins.ts'
import { upheave } from './upheave.ts'
import { clad, near } from './village-kit.ts'

// 血を汲む塔。礼拝堂の内陣の上に立つ。祭壇の裏から上がる太い血管を四本の骨で囲み、
// 頂の水盤へ血を上げ、そこから管で家々の灯りへ流す。原点は内陣の中心、+y が見る側。
type P = readonly [number, number, number]
const TAU = Math.PI * 2
const drum = { r: 1.98, low: 2.7, top: 7.1 } as const
const pool = 15.9
// 骨の道筋。根元は壁の外、上は水盤を抱える指のように開いてから、内へ曲がる。
const spine: readonly (readonly [r: number, z: number, w: number])[] = [
  [3.95, -0.9, 0.56],
  [4.05, 0.9, 0.5],
  [3.86, 3, 0.43],
  [3.3, 6, 0.37],
  [2.5, 9, 0.32],
  [2.0, 11.6, 0.29],
  [2.12, 13.6, 0.29],
  [2.75, 15.4, 0.26],
  [3.14, 17.2, 0.2],
  [2.95, 19, 0.13],
  [2.1, 20.4, 0.045],
]
// 西の二本は礼拝堂の控え壁の外へ、東の二本は内陣の壁の外へ下ろす。
const legs = [0.78, Math.PI - 1.02, Math.PI + 1.02, -0.78]
const reach = (z: number) => {
  for (let i = 1; i < spine.length; i++) {
    const a = spine[i - 1]!,
      b = spine[i]!
    if (z <= b[1]) return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])
  }
  return spine[spine.length - 1]![0]
}
// 骨の一本。継ぎ目ごとに彫った帯を巻き、古い所ほど丁寧に磨いてある。
const rib = (turn: number, seed: number): Form => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    path = curve(
      spine.map(([r, z]): P => [r, 0, z]),
      3,
    ),
    wide = (z: number) => {
      for (let i = 1; i < spine.length; i++) {
        const a = spine[i - 1]!,
          b = spine[i]!
        if (z <= b[1]) return a[2] + ((b[2] - a[2]) * (z - a[1])) / (b[1] - a[1])
      }
      return 0.045
    }
  return (x, y, z) => {
    const u = x * c + y * s,
      v = y * c - x * s
    if (Math.abs(v) > 1.1 || u < 0.9 || u > 5.4) return
    let best = 1e9,
      side = 0
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!,
        b = path[i]!
      if (z < a[2] - 1.2 || z > b[2] + 1.2) continue
      const p = b[0] - a[0],
        q = b[2] - a[2],
        t = clamp(((u - a[0]) * p + (z - a[2]) * q) / (p * p + q * q)),
        du = u - a[0] - p * t,
        dz = z - a[2] - q * t,
        // 外へ張り出し、内側に溝のある断面。
        d = Math.hypot(du * 0.8, v, dz) - wide(a[2] + q * t)
      if (d < best) {
        best = d
        side = du
      }
    }
    if (best >= hit.d + 0.2) return
    // 彫った帯は、低い所と、水盤を受ける所だけに置く。
    const band = Math.min(Math.abs(z - 2.3), Math.abs(z - 13.35), Math.abs(z - 17.3) * 1.4),
      carved = band < 0.24,
      groove = side < 0 ? 0.05 * step(0.1, 0.03, Math.abs(v)) : 0,
      old = cloud(z * 0.7, turn * 3, seed),
      // 関節の所で太り、間は痩せる。
      joint = 0.05 * Math.sin(z * 1.24 + seed) + 0.03 * Math.sin(z * 2.9 + seed * 2),
      crack = Math.abs(fract(grain(z * 0.6, v * 5, seed) * 2.3) - 0.5) < 0.03
    // 水盤の縁からあふれて乾いた血の筋。
    const spill =
      z < 15.6 && side > 0 && cloud(v * 9, seed, 4) > 0.5 && z > 15.4 - 7 * cloud(v * 6, seed, 9)
    put(
      best - (carved ? 0.07 - 0.04 * step(0.15, 0.24, band) : 0) + groove - joint,
      stuff.tint,
      spill ? tone.gore : carved && band > 0.15 ? tone.wax : tone.bone,
      spill
        ? 0.3 + 0.3 * grain(v * 14, z, 2)
        : carved
          ? band > 0.15
            ? 0.42
            : 0.62 + 0.24 * Math.sin(Math.atan2(v, side) * 9)
          : (crack ? 0.3 : 0.62) + 0.3 * (old - 0.5) - 0.26 * step(2.4, 0.2, z) - groove * 4,
      1,
    )
  }
}
// 内陣の上に積み足した円い壁。細い窓の奥で、管の血が光る。
const wall: Form = near([-2.4, -2.4, drum.low - 0.4], [2.4, 2.4, 9.4], (x, y, z) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    n = 8,
    k = Math.round((a / TAU) * n),
    u = (a - (k / n) * TAU) * drum.r,
    head = 5.75 + 0.28 - Math.abs(u) * 1.1,
    slit = Math.max(Math.abs(u) - 0.17, 3.95 - z, z - head)
  const shell = Math.max(l - drum.r, z - drum.top, drum.low - z, drum.r - 0.34 - l)
  put(
    Math.max(shell + masonry(a * drum.r, z, 0.36, 0.62, 41), -slit),
    stuff.dressed,
    a,
    z,
    course.id,
  )
  // 窓の縁取りと、奥で光る膜。
  put(Math.max(slit - 0.1, -slit, Math.abs(l - drum.r) - 0.07, 3.8 - z), stuff.dressed, u, z, 0.7)
  if (slit < 0.1) {
    const flow = grain(u * 7, z * 3, k)
    put(
      Math.max(slit, Math.abs(l - drum.r + 0.22) - 0.05),
      stuff.tint,
      flow > 0.86 ? special.blaze : flow > 0.42 ? special.vein : special.ember,
      0,
      1,
    )
    // 窓の骨の桟。
    put(
      Math.max(
        Math.min(Math.abs(u) - 0.03, Math.abs(fract(z / 0.5) - 0.5) * 0.5 - 0.03),
        slit,
        Math.abs(l - drum.r + 0.12) - 0.04,
      ),
      stuff.tint,
      tone.bone,
      0.6,
      1,
    )
  }
  // 胴を巻く二段の帯。下の段には印を並べて彫る。
  put(
    Math.max(Math.abs(l - drum.r - 0.02) - 0.13, Math.abs(z - 3.42) - 0.12),
    stuff.dressed,
    a,
    z,
    0.6,
  )
  const m = Math.round((a / TAU) * 20),
    w = (a - (m / 20) * TAU) * drum.r,
    mark = crest(w, z - 6.62, 0.085, 0.2)
  put(
    Math.max(Math.abs(l - drum.r - 0.03) - 0.1 + (mark < 0 ? 0.05 : 0), Math.abs(z - 6.6) - 0.27),
    stuff.tint,
    mark < 0 ? tone.wax : tone.sandstone,
    mark < 0 ? 0.32 : 0.5 + 0.2 * chance(m, 3, 5),
    1,
  )
  // 歯のように並ぶ持ち送り。
  put(
    Math.max(
      Math.abs(l - drum.r - 0.12) - 0.16,
      Math.abs(z - 6.98) - 0.13,
      Math.abs(fract((a / TAU) * 26) - 0.5) * 0.48 - 0.12,
    ),
    stuff.dressed,
    a,
    z,
    0.3,
  )
  // 管へ向かってすぼまる屋根。
  const c = 0.8,
    s = 0.6,
    q = l - 0.72
  if (q > -0.3)
    clad(
      'slate',
      a * 1.6,
      q * c - (z - 9) * s + 3,
      q * s + (z - 9) * c,
      Math.max(l - 2.42, 0.62 - l),
      9,
      0.8,
    )
})
// 塔の芯を上がる太い血管。弁の所で締まり、鼓動で中が光る。
const trunk: Form = near([-1.4, -1.8, -0.3], [1.5, 1.4, 15.6], (x, y, z) => {
  // 床では祭壇の奥の壁際にあり、屋根の上で塔の中心へ寄る。
  const low = step(4.6, 1.8, z),
    px = x - 0.12 * Math.sin(z * 0.7) - 0.75 * low,
    py = y - 0.08 * Math.sin(z * 1.1 + 1) + 1.2 * low,
    l = Math.hypot(px, py),
    a = Math.atan2(py, px),
    knot = fract(z / 1.35),
    r =
      (0.34 + 0.24 * step(3, 10, z)) * (0.8 + 0.36 * Math.sin(Math.PI * knot) ** 0.7) +
      0.9 * step(13.2, 15.3, z) ** 2,
    twist = a + z * 0.5,
    rope = 0.045 * Math.sin(twist * 5) + 0.025 * Math.sin(twist * 11 + z * 3)
  if (l > 2.4) return
  const d = l - r + rope,
    line = grain(z * 2.2, twist * 2.2, 3),
    thin = cloud(Math.cos(a) * 1.4 + z * 0.5, Math.sin(a) * 1.4, 6) > 0.5 && rope > -0.02
  const clear = thin && knot > 0.14
  put(
    Math.max(d, -0.3 - z, z - 15.2) * 0.8,
    stuff.tint,
    clear
      ? line > 0.84
        ? special.blaze
        : line > 0.42
          ? special.vein
          : special.ember
      : line > 0.66
        ? tone.pallor
        : line < 0.34
          ? tone.gore
          : tone.flesh,
    clear ? 0 : 0.2 + 0.32 * line - (knot < 0.12 ? 0.12 : 0),
    1,
  )
  // 弁を締める、彫りのある淡い金の輪。
  const ring = Math.min(knot, 1 - knot) * 1.35
  put(
    Math.max(Math.abs(d - 0.03) - 0.05, ring - 0.075, 9 - z, z - 14),
    stuff.tint,
    tone.wax,
    0.36 + 0.12 * Math.sin(a * 14),
    1,
  )
})
const bowl = (z: number) => 2.62 * Math.sqrt(clamp((z - 13.75) / 2.5)) + 0.12
// 頂の水盤。骨の指の間に膜を張り、汲み上げた血を溜める。
const basin: Form = near([-3.3, -3.3, 13.4], [3.3, 3.3, 17], (x, y, z) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  let gap = 9
  for (const t of legs) gap = Math.min(gap, Math.abs(((a - t + Math.PI * 3) % TAU) - Math.PI))
  // 指の間で縁が垂れる。
  const rim = 16.45 - 0.42 * Math.sin(Math.min(1, gap / 0.8) * 1.57) + 0.05 * Math.sin(a * 9),
    r = bowl(z),
    d = (Math.abs(l - r) - 0.055) * 0.62,
    level = z - pool,
    net = Math.abs(fract((a / TAU) * 15 + 0.25 * Math.sin(z * 5) + 0.12 * Math.sin(a * 7)) - 0.5)
  const flow = grain(a * 6, z * 3, 5)
  put(
    Math.max(d - (net < 0.045 ? 0.03 : 0), z - rim, 13.7 - z),
    stuff.tint,
    net < 0.045
      ? tone.flesh
      : level < 0.05
        ? flow > 0.88
          ? special.blaze
          : flow > 0.5
            ? special.vein
            : special.ember
        : tone.pallor,
    net < 0.045 ? 0.3 : 0.4 + 0.3 * flow,
    1,
  )
  // 縁を縫う綱。
  put(
    Math.hypot(l - 2.6, z - rim) - 0.075 + 0.02 * Math.sin(a * 40),
    stuff.tint,
    tone.bone,
    0.5 + 0.2 * Math.sin(a * 40),
    1,
  )
})
// 溜まった血。芯から湧いて、渦を巻く。
const blood: Form = near([-3, -3, 15], [3, 3, 16.6], (x, y, z) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    r = bowl(z)
  const turn = a + l * 0.9,
    u = Math.cos(turn) * l,
    v = Math.sin(turn) * l,
    warp = cloud(u * 1.3, v * 1.3, 2),
    // 細く光る流れは、途切れながら渦を巻く。
    swirl = 1 - Math.min(1, Math.abs(cloud(u * 1.1 + warp, v * 1.1, 5) - 0.5) * 14),
    skin = cloud(x * 2.4, y * 2.4, 8),
    // 中ほどは湧いて明るく、縁は濃く沈む。
    hot = 0.5 * Math.exp(-l * 1.5) + 0.34 * swirl * skin * step(2.7, 0.8, l) + 0.24 * skin
  put(
    Math.max(l - r + 0.03, z - pool - 0.12 * Math.exp(-l * 2.4) - 0.025 * swirl, pool - 0.25 - z),
    stuff.tint,
    hot > 0.66
      ? special.flare
      : hot > 0.5
        ? special.spark
        : hot > 0.36
          ? special.blaze
          : hot > 0.17
            ? special.vein
            : special.ember,
    0,
    1,
  )
})
const sag = (a: P, b: P, low: number): P[] =>
  [0, 0.25, 0.5, 0.75, 1].map((q): P => [
    a[0] + (b[0] - a[0]) * q,
    a[1] + (b[1] - a[1]) * q,
    a[2] + (b[2] - a[2]) * q - low * 4 * q * (1 - q),
  ])
// 骨どうしを縛る腱の綱。
const lash: Form[] = legs.flatMap((t, i) => {
  const at = (z: number): P => [Math.cos(t) * reach(z), Math.sin(t) * reach(z), z]
  const next = legs[(i + 1) % 4]!,
    to = (z: number): P => [Math.cos(next) * reach(z), Math.sin(next) * reach(z), z]
  return [
    sinew(sag(at(10.1), to(10.1), 0.05), 0.07, i + 2),
    sinew(sag(at(12.9), to(12.9), 0.28), 0.055, i + 7),
    sinew(sag(at(8.2), to(10), 0.1), 0.045, i + 11),
    // 巻き付けた所。
    ...[8.2, 10.1, 12.9].map((z): Form => {
      const p = at(z)
      return near(
        [p[0] - 0.4, p[1] - 0.4, z - 0.3],
        [p[0] + 0.4, p[1] + 0.4, z + 0.3],
        (x, y, h) => {
          const l = Math.hypot(x - p[0], y - p[1])
          put(
            Math.max(
              l - 0.35 + 0.03 * Math.abs(Math.sin((h + x * 0.2) * 40)),
              Math.abs(h - z) - 0.15,
            ),
            stuff.tint,
            tone.bone,
            0.3 + 0.3 * fract((h + x * 0.2) / 0.08),
            1,
          )
        },
      )
    }),
  ]
})
// 綱に結んだ祈りの布。古い物ほど色が抜けて千切れている。
const prayers: Form = join(
  ...legs.flatMap((t, i) => {
    const next = legs[(i + 1) % 4]!
    return Array.from({ length: 7 }, (_, k): Form => {
      const q = (k + 0.7) / 7.6,
        r = reach(12.9),
        x0 = Math.cos(t) * r * (1 - q) + Math.cos(next) * r * q,
        y0 = Math.sin(t) * r * (1 - q) + Math.sin(next) * r * q,
        z0 = 12.9 - 0.28 * 4 * q * (1 - q),
        long = 0.55 + 0.75 * chance(k, i, 6),
        c = Math.cos((t + next) / 2),
        s = Math.sin((t + next) / 2)
      return near([x0 - 0.2, y0 - 0.2, z0 - long], [x0 + 0.2, y0 + 0.2, z0], (x, y, z) => {
        const u = (y - y0) * c - (x - x0) * s,
          v = (x - x0) * c + (y - y0) * s,
          h = z0 - z,
          fold = 0.05 * Math.sin(h * 7 + k) + 0.05 * h
        dye(
          Math.max(
            Math.abs(u) - 0.085 + 0.03 * chance(Math.floor(h / 0.09), k, 3) * h,
            Math.abs(v - fold) - 0.024,
            h - long,
            -h,
          ) * 0.8,
          chance(k, i, 9) < 0.24 ? tone.russet : tone.linen,
          0.36 + 0.34 * chance(k, i, 2) - 0.12 * h,
          0.24,
        )
      })
    })
  }),
)
// 屋根の上の床。綱で骨へ縛った板で、鐘を撞く者が立つ。
const deck: Form = near([-2.4, -2.4, 9.5], [2.4, 2.4, 10.3], (x, y, z) => {
  const l = Math.hypot(x, y),
    n = Math.floor(x / 0.27),
    id = chance(n, 3, 4)
  put(
    Math.max(
      l - 2.08 - 0.22 * id,
      0.9 - l,
      Math.abs(z - 9.78 - 0.04 * id) - 0.045,
      fract(x / 0.27) < 0.1 ? 0.02 : -1,
    ),
    stuff.plank,
    y,
    x,
    id,
  )
})
// 水盤から外へ出て、壁を下りる管。後から足した物ほど乱暴に留めてある。
const pipes: Form = join(
  vessel({
    path: curve(
      [
        [0.5, 2.1, 15],
        [0.9, 2.5, 13.8],
        [1.35, 2.15, 12],
        [1.2, 2.2, 9.6],
        [1.15, 2.35, 8],
        [1.2, 2.2, 6],
        [1.35, 2.2, 4.6],
        [1.8, 2.5, 4.5],
        [2.55, 2.5, 4.98],
      ],
      4,
    ),
    r: 0.1,
    end: 0.085,
    seed: 3,
    tie: 'nail',
  }),
  vessel({
    path: curve(
      [
        [-1.6, 1.5, 14.8],
        [-2, 1.8, 13],
        [-1.7, 1.75, 11],
        [-1.6, 1.85, 8.4],
        [-1.45, 1.55, 6.8],
        [-1.4, 1.62, 5.2],
        [-1.5, 2.2, 4.6],
        [-1.86, 3.02, 4.98],
      ],
      4,
    ),
    r: 0.075,
    seed: 8,
    tie: 'band',
  }),
  vessel({ path: coil(0.72, 9.2, 14.2, 2.3, 0.6), r: 0.06, seed: 6 }),
)
// 水盤の上に、指の先から綱で吊った印。
const crown: Form = join(
  near([-1.2, -0.3, 17.8], [1.2, 0.3, 21.2], (x, y, z) => {
    put(
      Math.max(crest(x, z - 20, 0.66, 0.1), Math.abs(y) - 0.09) * 0.9,
      stuff.tint,
      tone.wax,
      0.4 + 0.24 * (cloud(x * 3, z * 3, 2) - 0.5),
      1,
    )
  }),
  ...legs.map((t, i) =>
    sinew(
      [
        [Math.cos(t) * 2.02, Math.sin(t) * 2.12, 20.35],
        [Math.cos(t) * 1.2, Math.sin(t) * 0.6, 19.95],
        [Math.cos(t) * 0.7, 0, 20.1],
      ],
      0.035,
      i + 20,
    ),
  ),
)
// 後から掛けた足場。片側だけで、途中で終わっている。
const stage: Form = bars([
  { a: [-2.9, 2.3, -0.4], b: [-2.75, 2.2, 8.3], w: 0.07, h: 0.07 },
  { a: [-3.6, 0.9, -0.4], b: [-3.3, 1, 8.7], w: 0.07, h: 0.07 },
  ...[3.6, 6.1].flatMap((z) => [
    { a: [-3.5, 0.8, z] as P, b: [-2.75, 2.45, z] as P, w: 0.05, h: 0.06 },
    { a: [-3.4, 1.05, z + 0.08] as P, b: [-1.7, 0.7, z + 0.08] as P, w: 0.05, h: 0.05 },
    { a: [-2.8, 2.2, z + 0.08] as P, b: [-1.2, 1.7, z + 0.08] as P, w: 0.05, h: 0.05 },
    { a: [-3.3, 1.2, z + 0.16] as P, b: [-2, 1.9, z + 0.16] as P, w: 0.17, h: 0.03 },
    { a: [-2.95, 0.95, z + 0.16] as P, b: [-1.75, 1.6, z + 0.16] as P, w: 0.17, h: 0.03 },
  ]),
  { a: [-3.55, 0.95, 0.3], b: [-2.8, 2.3, 3.5], w: 0.04, h: 0.05 },
  { a: [-2.85, 2.25, 3.8], b: [-3.4, 1, 6], w: 0.04, h: 0.05 },
])
// 礼拝堂の反対側へ回して掛ける。
const scaffold: Form = (x, y, z) => {
  const c = Math.cos(2.62),
    q = Math.sin(2.62)
  stage(x * c - y * q, y * c + x * q, z)
}
const frame: Form = join(
  wall,
  trunk,
  basin,
  deck,
  pipes,
  prayers,
  ...lash,
  ...legs.map((t, i) => rib(t, i + 3)),
)
export const bloodTower: Part = {
  lo: [-3.95, -4.6, -0.7],
  hi: [4.2, 4.6, 21.4],
  form: wrap(
    join(
      frame,
      blood,
      scaffold,
      crown,
      ...legs.map((t, i) =>
        upheave({
          x: Math.cos(t) * 4,
          y: Math.sin(t) * 4,
          rx: 0.5,
          ry: 0.5,
          reach: 0.7,
          high: 0.4,
          seed: i + 4,
          paved: true,
        }),
      ),
      (x, y, z) => {
        const p = legs[0]!
        knotted(x - Math.cos(p) * 4, y - Math.sin(p) * 4, z - 1.5, 0.52, 0.7, 5, true)
        const q = legs[1]!
        knotted(x - Math.cos(q) * 4, y - Math.sin(q) * 4, z - 1.8, 0.52, 0.5, 8)
      },
    ),
  ),
  growth: {
    moss: 0.12,
    seed: 12,
    shelter: (x, y, z) => z > 9 || Math.hypot(x, y) < 1.6,
  },
  slack: 0.1,
  solids: legs.map((t) => ({
    x: Math.cos(t) * 4,
    y: Math.sin(t) * 4,
    w: 0.95,
    d: 0.95,
    z0: 0,
    z1: 3,
    look: false,
    stuff: 'flesh' as const,
  })),
  glows: [
    { x: 0, y: 0, z: 17.2, kind: 'blood', power: 1.5, reach: 15, flame: 0 },
    { x: 0, y: 0.9, z: 11, kind: 'blood', power: 0.8, reach: 8, flame: 0 },
    { x: 0, y: 2.7, z: 4.8, kind: 'blood', power: 0.55, reach: 7, flame: 0 },
  ],
}

// 鐘。床の高さの梁から綱で吊り、鼓動に合わせて揺れる。原点は吊り元。
export const towerBell: Part = {
  lo: [-0.8, -0.8, -2.05],
  hi: [0.8, 0.8, 0.15],
  form: wrap((x, y, z) => {
    const l = Math.hypot(x, y),
      a = Math.atan2(y, x),
      h = -z - 0.5,
      r = 0.27 + 0.1 * h + 0.3 * step(0.7, 1.32, h) - 0.16 * step(0.12, 0, h)
    const body = Math.max(l - r, h - 1.3, -h)
    const ring = Math.min(Math.abs(h - 0.34), Math.abs(h - 0.98)) < 0.03
    if (body < 0.3)
      put(
        Math.max(body, Math.min(r - 0.09 - l, h - 0.14)) - (ring ? 0.02 : 0),
        stuff.tint,
        cloud(a * 2, h * 2, 4) > 0.56 ? tone.verdigris : tone.rust,
        0.36 + 0.3 * cloud(a * 5, h * 5, 1) + (ring ? 0.16 : 0),
        1,
      )
    // 胸に打ち出した印。
    if (Math.abs(a - Math.PI / 2) < 0.8)
      put(Math.max(crest(x, -h + 0.62, 0.13, 0.2), body - 0.035), stuff.tint, tone.wax, 0.34, 1)
    put(rod(x, y, z, [0, 0, 0.1], [0, 0, -0.55], 0.05), stuff.rope, z, 0)
    put(rod(x, y, z, [0, 0, -0.9], [0, 0.03, -1.86], 0.035), stuff.iron, 0, 0, 0.5)
    put(Math.hypot(x, y - 0.03, z + 1.88) - 0.11, stuff.iron, 0, 0, 0.8)
  }),
  slack: 0.08,
}
// 血を押し上げる袋。骨の間に吊り、鼓動でふくらむ。原点は上の結び目。
export const towerSac: Part = {
  lo: [-0.95, -0.95, -2.5],
  hi: [0.95, 0.95, 0.2],
  form: wrap((x, y, z) => {
    const l = Math.hypot(x, y),
      a = Math.atan2(y, x),
      h = -z,
      t = clamp(h / 2.1),
      r = 0.74 * Math.sin(Math.PI * t ** 1.35) ** 0.75 + 0.07,
      fold = 0.03 * Math.sin(a * 8 + h * 1.5) * (1 - t),
      d = Math.max(l - r - fold, h - 2.12, -h) * 0.75
    const net = Math.abs(
        fract((a / TAU) * 6 + 0.35 * Math.sin(h * 3.4) + 0.14 * Math.sin(a * 5 + h * 6)) - 0.5,
      ),
      level = h - 0.85 - 0.08 * Math.sin(a * 2),
      flow = grain(x * 5, y * 5, z * 4)
    if (net < 0.05) put(d - 0.028, stuff.tint, tone.gore, 0.42 + 0.2 * flow, 1)
    else if (level > 0)
      put(
        d,
        stuff.tint,
        flow > 0.8 ? special.blaze : flow > 0.4 || level > 0.9 ? special.vein : special.ember,
        0,
        1,
      )
    else put(d, stuff.tint, tone.pallor, 0.44 + 0.24 * flow, 1)
    put(Math.max(l - 0.13, Math.abs(h - 0.05) - 0.09), stuff.rope, h, 0)
    put(rod(x, y, z, [0, 0, -2.05], [0, 0, -2.45], 0.08, 0.06), stuff.flesh, h, a, 0.4)
  }),
  slack: 0.08,
}

// 岩に挟まれて折れた塔。折れ口は、石と骨ごとに不揃いに欠ける。
const snap = (x: number, y: number, z: number, at: number) =>
  z - at - 1.5 * (cloud(x * 1.1, y * 1.1, 7) - 0.5) - 0.4 * (cloud(x * 5, y * 5, z * 2) - 0.5)
// 根元は、押されて傾いたまま残る。
const lean = 0.2
export const towerStump: Part = {
  lo: [-4.4, -4.6, -0.7],
  hi: [5.8, 4.6, 9.6],
  form: wrap((x, y, z) => {
    const u = x * Math.cos(lean) - z * Math.sin(lean),
      w = z * Math.cos(lean) + x * Math.sin(lean)
    frame(u, y, w)
    hit.d = Math.max(hit.d, snap(u, y, w, 7.6))
  }),
  slack: 0.1,
  solids: [{ x: 0.6, y: 0, w: 5, d: 5, z0: 0, z1: 6 }],
  glows: [{ x: 1.4, y: 0.4, z: 8, kind: 'blood', power: 0.8, reach: 9, flame: 0 }],
}
// 頂は横倒しになり、水盤は潰れている。+x が頂の向き。
export const towerTop: Part = {
  lo: [-1.2, -3.7, -0.5],
  hi: [11.8, 3.7, 5.2],
  form: wrap((x, y, z) => {
    const w = x + 8.8,
      // 下側は地面にめり込み、上側は重みでひしゃげる。
      u = (z - 1.55) * (1 + 0.1 * Math.sin(w * 0.9))
    frame(-u, y, w)
    const hole = 0.5 - Math.hypot(w - 15.6, (y - 1) * 0.8) * 0.3 + 0.5 * cloud(w * 1.4, y * 1.4, 3)
    hit.d = Math.max(hit.d, -snap(-u, y, w, 9), u > 1.2 ? hole - 0.35 : -1)
    // 流れ出て固まりかけた血。
    const far = Math.hypot((x - 8.2) / 3.4, y / 3.2) + 0.5 * (cloud(x * 0.9, y * 0.9, 5) - 0.5)
    if (far < 1.3) {
      const flow = cloud(x * 1.7 + cloud(x, y, 2), y * 1.7, 6)
      put(
        Math.max((far - 1) * 1.4, z - 0.07, -0.3 - z),
        stuff.tint,
        flow > 0.74 ? special.vein : flow > 0.6 ? special.ember : tone.gore,
        flow > 0.6 ? 0 : 0.2 + 0.3 * flow,
        1,
      )
    }
  }),
  slack: 0.12,
  solids: [
    { x: 2.6, y: 0, w: 5, d: 4.4, z0: 0, z1: 3 },
    { x: 7.4, y: 0, w: 5, d: 5.6, z0: 0, z1: 3.6 },
  ],
  glows: [{ x: 7.4, y: 0, z: 2.6, kind: 'blood', power: 0.7, reach: 11, flame: 0 }],
}
