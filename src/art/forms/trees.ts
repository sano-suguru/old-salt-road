import { bearing } from '../bake.ts'
import { chance, clamp, cloud, grain, step } from '../grain.ts'
import { melt, put, rod, stuff } from '../shapes.ts'
import { steps, tone } from '../tones.ts'

type P = readonly [number, number, number]
const TAU = Math.PI * 2
export type Paintbrush = (x: number, y: number, z: number, ink: number, way: number) => void
export function tree(seed: number) {
  const a: P = [0, 0, -0.2],
    b: P = [0.4, -0.2, 1.6],
    c: P = [-0.1, -0.3, 3],
    d: P = [0.9, -0.1, 4.3],
    e: P = [-1.4, -0.4, 4.1],
    f: P = [1.9, 0.2, 3.4],
    g: P = [0.4, -0.5, 5.3],
    h: P = [-0.9, 0.9, 3.8]
  const form = (x: number, y: number, z: number) => {
    let t = rod(x, y, z, a, b, 0.32, 0.22)
    for (const [p, q, r, s] of [
      [b, c, 0.22, 0.17],
      [c, d, 0.15, 0.05],
      [c, e, 0.13, 0.05],
      [b, f, 0.12, 0.05],
      [c, g, 0.1, 0.03],
      [b, h, 0.11, 0.04],
    ] as const)
      t = melt(t, rod(x, y, z, p, q, r, s), 0.13)
    // 根の張り
    const turn = Math.atan2(y, x)
    if (z < 0.5) t -= 0.12 * (0.5 - z) * (1 + Math.sin(turn * 5 + seed))
    put((t + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.12) * 0.85, stuff.bark, z, turn)
  }
  // 葉は枝先ごとの丸い塊に分け、塊の下を暗く、上を明るくして重ねる。
  const crown = (count: number, base: number) => (set: Paintbrush) => {
    const tips: P[] = [d, e, f, g, h, [0.2, 0.2, 4.4]],
      tufts: { x: number; y: number; z: number; r: number }[] = []
    for (let i = 0; i < 26; i++) {
      const p = tips[i % tips.length]!
      tufts.push({
        x: p[0] + (chance(i, 1, seed) - 0.5) * 2,
        y: p[1] + (chance(i, 2, seed) - 0.5) * 2,
        z: p[2] + (chance(i, 3, seed) - 0.4) * 1.1,
        r: 0.38 + 0.3 * chance(i, 4, seed),
      })
    }
    for (let i = 0; i < count; i++) {
      const q = tufts[i % tufts.length]!
      const turn = chance(i, 11, seed) * TAU,
        rise = chance(i, 12, seed) * 1.5 - 0.5,
        flat = Math.sqrt(Math.max(0, 1 - rise * rise))
      const u = Math.cos(turn) * flat,
        v = Math.sin(turn) * flat,
        r = q.r * (0.82 + 0.25 * chance(i, 13, seed))
      const x = q.x + u * r,
        y = q.y + v * r,
        z = q.z + rise * r * 0.75
      const hue = chance(i, 14, seed)
      const ink =
        base + Math.floor(clamp(0.2 + 0.5 * step(-0.5, 0.9, rise) + 0.24 * hue) * (steps - 1))
      const way = bearing(u * 0.6 + (hue - 0.5) * 0.5, v * 0.6, 0.5 + rise * 0.6)
      for (const [da, db, dc, k] of [
        [0, 0, 0, 0],
        [0.042, 0, 0, 0],
        [0, 0.042, 0, 0],
        [0.042, 0.042, 0, -1],
        [0, 0, 0.042, 1],
      ] as const)
        set(x + da, y + db, z + dc, clamp(ink + k, base, base + steps - 1), way)
    }
  }
  return { form, crown }
}

export type Bounds = readonly [number, number, number]
// 範囲まで決まった植物。範囲は枝と葉から求めるので、枝ぶりを変えても切れない。
export type Plant = {
  lo: Bounds
  hi: Bounds
  form: (x: number, y: number, z: number) => void
  detail: (set: Paintbrush) => void
}
export type Limb = readonly [a: P, b: P, r: number, t: number]
// 葉のまとまり。r は横、h は縦の半分の大きさ。
export type Tuft = { x: number; y: number; z: number; r: number; h: number; tone: number }
export function dice(seed: number) {
  let n = 0
  return (a = 0, b = 1) => a + (b - a) * chance(n++, seed, 71)
}
type Dice = ReturnType<typeof dice>
const along = (a: P, b: P, t: number): P => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
// 根元から枝先まで、曲がりながら細くなる枝を並べる。
export function limb(
  out: Limb[],
  from: P,
  turn: number,
  rise: number,
  long: number,
  girth: number,
  r: Dice,
  bend = 0.5,
  lift = 0.25,
  parts = 3,
  end = 0.3,
): P[] {
  const path: P[] = [from]
  let p = from
  for (let i = 0; i < parts; i++) {
    turn += r(-bend, bend)
    rise += lift / parts + r(-bend, bend) * 0.4
    const l = long / parts,
      q: P = [
        p[0] + Math.cos(turn) * Math.cos(rise) * l,
        p[1] + Math.sin(turn) * Math.cos(rise) * l,
        p[2] + Math.sin(rise) * l,
      ]
    const g = (t: number) => girth * (1 - (1 - end) * t)
    out.push([p, q, g(i / parts), g((i + 1) / parts)])
    path.push(q)
    p = q
  }
  return path
}
// 枝を1本の木につなぐ時の、根元の張りと皮の凹凸。
export type Bark = {
  flare?: number
  rough?: number
  skin?: number
  roots?: number
  seed?: number
  // 根元の張りが始まる高さと、赤い皮に変わる高さ。
  foot?: number
  warm?: number
}
export function wood(
  limbs: readonly Limb[],
  {
    flare = 0.12,
    rough = 0.1,
    skin = stuff.bark,
    roots = 5,
    seed = 1,
    foot = 0.5,
    warm = 99,
  }: Bark = {},
) {
  const near = limbs.map(([a, b, r, t]) => {
    const m = along(a, b, 0.5)
    return [...m, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(r, t)] as const
  })
  return (x: number, y: number, z: number) => {
    let d = 1e9,
      thick = 0
    for (let i = 0; i < limbs.length; i++) {
      const n = near[i]!,
        far = Math.hypot(x - n[0], y - n[1], z - n[2]) - n[3]
      if (far > d + 0.12 || far > 1.5) {
        if (far < d) d = far
        continue
      }
      const [a, b, r, t] = limbs[i]!
      const e = rod(x, y, z, a, b, Math.max(r, 0.036), Math.max(t, 0.034))
      if (e < d) thick = r
      d = melt(d, e, Math.min(0.12, r))
    }
    if (d > 0.6) {
      put(d * 0.85, skin)
      return
    }
    const turn = Math.atan2(y, x)
    if (z < foot)
      d -= flare * (foot - Math.max(z, -0.2)) * (1 + Math.sin(turn * roots + seed)) * 1.4
    // 細い枝まで荒らすと、途中で切れて浮いた粒になる。
    d += (cloud(x * 4, y * 4, z * 2) - 0.5) * rough * clamp(thick * 6 - 0.2)
    if (z > warm) put(d * 0.85, stuff.tint, tone.clay, 0.26 + 0.3 * cloud(turn * 2, 1, z * 1.4))
    else put(d * 0.85, skin, z, turn * 0.4)
  }
}
export type Leafage = {
  // 面をどれだけ埋めるか。1で隙間がほぼなくなる。
  thick?: number
  // 葉1枚分の形。needle は外と下へ伸びる針、drip は垂れる葉。
  leaf?: 'broad' | 'needle' | 'small'
  // 内側の暗い葉を置くか。枯れかけの木では透かす。
  hollow?: boolean
  light?: number
  // 陰になる葉の色。明るい側と色相をずらす。
  under?: number
}
// 塊ごとに下を暗く、上を明るくし、縁だけ葉の形を見せる。
export function foliage(
  tufts: readonly Tuft[],
  seed: number,
  { thick = 0.6, leaf = 'broad', hollow = false, light = 0, under }: Leafage = {},
) {
  return (set: Paintbrush) => {
    if (!tufts.length) return
    const r = dice(seed + 40)
    let low = 1e9,
      high = -1e9,
      cx = 0,
      cy = 0
    for (const q of tufts) {
      low = Math.min(low, q.z - q.h)
      high = Math.max(high, q.z + q.h)
      cx += q.x / tufts.length
      cy += q.y / tufts.length
    }
    const wide = Math.max(...tufts.map((q) => Math.hypot(q.x - cx, q.y - cy) + q.r))
    const inside = (x: number, y: number, z: number, skip: Tuft) => {
      for (const q of tufts)
        if (
          q !== skip &&
          ((x - q.x) / q.r) ** 2 + ((y - q.y) / q.r) ** 2 + ((z - q.z) / q.h) ** 2 < 0.55
        )
          return true
      return false
    }
    // 内側の暗い層を先に置き、外の葉で上書きする。
    for (const shell of hollow ? [1] : [0, 1])
      for (const q of tufts) {
        const area = 4 * Math.PI * q.r * (q.r * 0.4 + q.h * 0.6),
          count = Math.round((area * (shell ? thick : 0.45)) / (shell ? 0.0055 : 0.006))
        for (let i = 0; i < count; i++) {
          const turn = r() * TAU,
            up = r(-0.8, 1),
            flat = Math.sqrt(1 - up * up),
            u = Math.cos(turn) * flat,
            v = Math.sin(turn) * flat
          // 球に見えないよう、塊の面を波打たせる。
          const lump = 0.62 + 0.76 * cloud(q.x * 5 + u * 2.6, q.y * 5 + v * 2.6, q.z * 5 + up * 2.6)
          const out = (shell ? r(0.88, 1.06) : 0.74) * lump,
            x = q.x + u * q.r * out,
            y = q.y + v * q.r * out,
            z = q.z + up * q.h * out
          if (inside(x, y, z, q)) continue
          const hue = r(),
            // 塊の中の高さ、木全体での高さ、葉ごとのむらの順に効かせる。
            v0 = shell
              ? 0.12 +
                0.42 * step(-0.55, 0.9, up) +
                0.2 * ((z - low) / Math.max(high - low, 0.1)) +
                0.2 * (hue - 0.4) +
                0.5 * (lump - 1) +
                light
              : 0.05 + 0.08 * hue
          const hues = under !== undefined && v0 < 0.42 + 0.12 * hue ? under : q.tone
          const ink = hues + clamp(Math.floor(v0 * steps), 0, steps - 1),
            way = bearing(
              u * 0.6 + ((x - cx) / wide) * 0.5 + (hue - 0.5) * 0.35,
              v * 0.6 + ((y - cy) / wide) * 0.5 + (r() - 0.5) * 0.35,
              0.42 + up * 0.6,
            )
          const top = hues + steps - 1,
            c = 0.042
          if (!shell || leaf === 'small') {
            set(x, y, z, ink, way)
            set(x + c, y, z, ink, way)
            if (shell) set(x, y, z + c, Math.min(ink + 1, top), way)
            else set(x, y + c, z, ink, way)
          } else if (leaf === 'needle') {
            // 針葉は外へ向かって垂れる短い線にする。
            for (let n = 0; n < 4; n++)
              set(
                x + u * n * c,
                y + v * n * c,
                z - n * n * 0.012,
                Math.max(hues, Math.min(top, ink + 1 - (n >> 1))),
                way,
              )
          } else {
            const w = Math.abs(u) > Math.abs(v)
            set(x, y, z, ink, way)
            set(x + (w ? 0 : c), y + (w ? c : 0), z, ink, way)
            set(x, y, z + c, Math.min(ink + 1, top), way)
            if (hue > 0.4) set(x + (w ? 0 : c), y + (w ? c : 0), z + c, Math.min(ink + 1, top), way)
            if (hue < 0.3) set(x, y, z - c, Math.max(ink - 1, hues), way)
          }
        }
      }
  }
}
// 枝と葉から範囲を決めて、1本の植物にする。
export function plant(
  limbs: readonly Limb[],
  tufts: readonly Tuft[],
  bark: Bark,
  leaves: Leafage,
  seed: number,
  more?: (set: Paintbrush, r: Dice) => void,
  pad = 0.25,
): Plant {
  const lo = [0, 0, 0],
    hi = [0, 0, 0]
  const grow = (p: P, r: number, h = r) => {
    for (let i = 0; i < 3; i++) {
      const e = i === 2 ? h : r
      lo[i] = Math.min(lo[i]!, p[i]! - e)
      hi[i] = Math.max(hi[i]!, p[i]! + e)
    }
  }
  for (const [a, b, r, t] of limbs) {
    grow(a, r + 0.12)
    grow(b, t + 0.12)
  }
  for (const q of tufts) grow([q.x, q.y, q.z], q.r * 1.2, q.h * 1.2)
  const paint = foliage(tufts, seed, leaves)
  return {
    lo: [lo[0]! - pad, lo[1]! - pad, -0.6],
    hi: [hi[0]! + pad, hi[1]! + pad, hi[2]! + 0.1],
    form: wood(limbs, { seed, ...bark }),
    detail: (set) => {
      paint(set)
      // 焼く前の確認でも呼ばれるので、毎回同じ乱数から始める。
      more?.(set, dice(seed + 90))
    },
  }
}
// 線を1画素ずつ置く。ink は根元から先までの割合で選ぶ。
export function stroke(
  set: Paintbrush,
  a: P,
  b: P,
  ink: (t: number) => number,
  way: number,
  sag = 0,
) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.036))
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = along(a, b, t)
    set(p[0], p[1], p[2] - sag * 4 * t * (1 - t), ink(t), way)
  }
}
// 帯の中の明るさを番号にする。
export const shade = (base: number, v: number) => base + clamp(Math.floor(v * steps), 0, steps - 1)

type Crown = {
  tall: number
  girth: number
  // 最初の枝の高さ（全体に対する割合）。
  fork: number
  count: number
  reach: number
  rise: number
  lift?: number
  lean?: number
  crook?: number
  twigs?: number
  bend?: number
}
// 幹と枝。枝先の位置も返すので、葉はそこへ付ける。
function boughs(r: Dice, o: Crown) {
  const { lean = 0.3, crook = 0.25, twigs = 2, lift = 0.4, bend = 0.45 } = o
  const limbs: Limb[] = [],
    tips: { p: P; t: number }[] = []
  const n = 5,
    aim = r() * TAU,
    trunk: P[] = [[0, 0, -0.6]]
  for (let i = 1; i <= n; i++) {
    const t = i / n
    trunk.push([
      Math.cos(aim) * lean * t * t + r(-crook, crook) * (i > 1 ? 1 : 0.3),
      Math.sin(aim) * lean * t * t + r(-crook, crook) * (i > 1 ? 1 : 0.3),
      o.tall * 0.8 * t,
    ])
  }
  const thick = (t: number) => o.girth * (1 - 0.82 * t)
  for (let i = 0; i < n; i++)
    limbs.push([trunk[i]!, trunk[i + 1]!, thick(i / n), thick((i + 1) / n)])
  const at = (t: number) => {
    const q = Math.min(n - 1, Math.floor(t * n))
    return along(trunk[q]!, trunk[q + 1]!, t * n - q)
  }
  const start = r() * TAU
  for (let i = 0; i < o.count; i++) {
    const t = o.fork + (1 - o.fork) * ((i + r(0, 0.6)) / o.count),
      turn = start + i * 2.4 + r(-0.4, 0.4),
      long = o.reach * (1.1 - 0.55 * t) * r(0.8, 1.2)
    const path = limb(
      limbs,
      at(t),
      turn,
      o.rise + r(-0.2, 0.2),
      long,
      thick(t) * 0.62,
      r,
      bend,
      lift,
    )
    tips.push({ p: path[3]!, t: 1 })
    for (let j = 0; j < twigs; j++) {
      const from = path[1 + (j % 2)]!,
        side = j & 1 ? 1 : -1
      const twig = limb(
        limbs,
        from,
        turn + side * r(0.6, 1.2),
        o.rise + r(0, 0.5),
        long * r(0.35, 0.6),
        thick(t) * 0.36,
        r,
        bend,
        lift,
        2,
      )
      tips.push({ p: twig[2]!, t: 0.7 })
    }
  }
  tips.push({ p: trunk[n]!, t: 1 })
  return { limbs, tips, trunk }
}
// 枝先ごとに、大きさの違う平たい塊を寄せる。1つの丸い玉にすると作り物に見える。
const tufts = (
  tips: readonly { p: P; t: number }[],
  r: Dice,
  size: number,
  flat: number,
  tones: readonly number[],
  spare = 0,
): Tuft[] =>
  tips.flatMap(({ p, t }) => {
    if (r() < spare) return []
    const q = size * r(0.72, 1.15) * (0.6 + 0.4 * t),
      // 色は木の片側にまとめる。塊ごとに変えると継ぎはぎに見える。
      hue =
        tones[
          Math.floor(
            clamp(grain(p[0] * 0.45 + 9, p[1] * 0.45, p[2] * 0.3) * 1.5 - 0.25, 0, 0.999) *
              tones.length,
          )
        ]!,
      turn = r() * TAU
    return Array.from({ length: 4 }, (_, i) => {
      const k = i ? r(0.42, 0.66) : 0.78,
        a = turn + i * 2.1 + r(-0.4, 0.4),
        off = i ? q * r(0.6, 0.85) : 0
      return {
        x: p[0] + Math.cos(a) * off,
        y: p[1] + Math.sin(a) * off,
        z: p[2] + q * flat * (i ? r(-0.35, 0.45) : 0.3),
        r: q * k,
        h: q * k * flat * r(0.85, 1.1),
        tone: hue,
      }
    })
  })

// 太い幹から横へ張る、幅の広い木。
export function broad(
  seed: number,
  tones: readonly number[],
  under: number,
  o: Partial<Crown> = {},
) {
  const r = dice(seed)
  const { limbs, tips } = boughs(r, {
    tall: 5.2,
    girth: 0.42,
    fork: 0.42,
    count: 7,
    reach: 2.9,
    rise: 0.25,
    lift: 0.7,
    ...o,
  })
  return plant(
    limbs,
    tufts(tips, r, 0.95, 0.72, tones, 0.06),
    { flare: 0.2 },
    { thick: 0.6, under },
    seed,
  )
}
// 葉を落とした古木。折れた枝の切り口と、わずかに残る葉を見せる。
export function bareOak(seed: number) {
  const r = dice(seed)
  const { limbs, tips } = boughs(r, {
    tall: 5.6,
    girth: 0.52,
    fork: 0.36,
    count: 6,
    reach: 3,
    rise: 0.35,
    lift: 0.5,
    twigs: 3,
    bend: 0.75,
    crook: 0.4,
  })
  for (const { p, t } of tips.slice(0, -1))
    for (let i = 0; i < (t === 1 ? 3 : 2); i++)
      limb(limbs, p, r() * TAU, r(0, 1.1), r(0.4, 0.9), 0.045, r, 0.7, 0.2, 2, 0.4)
  const few = tufts(tips, r, 0.42, 0.8, [tone.russet, tone.hay], 0.72)
  return plant(
    limbs,
    few,
    { flare: 0.3, rough: 0.16, foot: 0.8 },
    { thick: 0.16, hollow: true },
    seed,
  )
}
// 細い白い幹が数本立ち、小さな葉の房が垂れる。
export function birch(seed: number, stems: number) {
  const r = dice(seed),
    limbs: Limb[] = [],
    ends: Tuft[] = []
  for (let s = 0; s < stems; s++) {
    const aim = (s / stems) * TAU + r(0, 0.8),
      off = stems > 1 ? 0.22 : 0,
      tall = r(6.4, 7.6) * (s ? 0.82 : 1),
      girth = r(0.12, 0.15)
    const base: P = [Math.cos(aim) * off, Math.sin(aim) * off, -0.6]
    const path = limb(
      limbs,
      base,
      aim,
      1.5,
      tall + 0.6,
      girth,
      r,
      0.09,
      stems > 1 ? -0.12 : 0,
      6,
      0.22,
    )
    for (let i = 0; i < 13; i++) {
      const t = 2.1 + (i / 13) * 3.8,
        q = Math.min(5, Math.floor(t)),
        from = along(path[q]!, path[q + 1]!, t - q),
        turn = i * 2.4 + r(0, 0.7),
        long = (1.5 - 0.2 * t) * r(0.8, 1.2)
      const twig = limb(limbs, from, turn, 0.75, long, 0.035, r, 0.25, -1.3, 3, 0.5)
      const tint = r() < 0.7 ? tone.hay : tone.moss
      for (const [k, size] of [
        [2, 0.34],
        [3, 0.42],
      ] as const) {
        const p = twig[k]!
        ends.push({
          x: p[0],
          y: p[1],
          z: p[2] - 0.12,
          r: size * r(0.7, 1.1),
          h: size * r(0.9, 1.4),
          tone: tint,
        })
      }
    }
  }
  return plant(
    limbs,
    ends,
    { flare: 0.05, rough: 0.03, skin: stuff.birch, roots: 4 },
    { thick: 0.34, leaf: 'small', hollow: true },
    seed,
  )
}
// 段になって垂れる枝。段の間に暗い隙間を残し、先は1本の芯になる。
export function spruce(seed: number, tall: number, wide: number) {
  const r = dice(seed),
    limbs: Limb[] = [[[0, 0, -0.6], [r(-0.1, 0.1), r(-0.1, 0.1), tall], 0.22, 0.04]],
    ends: Tuft[] = []
  const rows = Math.round(tall * 1.12)
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1),
      z = 1.7 + (tall - 1.9) * t ** 0.94,
      reach = (wide * (1 - t) ** 0.8 + 0.2) * (i % 2 ? 0.86 : 1.06),
      count = Math.round(4 + reach * 2.6),
      first = r() * TAU
    for (let j = 0; j < count; j++) {
      // 風で片側の枝が欠ける。
      if (r() < 0.14 && t < 0.8) continue
      const turn = first + (j / count) * TAU + r(-0.25, 0.25),
        l = reach * r(0.66, 1.18)
      const from: P = [0, 0, z + 0.12],
        tip: P = [Math.cos(turn) * l, Math.sin(turn) * l, z - 0.5 * l + r(-0.1, 0.1)]
      if (l > 0.5) limbs.push([from, tip, 0.045, 0.036])
      const n = Math.max(1, Math.round(l / 0.42))
      for (let k = 1; k <= n; k++) {
        // 枝は中ほどで最も広く、先へ細くなる。
        const u = k / n,
          q = along(from, tip, u),
          s = (0.13 + 0.2 * l) * (1.12 - 0.72 * u ** 3) * r(0.85, 1.15)
        ends.push({ x: q[0], y: q[1], z: q[2], r: s, h: 0.09 + 0.05 * s, tone: tone.ivy })
      }
    }
  }
  return plant(
    limbs,
    ends,
    { flare: 0.1, rough: 0.06 },
    { thick: 0.5, leaf: 'needle', light: -0.08 },
    seed,
  )
}
// 赤みのある裸の幹の上にだけ、平たい葉の雲が載る松。
export function pine(seed: number) {
  const r = dice(seed)
  const { limbs, tips } = boughs(r, {
    tall: 8.6,
    girth: 0.3,
    fork: 0.62,
    count: 6,
    reach: 3.1,
    rise: 0.05,
    lift: 0.8,
    twigs: 2,
    lean: 0.9,
    crook: 0.2,
  })
  for (let i = 0; i < 4; i++)
    limb(limbs, [0.05, 0, 2 + i * 0.75], r() * TAU, 0.1, r(0.3, 0.8), 0.05, r, 0.2, 0, 1, 0.5)
  return plant(
    limbs,
    tufts(tips, r, 0.92, 0.42, [tone.ivy], 0.05),
    { flare: 0.12, warm: 3.2 },
    { thick: 0.5, leaf: 'needle', light: -0.05 },
    seed,
  )
}
export function barePine(seed: number) {
  const r = dice(seed),
    limbs: Limb[] = [],
    ends: Tuft[] = []
  const trunk = limb(limbs, [0, 0, -0.6], 0.6, 1.52, 7.6, 0.25, r, 0.06, 0, 5, 0.42)
  // 折れた先の裂け目
  for (let i = 0; i < 3; i++)
    limb(limbs, trunk[5]!, i * 2.1, 1.25, r(0.25, 0.6), 0.055, r, 0.1, 0, 1, 0.2)
  for (let i = 0; i < 26; i++) {
    const t = 1.3 + (i / 26) * 3.6,
      q = Math.floor(t),
      from = along(trunk[q]!, trunk[q + 1]!, t - q)
    const long = i % 4 ? r(0.25, 0.8) : r(1, 1.7) * (1.3 - t * 0.16)
    const path = limb(
      limbs,
      from,
      i * 2.4 + r(-0.4, 0.4),
      -0.12,
      long,
      0.05,
      r,
      0.2,
      -0.45,
      2,
      0.35,
    )
    if (i % 4 === 0 && r() < 0.6)
      ends.push({
        x: path[2]![0],
        y: path[2]![1],
        z: path[2]![2] - 0.14,
        r: 0.16,
        h: 0.3,
        tone: tone.moss,
      })
  }
  return plant(
    limbs,
    ends,
    { flare: 0.12, rough: 0.09 },
    { thick: 0.3, leaf: 'small', hollow: true },
    seed,
  )
}
// 傾いた太い幹と、地面近くまで垂れる枝の幕。
export function willow(seed: number) {
  const r = dice(seed)
  const { limbs, tips } = boughs(r, {
    tall: 5.4,
    girth: 0.5,
    fork: 0.56,
    count: 8,
    reach: 2.9,
    rise: 0.5,
    lift: -0.3,
    twigs: 2,
    lean: 0.8,
    crook: 0.25,
  })
  const caps = tufts(tips, r, 0.78, 0.6, [tone.moss], 0.05)
  return plant(limbs, caps, { flare: 0.3, foot: 0.8 }, { thick: 0.5 }, seed, (set, roll) => {
    for (const q of caps) {
      // 幕を張らない枝を残し、間から幹を見せる。
      if (roll() < 0.38) continue
      const drop = roll(0.7, 1.5),
        far = Math.hypot(q.x, q.y),
        out = Math.atan2(q.y, q.x),
        n = Math.round(q.r * (22 + far * 14))
      for (let i = 0; i < n; i++) {
        // 枝は塊の肩から外へ流れて垂れる。外側ほど長くし、裾は揃えない。
        const a = out + roll(-1.7, 1.7),
          e = roll(0.45, 1.05),
          u = Math.cos(a),
          v = Math.sin(a)
        const top = q.z + q.h * (1.15 - 0.8 * e * e),
          end = Math.max(
            0.25,
            top - drop * roll(0.8, 1.6) - Math.max(0, far - 0.8) * roll(0.5, 1.2),
          ),
          bright = roll(0.26, 0.62),
          sway = roll(-0.14, 0.14),
          way = bearing(u * 0.5, v * 0.5, 0.55)
        for (let z = top; z > end; z -= 0.036) {
          const t = (top - z) / (top - end),
            w = q.r * e * (1 + 0.22 * Math.sqrt(t)),
            x = q.x + u * w + sway * t * t,
            y = q.y + v * w + sway * t * 0.6,
            leaf = fractOf(z * 4.1 + bright * 9)
          const c = shade(tone.moss, bright + 0.2 * (1 - t) - (leaf < 0.35 ? 0.16 : 0))
          set(x, y, z, c, way)
          if (t < 0.92 && leaf > 0.3)
            set(x + (Math.abs(u) > 0.7 ? 0 : 0.042), y + (Math.abs(u) > 0.7 ? 0.042 : 0), z, c, way)
        }
      }
    }
  })
}
const fractOf = (v: number) => v - Math.floor(v)
// 水際に数本まとまって立つ、縦に長い木。根が土から浮く。
export function alder(seed: number) {
  const r = dice(seed),
    limbs: Limb[] = [],
    ends: Tuft[] = []
  for (let s = 0; s < 3; s++) {
    const aim = s * 2.1 + r(0, 0.5)
    const path = limb(
      limbs,
      [Math.cos(aim) * 0.2, Math.sin(aim) * 0.2, 0.2],
      aim,
      1.32,
      r(5, 6.2),
      0.16,
      r,
      0.12,
      0.2,
      5,
      0.25,
    )
    for (let i = 0; i < 3; i++) {
      const a = aim + (i - 1) * 0.9 + r(-0.2, 0.2)
      limbs.push([
        [Math.cos(aim) * 0.2, Math.sin(aim) * 0.2, 0.55],
        [Math.cos(a) * 0.95, Math.sin(a) * 0.95, -0.5],
        0.09,
        0.05,
      ])
    }
    for (let i = 0; i < 9; i++) {
      const t = 1.7 + (i / 9) * 3.3,
        q = Math.min(4, Math.floor(t)),
        from = along(path[q]!, path[q + 1]!, t - q),
        twig = limb(limbs, from, i * 2.4 + r(0, 0.6), 0.6, r(0.5, 1), 0.05, r, 0.3, 0.2, 2, 0.4),
        size = r(0.42, 0.62)
      ends.push({
        x: twig[2]![0],
        y: twig[2]![1],
        z: twig[2]![2],
        r: size,
        h: size * 0.95,
        tone: r() < 0.8 ? tone.ivy : tone.moss,
      })
    }
  }
  return plant(limbs, ends, { flare: 0, rough: 0.07 }, { thick: 0.4, light: -0.06 }, seed)
}
// ねじれた茨の木。棘のある枝が低く広がり、赤い実がまとまって付く。
export function thorn(seed: number) {
  const r = dice(seed),
    limbs: Limb[] = [],
    ends: Tuft[] = []
  const trunk = limb(limbs, [0, 0, -0.6], r() * TAU, 1.2, 3, 0.3, r, 0.9, 0, 5, 0.6)
  for (let i = 0; i < 9; i++) {
    const from = trunk[3 + (i % 3)]!,
      path = limb(limbs, from, i * 2.4, r(0, 0.6), r(1.6, 2.9), 0.13, r, 0.95, 0.1, 5, 0.2)
    for (let j = 1; j < path.length; j++) {
      const p = path[j]!
      for (let k = 0; k < 2; k++) {
        const twig = limb(limbs, p, r() * TAU, r(-0.3, 1.2), r(0.3, 0.8), 0.04, r, 0.8, 0, 2, 0.3)
        if (j > 2 && k === 0 && i % 4 === 0)
          ends.push({
            x: twig[2]![0],
            y: twig[2]![1],
            z: twig[2]![2],
            r: r(0.25, 0.42),
            h: r(0.2, 0.32),
            tone: tone.russet,
          })
      }
    }
  }
  return plant(
    limbs,
    ends,
    { flare: 0.2, rough: 0.12, roots: 4 },
    { thick: 0.3, leaf: 'small', hollow: true, light: -0.12 },
    seed,
    (set, roll) => {
      for (const [a, b, g] of limbs)
        for (let i = 0; i < 4; i++) {
          const p = along(a, b, roll()),
            q: P = [
              p[0] + roll(-1, 1) * (g + 0.16),
              p[1] + roll(-1, 1) * (g + 0.16),
              p[2] + roll(-0.4, 1) * (g + 0.12),
            ]
          stroke(set, p, q, () => shade(tone.drift, 0.5), 0)
        }
    },
  )
}
export function apple(seed: number) {
  const r = dice(seed)
  const { limbs, tips } = boughs(r, {
    tall: 3.7,
    girth: 0.24,
    fork: 0.38,
    count: 7,
    reach: 2,
    rise: 0.4,
    lift: 0.3,
    twigs: 2,
    crook: 0.18,
    lean: 0.35,
  })
  const crown = tufts(tips, r, 0.7, 0.82, [tone.moss], 0.04)
  return plant(
    limbs,
    crown,
    { flare: 0.12 },
    { thick: 0.56, under: tone.ivy },
    seed,
    (set, roll) => {
      const fruit = (x: number, y: number, z: number) => {
        for (let i = 0; i < 27; i++) {
          const a = (i % 3) - 1,
            b = (Math.floor(i / 3) % 3) - 1,
            c = Math.floor(i / 9) - 1
          if (Math.abs(a) + Math.abs(b) + Math.abs(c) > 2) continue
          set(
            x + a * 0.042,
            y + b * 0.042,
            z + c * 0.042,
            shade(tone.cloth, 0.62 + c * 0.14),
            bearing(a, b, c + 0.6),
          )
        }
      }
      for (const q of crown)
        for (let i = 0; i < 2; i++) {
          const a = roll() * TAU
          if (roll() < 0.75)
            fruit(
              q.x + Math.cos(a) * q.r * 1.12,
              q.y + Math.sin(a) * q.r * 1.12,
              q.z + roll(-0.4, 0.3) * q.h,
            )
        }
      for (let i = 0; i < 9; i++) {
        const a = roll(0, 2.4),
          e = roll(0.7, 2)
        fruit(Math.cos(a) * e, Math.sin(a) * e, 0.05)
      }
    },
  )
}
export function sapling(seed: number) {
  const r = dice(seed),
    limbs: Limb[] = [],
    ends: Tuft[] = []
  const stem = limb(limbs, [0, 0, -0.4], r() * TAU, 1.45, 2.3, 0.045, r, 0.16, 0, 4, 0.5)
  for (let i = 0; i < 8; i++) {
    const from = stem[2 + (i % 3)]!,
      twig = limb(limbs, from, i * 2.4, 0.6, r(0.3, 0.6), 0.026, r, 0.3, 0.2, 2, 0.7),
      p = twig[2]!
    ends.push({
      x: p[0],
      y: p[1],
      z: p[2],
      r: r(0.16, 0.26),
      h: r(0.14, 0.22),
      tone: r() < 0.6 ? tone.moss : tone.ivy,
    })
  }
  return plant(
    limbs,
    ends,
    { flare: 0, rough: 0.01 },
    { thick: 0.42, leaf: 'small', hollow: true },
    seed,
  )
}
