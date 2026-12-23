import { biome, type Biome } from '../world/biome'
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
  if (name !== '樅') {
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
  p.box(x, y, -0.07, width, width, lowered ? 0.63 : trunk, bark, mat.shake)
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
    p.ground(x + w / 2, y + h / 2, -0.08, w, h, tone(color, tint), m)
  }
  for (let x = (x0 - radius) & ~15; x <= x0 + radius; x += 16)
    for (let y = (y0 - radius) & ~15; y <= y0 + radius; y += 16) {
      const here = biome(x + 8, y + 8)
      // 四隅と辺が同じ地形なら一枚で済ませる。
      let even = !(p.hills && steep(x, y))
      for (let i = 0; even && i <= 4; i++)
        for (let j = 0; even && j <= 4; j++) even = biome(x + i * 4, y + j * 4) === here
      if (even) {
        lay(x, y, 16)
        continue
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
// 地面に落ちている物。歩く邪魔にならず、その土地で何があったかを見せる。
function litter(p: Paint, kind: Biome, x: number, y: number, r: number, s: number, low: boolean) {
  const turn = s * tau
  if (kind === 'street' || kind === 'yard') {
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
      p.box(x, y, -0.07, 0.16 + s * 0.24, 0.13 + s * 0.12, 0.09, 0x57534a, mat.stone, turn)
    else if (r < 0.108) bones(p, x, y, turn)
    else if (r < 0.116) p.box(x, y, -0.06, 0.62, 0.1, 0.05, 0x3f3227, mat.wood, turn)
  } else if (kind === 'battle') {
    if (r < 0.02) {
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
    if (r < 0.035)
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
    if (r < 0.075) {
      // 溶けて固まった蝋と、燃え残りの芯。
      p.ground(x, y, -0.05, 0.3 + s * 0.4, 0.26 + s * 0.3, 0x8d8068, mat.leaf, turn)
      const n = low ? 1 : 1 + Math.floor(s * 4)
      for (let i = 0; i < n; i++)
        p.box(
          x + (noise(i, x * 8) - 0.5) * 0.4,
          y + (noise(y * 8, i) - 0.5) * 0.34,
          -0.05,
          0.07,
          0.07,
          0.06 + noise(i, y * 4) * 0.2,
          0xb0a180,
          mat.plaster,
        )
    }
  } else if (kind === 'bog') {
    if (r < 0.07) {
      p.ground(x, y, -0.064, 1.2 + s * 2.2, 0.8 + s * 1.3, 0x11140f, mat.leaf, turn)
      p.ground(x, y, -0.06, 0.8 + s * 1.6, 0.5 + s * 0.9, 0x232a26, mat.leaf, turn)
    }
  } else if (kind === 'crag' || kind === 'slag') {
    if (r < 0.06)
      p.box(
        x,
        y,
        -0.09,
        0.18 + s * 0.5,
        0.14 + s * 0.3,
        0.1 + s * 0.24,
        kind === 'slag' ? (s < 0.4 ? 0x54362a : 0x37302d) : 0x6f6c65,
        mat.stone,
        turn,
      )
  }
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
  const fresh = noise(x * 5, y * 3)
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
