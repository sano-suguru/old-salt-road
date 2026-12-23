import { aperture } from './pippin'
import type { Pos } from '../game/model'
import { type Paint, beam, dark, tau, tone } from './paint'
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
  const gap = cut ? aperture(p, focus ?? { x, y, floor: 0 }, threats ?? []) : undefined
  const seed = Math.round(x * 16 + y * 37),
    r = noise(seed, 39),
    fir = name === '樅',
    willow = name === '柳',
    h = fir ? 4.45 + r * 1.55 : 3.35 + r * 1.09,
    bark = willow ? 0x685345 : beam,
    far = !cut && p.simple && p.k <= 20,
    width = 0.27 + r * 0.17
  const trunk = h * (fir ? 0.68 : 0.65)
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
    willow ? 0x6a7e57 : fir ? 0x665f42 : 0x92704a,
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
    if (fir) {
      p.rod(x, y, h * 0.37, 0.76 * u, 0.76 * v, -0.23, 0.09, dark)
    } else {
      p.rod(x, y, h * 0.38, 0.72 * u, 0.72 * v, h * 0.33, 0.19, dark)
      p.rod(x + u * 0.72, y + v * 0.72, h * 0.71, u * 0.67, v * 0.67, h * 0.09, 0.13, bark)
    }
  }
  // 葉の群れに水平断面を通し、太陽の側から見ても枝葉の厚みを保つ。
  const shape = noise(seed, 23)
  for (let i = 0; i < 3; i++) {
    const span = fir ? (1.45 - i * 0.43) * (0.7 + shape * 0.38) : 2.27 - i * 0.28,
      z = h * (fir ? 0.38 + 0.22 * i : 0.64 + 0.136 * i)
    if (gap?.blocks(x, y, z, span, span * 0.58)) continue
    p.quad(
      x - span,
      y - span,
      z,
      span * 2,
      0,
      0,
      0,
      span * 2,
      0,
      fir ? 0x283e36 : willow ? 0x728346 : 0x587334,
      mat.leaf,
    )
  }
  const height = 0.86 + 0.29 * noise(seed, 24)
  if (fir) {
    // 幹の太い所が足元より下でも、先細りの部分だけ胸に重なる距離がある。
    if (!lowered && !obstruction?.blocks(x, y, h * 0.755, 0.1, h * 0.12))
      p.rod(x, y, h * 0.62, 0, 0, h * 0.27, 0.123, bark)
    const bare = noise(seed, 81),
      cs = Math.cos(r),
      sn = Math.sin(r)
    const leaf = r < 0.34 ? 0x46503f : r < 0.73 ? 0x4b5238 : 0x3c4840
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
    return
  }
  const leaf = willow ? 0x70704a : r < 0.5 ? 0x66643a : 0x74683c
  for (let i = 0; i < 18; i++) {
    // 外周の葉と柳の垂れ枝を残し、重なりの多い中心から間引く。
    if (far && (i < 7 ? i % 2 : i % 3 === 1)) continue
    const a = i * 2.4 + r,
      span = Math.sqrt(i / 18) * 1.58,
      u = Math.cos(a) * span,
      v = Math.sin(a) * span,
      z = h - span * (0.45 + 0.24 * shape) + noise(seed, i) * 0.93,
      c = tone(leaf, 1.17 - u * 0.14 + v * 0.08 - span * 0.16)
    spray(
      p,
      gap,
      x + u,
      y + v,
      z - 1.04,
      1.43 + noise(seed, 23 + i) * 1.18,
      2.08 * height,
      c,
      8 + (i % 3),
    )
    if (willow && i >= 7) {
      const length = Math.min(z, 1.9 + noise(seed, i + 52) * 1.35)
      spray(p, gap, x + u * 1.28, y + v * 1.28, z - length + 0.23, 1.12, length, tone(c, 1.12), 11)
    }
  }
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))

// 石灰の尾根、黄土の鉱山、針葉樹林、川下の湿地が道の途中で移り変わる。
// 視点を跨いでも色が跳ねないよう、緩い色の差は世界座標の小区画ごとにつける。
export function meadow(p: Paint, x0: number, y0: number, radius: number) {
  for (let x = (x0 - radius) & ~15; x <= x0 + radius; x += 16) {
    for (let y = (y0 - radius) & ~15; y <= y0 + radius; y += 16) {
      const north = clamp((1330 - y) / 665),
        east = clamp((x - 1700) / 560),
        mine = east * clamp((1230 - y) / 480),
        marsh = east * clamp((y - 1280) / 310),
        forest = clamp((1030 - x) / 430) * north,
        ridge = north * (1 - east) * (1 - forest)
      const red = 255 - forest * 108 - ridge * 54 - mine * 18 - marsh * 74,
        green = 255 - forest * 58 - ridge * 52 - mine * 66 - marsh * 41,
        blue = 255 - forest * 53 - ridge * 7 - mine * 38 - marsh * 48
      const color = (red << 16) | (green << 8) | Math.floor(blue)
      // 教会の段丘の登りだけは短い。折れ目に頂点を置く。
      if (p.hills && x >= 576 && x < 640 && y >= 1456 && y < 1520) {
        const w = x === 576 ? 2 : x >= 608 ? 8 : 16
        const h = y === 1504 ? 2 : 16
        for (let u = 0; u < 16; u += w)
          for (let v = 0; v < 16; v += h) {
            const ramp = x + u === 580 && y + v < 1516
            p.ground(
              x + u + w / 2,
              y + v + h / 2,
              -0.08,
              w,
              h,
              ramp ? tone(color, 0.77) : color,
              mat.meadow,
            )
          }
      } else p.ground(x + 8, y + 8, -0.08, 16, 16, color, mat.meadow)
    }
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
  const mine = x > 1800 && y < 1240,
    ridge = x > 970 && x < 1800 && y < 940,
    pine = x <= 970 && y < 1300,
    wet = x > 1750 && y > 1350
  const grass = mine
    ? 0xc8a66a
    : ridge
      ? 0xadb474
      : pine
        ? 0x698349
        : wet
          ? 0x749153
          : s > 0.8
            ? 0xc3a360
            : s > 0.54
              ? 0xb6aa62
              : 0x657238
  const bloom = r < 0.17 && s > 0.52 && (patch > 0.63 || patch < 0.21)
  const stand = patch > 0.77 && r < 0.29
  // 左上を岸用に残し、細葉、シダ、葦、花、枯れ穂の順に16角の枠を並べた。
  const tuft =
    wet && stand
      ? 6 + Number(s > 0.5)
      : bloom
        ? 8 + (Math.floor(s * 25) % 3)
        : pine && (stand || patch < 0.39)
          ? 4 + Number(s > 0.5)
          : mine || ridge || (!wet && !pine && patch > 0.68)
            ? 11 + Math.floor(s * 5)
            : 1 + Math.floor(s * 3)
  const flower = wet
    ? 0xc4acd9
    : pine
      ? 0xa0b7d4
      : mine
        ? 0xffae55
        : patch > 0.73
          ? 0xe7de97
          : patch < 0.51
            ? 0xc86631
            : 0xc7b3d5
  const h = wet ? (stand ? 1.08 : 0.56) : stand ? 0.7 : bloom ? 0.68 : 0.34
  p.sprite(
    x,
    y,
    -0.064,
    (0.5 + s * 0.56) * (r > 0.18 ? -1 : 1),
    h + s * 0.38,
    tuft === 6 || tuft === 7 ? 0xb0ac67 : bloom ? flower : tone(grass, 1.07),
    mat.grass,
    0.125,
  )
  frame(p, tuft, 8)
  if ((mine || ridge) && patch > 0.68 && r < 0.14) {
    // 地中に埋まった露頭。通行を塞ぐ大石は地物側で描く。
    const c = mine ? (s < 0.51 ? 0x89573f : 0xba825a) : 0x8f9083
    const offset = noise(y, x)
    p.box(
      x,
      y,
      -0.09,
      0.16 + s * offset * 1.12,
      0.12 + s * 0.4,
      0.13 + r * 0.41,
      c,
      mat.plaster,
      offset * 1.7,
    )
    if (!low && s > 0.55) {
      p.box(x + offset - 0.3, y + 0.39, -0.07, 0.15 + s * 0.22, 0.22, 0.11, tone(c, 0.81), 0, s)
      if (r < 0.09) p.box(x + 0.25, y - 0.24, -0.05, 0.18, 0.19, 0.09, tone(c, 1.14), 0, s)
    }
  }
  if (stand && r > 0.1 && !mine && !wet) {
    // 林床の低木は最大0.67 m。足に重なる部分を抑える。
    p.sprite(
      x,
      y,
      -0.117,
      0.84 + s * 0.7,
      0.62 + r * 0.56,
      pine ? 0x4d6648 : 0x6e7f3a,
      mat.grass,
      0.25,
    )
    frame(p, 8 + Math.floor(s * 3), 4)
  }
}
