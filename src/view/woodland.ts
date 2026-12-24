import { quadStride } from './batch'
import { boulder } from './bluffs'
import { twig } from '../game/going'
import { biome, soft, type Biome } from '../world/biome'
import { steep } from '../world/relief'
import { aperture } from './pippin'
import { snag } from './snag'
import type { Pos } from '../game/model'
import { type Paint, dark, tau, tone } from './paint'
import { mat, noise } from './palette'

// 最後の面を草のシートの指定枠へ移す。影も本体と同じ切り抜きになる。
function frame(p: Paint, id: number, columns: number) {
  const u = (id % columns) / columns,
    v = Math.floor(id / columns) / columns
  const a = p.data,
    first = (p.count - 1) * 28
  a[first + 5] = a[first + 19] = u
  a[first + 12] = a[first + 26] = u + 1 / columns
  a[first + 6] = a[first + 13] = v
  a[first + 20] = a[first + 27] = v + 1 / columns
}

// 32角の枠は4〜6が樅の枝、7が梢、8〜10が広葉、11が柳の糸、12が落葉。
function spray(
  p: Paint,
  gap: ReturnType<typeof aperture> | undefined,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: number,
  id: number,
) {
  if (gap?.before(x, y) && gap.blocks(x, y, z + h / 2, Math.abs(w) * 0.45, h * 0.39)) return
  p.sprite(x, y, z, w, h, c, mat.grass, 0.25)
  frame(p, id, 4)
}

// 各段の枝の向きをまとめておき、樅ごとのねじれだけを根元で加える。
const rays = Array.from({ length: 25 }, (_, i) => {
  const a = ((i % 5) * tau) / 5 + Math.floor(i / 5) * 1.25
  return { cos: Math.cos(a), sin: Math.sin(a) }
})

// 枝の頂点や根は伐採判定のある幹を基準にし、遮蔽時も幹の位置を残す。
export function waysideTree(
  p: Paint,
  x: number,
  y: number,
  name: string,
  cut: boolean,
  focus?: Pos,
  threats?: readonly Pos[],
) {
  // 枯死林と伐採跡では、樅もすべて葉を落として立ち枯れている。
  const ground = name === '樅' ? biome(x, y) : undefined
  const dead =
    ground === 'deadwood' ||
    ground === 'stumps' ||
    (ground !== 'crag' && noise(x * 7, y * 5) < 0.45)
  if (name !== '樅' || dead) {
    snag(
      p,
      x,
      y,
      name === '柳' ? 0.92 : 1,
      cut,
      focus ?? { x, y, floor: 0 },
      threats,
      name === '柳',
    )
    return
  }
  const gap = cut ? aperture(p, focus ?? { x, y, floor: 0 }, threats ?? []) : undefined
  const seed = Math.round(x * 16 + y * 37),
    r = noise(seed, 39),
    h = 4.45 + r * 1.55,
    bark = 0x37302a,
    far = !cut && p.simple && p.k <= 20,
    width = 0.27 + r * 0.17
  const trunk = h * 0.68
  const obstruction = gap?.before(x, y) ? gap : undefined
  const lowered = obstruction?.blocks(x, y, trunk * 0.5, width * 0.75, trunk * 0.42)
  p.rod(x, y, -0.07, 0, 0, lowered ? 0.63 : trunk, width, bark)
  const radius = 1.06 + noise(seed, 344) * 0.92
  p.quad(
    x - radius,
    y - radius,
    -0.066,
    radius * 2,
    0,
    0,
    0,
    radius * 2,
    0,
    0x4a4234,
    mat.grass,
    0.25,
    0.25,
  )
  frame(p, 12, 4)
  for (let i = 0; i < 5; i++) {
    if (far && i % 2) continue
    const a = (i * tau) / 5 + r,
      u = Math.cos(a),
      v = Math.sin(a)
    p.rod(x, y, 0.34, 0.55 * u, 0.55 * v, -0.36, 0.14, bark)
    if (lowered) {
      p.rod(x, y, 0.47, 0.26 * u, 0.26 * v, 0.18, 0.08, bark)
      continue
    }
    if (obstruction) continue
    p.rod(x, y, h * 0.37, 0.76 * u, 0.76 * v, -0.23, 0.09, dark)
  }
  // 葉の群れに水平断面を通し、太陽の側から見ても枝葉の厚みを保つ。
  const shape = noise(seed, 23)
  for (let i = 0; i < 3; i++) {
    const span = (1.45 - i * 0.43) * (0.7 + shape * 0.38),
      z = h * (0.38 + 0.22 * i)
    if (gap?.blocks(x, y, z, span, span * 0.58)) continue
    p.quad(x - span, y - span, z, span * 2, 0, 0, 0, span * 2, 0, 0x20241f, mat.leaf)
  }
  const height = 0.86 + 0.29 * noise(seed, 24)
  // 幹の太い所が足元より下でも、先細りの部分だけ胸に重なる距離がある。
  if (!lowered && !obstruction?.blocks(x, y, h * 0.755, 0.1, h * 0.12))
    p.rod(x, y, h * 0.62, 0, 0, h * 0.27, 0.123, bark)
  const bare = noise(seed, 81),
    cs = Math.cos(r),
    sn = Math.sin(r)
  const leaf = r < 0.34 ? 0x363a2f : r < 0.73 ? 0x40382a : 0x2c322d
  // 枝元を各段の幹へ、枝先を光の入る外へ向ける。
  for (let level = 0; level < 5; level++) {
    const span = (2.14 - level * 0.36) * (0.67 + shape * 0.46),
      z = h * (0.41 + level * 0.123 + bare * (4 - level) * 0.033)
    for (let i = 0; i < 5; i += far ? 2 : 1) {
      const ray = rays[level * 5 + i]!,
        u = ray.cos * cs - ray.sin * sn,
        v = ray.sin * cs + ray.cos * sn,
        spread = noise(seed + level, i),
        length = Math.min(2.21, span * (0.84 + spread * 0.33)),
        extent = u * p.cos - v * p.sin,
        w = (0.9 + 0.39 * Math.abs(extent)) * length * (far ? 1.11 : 1),
        depth = Math.min(z, (1.88 - 0.146 * level) * height),
        color = tone(leaf, 0.74 + level * 0.123 - u * 0.235 + v * 0.11 + spread * 0.12)
      spray(
        p,
        gap,
        x + u * length * 0.46,
        y + v * length * 0.46,
        z - depth + noise(seed + i, level) * 0.27,
        extent > 0 ? w : -w,
        depth,
        color,
        4 + ((level + i) % 3),
      )
    }
  }
  spray(
    p,
    gap,
    x,
    y,
    h * 0.766,
    0.94 + shape * 0.53,
    h * (0.355 + bare * 0.076),
    tone(leaf, 1.23),
    7,
  )
}

// 地形ごとの地面の素材と色。明るさは空と灯りに任せ、彩度だけを抑える。
const soils: Record<Biome, readonly [number, number]> = {
  heath: [mat.meadow, 0xb8b0a0],
  wheat: [mat.mud, 0xa79c92],
  deadwood: [mat.meadow, 0x8f8a80],
  stumps: [mat.ash, 0xb8aca0],
  candles: [mat.ash, 0xd6cdbd],
  battle: [mat.mud, 0xc0b0a0],
  bog: [mat.mud, 0x7f8478],
  crag: [mat.scree, 0x5c5751],
  slag: [mat.scree, 0x453832],
  street: [mat.mud, 0xb8b0a6],
  yard: [mat.mud, 0xc4b4a0],
}
// 境に散らす染みの色。素材を通した後の土の色に合わせる。
const stains: Record<Biome, number> = {
  heath: 0x3f3b2a,
  wheat: 0x332920,
  deadwood: 0x322d23,
  stumps: 0x383029,
  candles: 0x4b443b,
  battle: 0x3e2f22,
  bog: 0x252720,
  crag: 0x3a3631,
  slag: 0x2b221f,
  street: 0x393027,
  yard: 0x3e3222,
}
const lap = 0.1
export function meadow(p: Paint, x0: number, y0: number, radius: number) {
  const lay = (x: number, y: number, s: number, w = s, h = s) => {
    // 境では1 mごとに隣の土を拾い、混じり合った縁にする。
    const mixed = s < 4 ? 1.6 : 0
    const kind = biome(
      x + s / 2 + (noise(x, y) - 0.5) * mixed,
      y + s / 2 + (noise(y, x) - 0.5) * mixed,
    )
    const [m, color] = soils[kind]
    const tint = 0.93 + noise(x >> 3, y >> 3) * 0.14
    // 升目の大きさが違う所では辺の高さがわずかにずれる。重ねて、間から背景が覗かないようにする。
    p.ground(x + w / 2, y + h / 2, -0.08, w + lap, h + lap, tone(color, tint), m)
    // 境の升目が見えないよう、隣の土を不揃いな染みで食い込ませる。
    if (s < 4)
      for (const [u, v] of [
        [1.1, 0],
        [0, 1.1],
        [-1.1, 0],
        [0, -1.1],
      ] as const) {
        const next = biome(x + s / 2 + u, y + s / 2 + v)
        if (next === kind || noise(x + u, y - v) < 0.35) continue
        const r = noise(x * 3 + u, y * 5 + v)
        p.ground(
          x + s / 2 + u * 0.4,
          y + s / 2 + v * 0.4,
          -0.076 + r * 0.004,
          1.1 + r * 0.9,
          0.8 + r * 0.6,
          stains[next],
          mat.leaf,
          r * tau,
        )
      }
  }
  for (let x = (x0 - radius) & ~15; x <= x0 + radius; x += 16)
    for (let y = (y0 - radius) & ~15; y <= y0 + radius; y += 16) {
      // 土の色分けは世界座標だけで決まる。歩いて戻る間は、描いた区画をそのまま写す。
      const key = (x + 1024) * 32768 + (y + 1024) * 2 + Number(p.hills)
      const old = patches.get(key)
      if (old) {
        p.append(old)
        continue
      }
      const from = p.count
      sow(p, x, y, lay)
      if (patches.size >= 96) patches.delete(patches.keys().next().value!)
      patches.set(key, {
        data: p.data.slice(from * quadStride, p.count * quadStride),
        count: p.count - from,
      })
    }
}
const patches = new Map<number, Pick<Paint, 'data' | 'count'>>()
function sow(
  p: Paint,
  x: number,
  y: number,
  lay: (x: number, y: number, s: number, w?: number, h?: number) => void,
) {
  const here = biome(x + 8, y + 8)
  // 四隅と辺が同じ地形なら一枚で済ませる。
  let even = !(p.hills && steep(x, y))
  for (let i = 0; even && i <= 4; i++)
    for (let j = 0; even && j <= 4; j++) even = biome(x + i * 4, y + j * 4) === here
  if (even) {
    lay(x, y, 16)
    return
  }
  for (let u = x; u < x + 16; u += 4)
    for (let v = y; v < y + 16; v += 4) {
      const local = biome(u + 2, v + 2)
      const whole =
        biome(u, v) === local &&
        biome(u + 4, v) === local &&
        biome(u, v + 4) === local &&
        biome(u + 4, v + 4) === local
      if (whole && !(p.hills && steep(u, v, 4))) lay(u, v, 4)
      else for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) lay(u + a, v + b, 1)
    }
}

// 下草の枠。1〜3は細葉、4と5はシダ、6と7は葦、8〜10は枯れた実、11〜15は枯れ穂。
type Tuft = readonly [frames: readonly number[], color: number, height: number, chance: number]
const growth: Partial<Record<Biome, readonly Tuft[]>> = {
  heath: [
    [[1, 2, 3], 0x6f6a55, 0.32, 0.6],
    [[11, 12, 13], 0x7d745c, 0.5, 0.28],
    [[8, 9, 10], 0x5f5648, 0.6, 0.12],
  ],
  wheat: [[[1, 2, 3], 0x4c463b, 0.34, 1]],
  deadwood: [
    [[4, 5], 0x5b4d3a, 0.4, 0.45],
    [[1, 2, 3], 0x565242, 0.3, 0.55],
  ],
  stumps: [
    [[1, 2], 0x5d5446, 0.24, 0.7],
    [[8, 10], 0x4b4038, 0.5, 0.3],
  ],
  candles: [[[1, 2], 0x7a7362, 0.22, 1]],
  battle: [
    [[1, 2, 3], 0x5f5643, 0.28, 0.75],
    [[8, 9], 0x55493b, 0.55, 0.25],
  ],
  bog: [
    [[6, 7], 0x6a6850, 1.05, 0.4],
    [[1, 2, 3], 0x545a45, 0.42, 0.6],
  ],
  crag: [
    [[11, 14], 0x77705f, 0.4, 0.6],
    [[1, 2], 0x68665a, 0.26, 0.4],
  ],
  slag: [[[8, 12], 0x5c4a3e, 0.38, 1]],
  street: [[[1, 2], 0x5a5546, 0.2, 1]],
  yard: [
    [[1, 2, 3], 0x625b48, 0.26, 0.8],
    [[8, 9], 0x564b3d, 0.5, 0.2],
  ],
}
const density: Record<Biome, number> = {
  heath: 0.6,
  wheat: 0.3,
  deadwood: 0.42,
  stumps: 0.3,
  candles: 0.16,
  battle: 0.34,
  bog: 0.62,
  crag: 0.24,
  slag: 0.13,
  street: 0.05,
  yard: 0.22,
}
// 燭の丘の小さな蝋燭の塊。灯の位置と揃うよう、本数と高さを一か所で決める。
export function cluster(x: number, y: number, r: number, s: number, low: boolean) {
  const n = low ? 2 : 2 + Math.floor(s * 5)
  const at = (i: number) =>
    [
      x + (noise(i, x * 8) - 0.5) * 0.6,
      y + (noise(y * 8, i) - 0.5) * 0.5,
      0.1 + noise(i, y * 4) * (r < 0.1 ? 0.55 : 0.28),
    ] as const
  return [at, n] as const
}
// 地面に落ちている物。歩く邪魔にならず、その土地で何があったかを見せる。
function litter(p: Paint, kind: Biome, x: number, y: number, r: number, s: number, low: boolean) {
  const turn = s * tau
  if (kind === 'heath') {
    moor(p, x, y, r, s, turn, low)
  } else if (kind === 'street' || kind === 'yard') {
    if (r < 0.03) {
      // 轍に溜まった水。
      p.ground(x, y, -0.062, 0.9 + s * 1.7, 0.5 + s * 0.9, 0x1d1d1a, mat.leaf, turn)
      p.ground(x, y, -0.058, 0.6 + s * 1.3, 0.32 + s * 0.62, 0x3a3f3e, mat.leaf, turn)
    } else if (r < 0.075) {
      for (let i = 0; i < (low ? 2 : 5); i++)
        p.rod(
          x + noise(i, x) * 0.7,
          y + noise(y, i) * 0.7,
          -0.05,
          Math.cos(i * 1.7 + turn) * 0.34,
          Math.sin(i * 1.7 + turn) * 0.34,
          0.02,
          0.035,
          0x6d6148,
        )
    } else if (r < 0.1)
      p.box(x, y, -0.07, 0.16 + s * 0.24, 0.13 + s * 0.12, 0.09, 0x6b655a, mat.plaster, turn)
    else if (r < 0.108) bones(p, x, y, turn)
    else if (r < 0.116) p.box(x, y, -0.06, 0.62, 0.1, 0.05, 0x3f3227, mat.wood, turn)
  } else if (kind === 'battle') {
    if (r > 0.94) {
      // 掘り返された泥と、水の溜まった穴。
      p.ground(x, y, -0.06, 1.4 + s * 1.8, 0.9 + s * 1.2, 0x241b16, mat.leaf, turn)
      if (r > 0.98) p.ground(x, y, -0.056, 0.9 + s, 0.5 + s * 0.7, 0x2f2a26, mat.leaf, turn)
    } else if (r < 0.02) {
      // 斜めに刺さった矢。
      const u = Math.cos(turn) * 0.3,
        v = Math.sin(turn) * 0.3
      p.rod(x, y, -0.06, u, v, 0.62, 0.035, 0x5c4a36)
      p.rod(x + u * 0.82, y + v * 0.82, 0.45, u * 0.2, v * 0.2, 0.12, 0.09, 0x7c7566)
    } else if (r < 0.034) bones(p, x, y, turn)
    else if (r < 0.044) {
      p.ground(x, y, -0.03, 0.78, 0.7, 0x3b2f28, mat.leaf, turn)
      p.ground(x, y, -0.02, 0.52, 0.48, s > 0.5 ? 0x4d2a26 : 0x39404a, mat.boards, turn)
      p.box(x, y, -0.02, 0.15, 0.15, 0.07, 0x4b4a4c, 0, turn)
    } else if (r < 0.056)
      p.rod(x, y, -0.03, Math.cos(turn) * 1.3, Math.sin(turn) * 1.3, 0.05, 0.05, 0x4b3b2c)
    else if (r < 0.07) p.ground(x, y, -0.05, 1.3, 0.8, 0x2e2622, mat.leaf, turn)
  } else if (kind === 'stumps' || kind === 'deadwood') {
    if (twig(x, y)) {
      // 踏むと折れる枝。灰色に乾き、ほかの落ち枝より明るい。
      const c = tone(0x6f6555, 0.75 + s * 0.35),
        l = 0.75 + noise(y, x * 3) * 0.7,
        u = Math.cos(turn),
        v = Math.sin(turn)
      p.rod(x - u * l * 0.5, y - v * l * 0.5, -0.04, u * l * 0.55, v * l * 0.55, 0.09, 0.06, c)
      p.rod(x, y, 0.05, u * l * 0.42 - v * 0.12, v * l * 0.42 + u * 0.12, -0.07, 0.045, c)
      for (let i = 0; i < 4; i++) {
        const t = -0.3 + i * 0.22,
          side = i % 2 ? 1 : -1,
          b = turn + side * (0.55 + noise(i, x) * 0.6),
          n = 0.2 + noise(y, i) * 0.3
        p.rod(x + u * l * t, y + v * l * t, 0.02, Math.cos(b) * n, Math.sin(b) * n, 0.05, 0.03, c)
      }
    } else if (r < 0.035)
      p.rod(
        x,
        y,
        -0.04,
        Math.cos(turn) * (0.4 + s),
        Math.sin(turn) * (0.4 + s),
        0.08,
        0.05 + s * 0.04,
        0x40342a,
      )
    else if (r < 0.06) p.ground(x, y, -0.05, 0.8 + s, 0.6 + s * 0.4, 0x3d3329, mat.leaf, turn)
  } else if (kind === 'candles') {
    if (r < 0.34) {
      // 供えては溶け、その上にまた供えられた蝋燭。背の高い物も、もう芯しか残らない物もある。
      const [near, n] = cluster(x, y, r, s, low)
      p.ground(x, y, -0.05, 0.42 + s * 0.6, 0.36 + s * 0.44, 0x9c8e73, mat.leaf, turn)
      for (let i = 0; i < n; i++) {
        const [u, v, h] = near(i)
        const w = 0.06 + noise(i, y * 3) * 0.06
        p.box(u, v, -0.05, w, w, h, tone(0xc4b48f, 0.75 + noise(x, i) * 0.35), mat.plaster, i)
        if (noise(y * 3, x + i) < 0.42) p.wicks.push(u, v, h - 0.02)
      }
    } else if (r < 0.375) {
      // 名のない小さな墓標。
      const h = 0.34 + s * 0.4
      p.box(x, y, -0.06, 0.44, 0.13, h, tone(0x958a78, 0.75 + s * 0.4), mat.plaster, turn * 0.06)
      p.ground(x, y + 0.5, -0.05, 0.6, 1.1, 0x4a4138, mat.leaf, turn * 0.06)
    }
  } else if (kind === 'bog') {
    if (r < 0.07) {
      p.ground(x, y, -0.064, 1.2 + s * 2.2, 0.8 + s * 1.3, 0x11140f, mat.leaf, turn)
      p.ground(x, y, -0.06, 0.8 + s * 1.6, 0.5 + s * 0.9, 0x232a26, mat.leaf, turn)
    }
  } else if (kind === 'crag' || kind === 'slag') {
    if (r < 0.06)
      boulder(
        p,
        x,
        y,
        -0.09,
        0.12 + s * 0.24,
        0.16 + s * 0.24,
        1,
        0.8,
        kind === 'slag' ? (s < 0.4 ? 0x5a3328 : 0x3d3632) : 0x5e594f,
      )
  }
}
// 荒れ地の起伏。剥げた泥炭と、枯れたヒースの群れが、十数mごとに入れ替わる。
const lie = (x: number, y: number) => soft(x / 11 + 40, y / 11) * 0.7 + soft(x / 4, y / 4 + 9) * 0.3
function moor(p: Paint, x: number, y: number, r: number, s: number, turn: number, low: boolean) {
  const rise = lie(x, y)
  if (rise < 0.4 && r > 0.8) {
    // 雨に削られて出た黒い泥炭。底には水が残る。
    p.ground(x, y, -0.066, 2.2 + s * 3, 1.3 + s * 1.9, 0x3d3328, mat.leaf, turn)
    p.ground(x, y, -0.064, 1.2 + s * 1.9, 0.6 + s * 1.1, 0x2f271f, mat.leaf, turn + 0.4)
    if (rise < 0.33 && r > 0.93)
      p.ground(x, y, -0.06, 0.9 + s * 1.4, 0.5 + s * 0.8, 0x262a29, mat.leaf, turn)
  }
  if (r < 0.016) boulder(p, x, y, -0.12, 0.16 + s * 0.4, 0.2 + s * 0.34, 1, 0.75, 0x57524a)
  else if (r < 0.03) {
    // 風下へ倒れたまま枯れた茨。
    const n = low ? 5 : 9
    for (let i = 0; i < n; i++) {
      const a = turn + (i * tau) / n + noise(i, x),
        l = 0.3 + noise(y, i) * 0.5
      p.rod(
        x,
        y,
        -0.06,
        Math.cos(a) * l + 0.22,
        Math.sin(a) * l * 0.7,
        0.32 + noise(i, y) * 0.5,
        0.035,
        i % 3 ? 0x32291f : 0x4a3d2f,
      )
    }
  } else if (r < 0.0307) {
    // 誰かを埋めた盛り土。枝を縛った印だけが立っている。
    p.ground(x, y, -0.05, 2.2, 1, 0x2a211a, mat.leaf, 0.3)
    p.box(x, y, -0.07, 1.5, 0.52, 0.12, 0x3a2f25, mat.mud, 0.3)
    p.rod(x - 0.85, y - 0.26, -0.06, 0.06, 0.03, 0.85, 0.055, 0x4b3d2e)
    p.rod(x - 1.02, y - 0.3, 0.5, 0.42, 0.12, 0.05, 0.045, 0x4b3d2e)
  } else if (r < 0.034) bones(p, x, y, turn)
}
function bones(p: Paint, x: number, y: number, turn: number) {
  for (let i = 0; i < 4; i++) {
    const a = turn + (i - 1.5) * 0.32
    p.rod(
      x + (i - 1.5) * 0.13,
      y,
      -0.04,
      Math.cos(a + 1.3) * 0.34,
      Math.sin(a + 1.3) * 0.34,
      0.06,
      0.045,
      0x8d8570,
    )
  }
}

export function undergrowth(
  p: Paint,
  x: number,
  y: number,
  s: number,
  r: number,
  patch: number,
  low: boolean,
) {
  const kind = biome(x, y)
  litter(p, kind, x, y, r, s, low)
  if (kind === 'wheat' && patch > 0.12) {
    // 刈る人のいない麦。病んだまま人の背丈まで伸び、煤けて黒く枯れて先を隠す。
    const n = low ? 1 : 2
    for (let i = 0; i < n; i++) {
      const q = noise(x * 5 + i * 3, y * 3 - i),
        u = x + (i ? 0.5 - s * 0.3 : 0),
        v = y + (i ? 0.46 - r * 0.3 : 0)
      p.sprite(
        u,
        v,
        -0.064,
        (1.15 + q * 0.5) * (q > 0.5 ? -1 : 1),
        1.55 + q * 0.6,
        // 黒い穂の間に、灰色の穂だけがまばらに残る。
        q > 0.9 ? 0x5b5346 : tone(0x2d2722, 0.75 + q * 0.7),
        mat.grass,
        0.125,
      )
      frame(p, 11 + Math.floor(q * 3), 8)
    }
    return
  }
  const fresh = noise(x * 5, y * 3)
  if (kind === 'heath' && lie(x, y) > 0.55 && fresh < (low ? 0.6 : 0.95)) {
    // 腰まである枯れたヒースの群れ。煤で黒ずみ、先だけに色が残る。
    const n = low ? 1 : 3
    for (let i = 0; i < n; i++) {
      const q = noise(x * 7 + i, y * 5 - i)
      p.sprite(
        x + (i ? q - 0.5 : 0),
        y + (i ? noise(y + i, x) - 0.5 : 0),
        -0.064,
        (0.8 + q * 0.6) * (q > 0.5 ? -1 : 1),
        0.34 + s * 0.3 + q * 0.16,
        tone(q > 0.8 ? 0x6a5450 : i % 2 ? 0x4e4439 : 0x3d352d, 0.8 + fresh * 0.4),
        mat.grass,
        0.125,
      )
      frame(p, i === 1 ? 1 + Math.floor(q * 3) : 8 + Math.floor(q * 3), 8)
    }
    return
  }
  if (fresh > density[kind] * (0.35 + patch * 0.95) * (low ? 0.6 : 1)) return
  let pick = noise(y * 7, x * 5),
    index = 0
  const kinds = growth[kind]!
  while (index < kinds.length - 1 && pick > kinds[index]![3]) pick -= kinds[index++]![3]
  const [frames, color, height] = kinds[index]!
  const size = height * (0.75 + s * 0.7)
  p.sprite(
    x,
    y,
    -0.064,
    (0.44 + s * 0.4) * (r > 0.4 ? -1 : 1) * (height > 0.9 ? 1.2 : 1),
    size,
    tone(color, 0.82 + noise(x, y) * 0.36),
    mat.grass,
    0.125,
  )
  frame(p, frames[Math.floor(s * frames.length)] ?? frames[0]!, 8)
}
