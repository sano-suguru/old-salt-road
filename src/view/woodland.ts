import { type Paint, beam, dark, tau, tone } from './paint'
import { mat, noise } from './palette'

// 枝の頂点や根は伐採判定のある幹を基準にし、遮蔽時も幹の位置を残す。
export function waysideTree(p: Paint, x: number, y: number, name: string, cut: boolean) {
  const seed = Math.round(x * 16 + y * 37),
    r = noise(seed, 39),
    fir = name === '樅',
    willow = name === '柳',
    h = fir ? 4.45 + r * 1.55 : 3.35 + r * 1.09,
    bark = willow ? 0x685345 : beam,
    far = !cut && p.farTree(x, y),
    width = 0.27 + r * 0.17
  p.box(x, y, -0.07, width, width, cut ? 1.66 : h * (fir ? 0.94 : 0.65), bark, mat.wood)
  for (let i = 0; i < 5; i++) {
    if (far && i % 2) continue
    const a = (i * tau) / 5 + r,
      u = Math.cos(a),
      v = Math.sin(a)
    p.rod(x, y, 0.34, 0.55 * u, 0.55 * v, -0.36, 0.14, bark)
    if (cut) {
      p.rod(x, y, 1.42, 0.44 * u, 0.44 * v, 0.36, 0.1, bark)
      continue
    }
    if (fir) {
      p.rod(x, y, h * 0.37, 0.76 * u, 0.76 * v, -0.23, 0.09, dark)
    } else {
      p.rod(x, y, h * 0.38, 0.72 * u, 0.72 * v, h * 0.33, 0.19, dark)
      p.rod(x + u * 0.72, y + v * 0.72, h * 0.71, u * 0.67, v * 0.67, h * 0.09, 0.13, bark)
    }
  }
  if (cut) {
    if (fir) {
      for (let level = 0; level < 3; level++)
        p.sprite(x, y, h * (0.18 + level * 0.24), 4 - level * 1.2, h * 0.47, 0x4e7760, mat.fringe)
    } else p.sprite(x, y, h - 2.42, 5.33, 4.39, willow ? 0x899747 : 0x71913d, mat.fringe)
    return
  }
  // 葉の群れに水平断面を通し、太陽の側から見ても枝葉の厚みを保つ。
  for (let i = 0; i < 3; i++) {
    const span = fir ? (1.97 - i * 0.48) * (0.9 + r * 0.23) : 2.27 - i * 0.28,
      z = h * (fir ? 0.39 + 0.21 * i : 0.64 + 0.136 * i)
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
      fir ? 0x345043 : willow ? 0x728346 : 0x587334,
      mat.leaf,
    )
  }
  if (fir) {
    // 階段状の枝張り。各段の重なりに暗い枝葉を残す。
    const leaf = r < 0.37 ? 0x355447 : 0x405f3d
    for (let level = 0; level < 5; level++) {
      const span = (1.1 - level * 0.2) * (0.9 + r * 0.25),
        z = h * (0.22 + level * 0.15)
      for (let i = 0; i < 6; i += far ? 2 : 1) {
        const a = (i * tau) / 6 + level * 1.25 + r,
          u = Math.cos(a),
          v = Math.sin(a)
        p.sprite(
          x + u * span,
          y + v * span,
          z + noise(seed + level, i) * 0.3,
          (0.38 + span * 1.18) * (far ? 1.13 : 1),
          h * 0.28,
          tone(leaf, 0.81 + level * 0.09 - u * 0.18 + v * 0.09),
          mat.leaf,
        )
      }
    }
    p.sprite(x, y, h * 0.9, 0.58, h * 0.31, tone(leaf, 1.44), mat.leaf)
    return
  }
  const leaf = willow ? 0x748543 : r < 0.5 ? 0x597328 : 0x78853b
  for (let i = 0; i < 18; i++) {
    // 外周の葉と柳の垂れ枝を残し、重なりの多い中心から間引く。
    if (far && (i < 7 ? i % 2 : i % 3 === 1)) continue
    const a = i * 2.4 + r,
      span = Math.sqrt(i / 18) * 1.58,
      u = Math.cos(a) * span,
      v = Math.sin(a) * span,
      z = h - span * 0.65 + noise(seed, i) * 0.68,
      c = tone(leaf, 1.28 - u * 0.17 + v * 0.08 - span * 0.16)
    p.sprite(x + u, y + v, z - 0.91, 1.64 + noise(seed, 23 + i) * 0.97, 1.9, c, mat.leaf)
    if (willow && i >= 7) {
      const length = 1.92 + noise(seed, i + 52) * 1.08
      p.sprite(x + u * 1.36, y + v * 1.36, z - length + 0.43, 0.82, length, tone(c, 1.24), mat.leaf)
      if (!far)
        p.rod(x + u * 1.42, y + v * 1.42, z - 0.52, 0.07, 0, 0.9 - length, 0.064, tone(c, 1.45))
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
        ? 0x74954a
        : wet
          ? 0xa2a951
          : s > 0.8
            ? 0xe9bf6b
            : s > 0.54
              ? 0xb9bb6e
              : 0x657238
  p.sprite(x, y, -0.05, 0.35 + s * 0.5, (wet ? 0.46 : 0.2) + s * 0.35, grass, mat.grass, 0.125)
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
  } else if (r < (low ? 0.026 : 0.061) && s > 0.41) {
    const flower = wet
      ? 0xc8b2e0
      : pine
        ? 0xc6ceec
        : mine
          ? 0xf9b344
          : patch > 0.59
            ? 0xf6edb7
            : patch < 0.28
              ? 0xcf6a36
              : 0xaca0df
    for (let n = 0; n < 3; n++) {
      const u = x + 0.18 * Math.cos(n * 2),
        v = y + 0.16 * Math.sin(n * 2),
        h = (wet ? 0.42 : 0.22) + r * n
      if (!low) p.sprite(u, v, -0.04, 0.06, h + 0.04, 0x506329)
      p.sprite(u, v, h, 0.125, 0.114, flower)
    }
  }
  if (patch > 0.78 && r < 0.18 && !mine) {
    if (wet) {
      // 流れから離れた葦にも黄褐色の穂が混じる。
      for (let i = 0; i < (low ? 2 : 4); i++) {
        const u = x + 0.17 * i,
          h = 0.65 + noise(x + i, y) * 0.46
        p.rod(u, y, 0, 0.11, 0.05, h, 0.08, grass)
        p.rod(u + 0.11, y + 0.05, h, 0.04, 0, 0.19, 0.08, 0x855337)
      }
    } else {
      p.sprite(x, y, -0.09, 0.75 + s, 0.8 + r, pine ? 0x324c39 : 0x425d38, mat.leaf)
      p.sprite(x + 0.28, y - 0.15, 0.1, 0.72, 0.85, pine ? 0x63844c : 0x718340, mat.leaf)
    }
  }
}
