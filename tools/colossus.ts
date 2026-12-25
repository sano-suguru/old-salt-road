// 結末の絵に使う、立ち上がった巨きな体。丸みのある骨組みを重ね、岩と肉と森の肌を付ける。
import { clamp, mix, smooth } from '../src/core/math.ts'

type V = readonly [number, number, number]
// 端の位置と太さ。x と y は画面の点、z は手前が正。
type Limb = { a: V; b: V; ra: number; rb: number; skin: 'rock' | 'flesh' | 'hair' }
type Paper = {
  base: Float32Array
  w: number
  h: number
  soft: (x: number, y: number) => number
  noise: (x: number, y: number) => number
}
const limb = (skin: Limb['skin'], a: V, ra: number, b: V, rb: number): Limb => ({
  a,
  b,
  ra,
  rb,
  skin,
})
// こちらに背を向けて、空を見上げている。寝ていた時に下だった背中には、土と根が残る。
const body: Limb[] = [
  limb('rock', [300, 330, 0], 74, [308, 240, 2], 55),
  limb('flesh', [308, 240, 6], 46, [312, 180, 8], 52),
  // 背と肩。右の肩が、腕と一緒に上がっている。
  limb('rock', [312, 168, -4], 62, [316, 122, -6], 57),
  limb('rock', [250, 116, 4], 31, [380, 104, 4], 32),
  limb('flesh', [276, 128, 26], 25, [288, 158, 24], 17),
  limb('flesh', [352, 122, 26], 25, [342, 156, 24], 17),
  // 首と、上を向いた頭。
  limb('flesh', [314, 104, 8], 25, [322, 66, 6], 19),
  limb('rock', [324, 52, 0], 28, [334, 44, -8], 25),
  // 垂れた左腕。
  limb('rock', [242, 122, 8], 30, [214, 200, 10], 22),
  limb('flesh', [214, 200, 10], 22, [204, 276, 14], 16),
  limb('rock', [204, 276, 14], 17, [205, 304, 16], 20),
  // 何かを握ったまま、顔の高さへ上げた右の拳。
  limb('rock', [388, 108, 8], 31, [438, 138, 12], 24),
  limb('flesh', [438, 138, 12], 23, [432, 72, 2], 16),
  limb('rock', [431, 64, 2], 17, [430, 48, 2], 19),
  ...[0, 1, 2, 3].map((n) =>
    limb(
      'rock',
      [418 + n * 8.4, 36 + Math.abs(n - 1.4) * 1.6, 8],
      5.4,
      [417 + n * 8.6, 50, 15],
      5.6,
    ),
  ),
  limb('rock', [414, 58, 14], 6, [430, 60, 20], 5.6),
]
// 背骨。上ほど細かい。
for (let n = 0; n < 13; n++) {
  const v = n / 12,
    y = 104 + v * 150,
    x = 314 - v * 6 + Math.sin(v * 5) * 2
  body.push(
    limb('flesh', [x, y, 48 + Math.sin(v * 3.1) * 14], 5.4 + v * 2, [x, y + 4, 48], 5 + v * 2),
  )
}
// 髪。森だった物が、根ごと背へ垂れている。
for (let i = 0; i < 58; i++) {
  const u = i / 57,
    x = 298 + u * 58,
    y = 52 - Math.sin(u * 3.1) * 26 + ((i * 13) % 9),
    long = 70 + ((i * 37) % 64),
    sway = (u - 0.5) * 26 - 6
  body.push(
    limb('hair', [x, y, 22 + (i % 5)], 6.5, [x + sway * 0.6, y + long * 0.5, 34], 5),
    limb(
      'hair',
      [x + sway * 0.6, y + long * 0.5, 34],
      5,
      [x + sway * 0.8 + ((i % 3) - 1) * 3, y + long, 60],
      1.4,
    ),
  )
}
const skins: Record<Limb['skin'], V> = {
  rock: [64, 62, 78],
  flesh: [92, 56, 66],
  hair: [30, 38, 40],
}
export function rise({ base, w, h, soft, noise }: Paper, foot: number) {
  const sky = base.slice(),
    haze = [112, 56, 60]
  const depth = new Float32Array(w * h).fill(-1e9)
  const put = (i: number, r: number, g: number, b: number) => base.set([r, g, b], i * 3)
  const heart = { x: 312, y: 176 }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (y > foot + soft(x / 18, 3) * 10) continue
      const i = y * w + x
      let best = -1e9,
        nx = 0,
        ny = 0,
        nz = 1,
        skin: Limb['skin'] = 'rock'
      for (const l of body) {
        const dx = l.b[0] - l.a[0],
          dy = l.b[1] - l.a[1]
        const t = clamp(((x - l.a[0]) * dx + (y - l.a[1]) * dy) / (dx * dx + dy * dy)),
          big = mix(l.ra, l.rb, t)
        const r =
          big *
          (1 +
            (soft(x / (big * 0.34) + l.a[0], y / (big * 0.34)) - 0.5) *
              (l.skin === 'hair' ? 0.9 : 0.34) +
            (soft(x / 3.4, y / 3.4 + l.a[1]) - 0.5) * 0.2)
        const ox = x - l.a[0] - dx * t,
          oy = y - l.a[1] - dy * t,
          d = Math.hypot(ox, oy)
        if (d >= r) continue
        const up = Math.sqrt(1 - (d / r) ** 2),
          z = mix(l.a[2], l.b[2], t) + up * r
        if (z <= best) continue
        best = z
        nx = ox / r
        ny = oy / r
        nz = up
        ;({ skin } = l)
      }
      if (best < -1e8) continue
      depth[i] = best
      // 肌の凹凸。割れ目は深く、突き出た所は明るい。
      const e = 1.4,
        rough = (a: number, b: number) =>
          soft(a / 7, b / 7) * 0.6 + soft(a / 2.6 + 9, b / 2.6) * 0.4,
        c = rough(x, y)
      nx += (rough(x - e, y) - rough(x + e, y)) * 1.5
      ny += (rough(x, y - e) - rough(x, y + e)) * 1.5
      const q = Math.hypot(nx, ny, nz)
      nx /= q
      ny /= q
      nz /= q
      const moon = Math.max(0, nx * 0.72 - ny * 0.6 + nz * 0.06) ** 1.3,
        rim = Math.max(0, 1 - nz * 1.5) * Math.max(0, nx * 0.7 - ny * 0.7),
        hx = heart.x - x,
        hy = heart.y - y,
        hd = Math.hypot(hx, hy)
      // 胸の灯りは、裂けた背と脇からだけ漏れる。
      const red = c < 0.4 && skin !== 'hair' ? (0.4 - c) * 5 * Math.exp(-((hd / 50) ** 2)) : 0
      let [r, g, b] = skins[skin]
      // 上を向いた面には、昨日まで地面だった草と木が残る。
      if (ny < -0.35 && c > 0.45) [r, g, b] = [36, 46, 44]
      const crack = c < 0.33 ? 0.45 : 1,
        lit = (0.16 + moon * 1.25 + rim * 0.9) * crack
      r = r * lit + 9 + red * 190 * crack
      g = g * lit * 1.03 + 9 + red * 46 * crack
      b = b * lit * 1.22 + 17 + red * 26 * crack
      put(i, r, g, b)
    }
  // 足元の霧。体は地面から生えたように見える。
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3
      if (depth[y * w + x]! < -1e8) continue
      const k = smooth(foot - 104, foot + 2, y) * (0.8 + 0.4 * soft(x / 40, y / 9)),
        // 頭と肩に、低い雲が掛かる。
        cloud =
          0.7 * smooth(0.5, 0.78, soft(x / 70 + 3, y / 9 + 1) * 0.7 + soft(x / 24, y / 5) * 0.3),
        thin = Math.min(1, 0.2 + clamp(k) * 0.8),
        veil = cloud * (1 - smooth(110, 190, y))
      for (let c = 0; c < 3; c++)
        base[i + c] = mix(mix(base[i + c]!, haze[c]!, thin), sky[i + c]!, veil)
      const dots = (((x + y) & 1) - 0.5) * 3.4
      for (let c = 0; c < 3; c++) base[i + c] = Math.round((base[i + c]! + dots) / 5) * 5
    }
  crumbs({ base, w, h, soft, noise })
}
// 剥がれ落ちる土と水。
function crumbs({ base, w, h, noise }: Paper) {
  for (let n = 0; n < 210; n++) {
    const x = Math.floor(196 + noise(n, 1) * 256),
      y = Math.floor(96 + noise(n, 2) * 150),
      long = 8 + noise(n, 3) * 60
    for (let q = 0; q < long && y + q < h; q++) {
      if (noise(x + n, q) < 0.42) continue
      const i = ((y + q) * w + x + Math.round(q * 0.03)) * 3,
        k = 0.42 * (1 - q / long)
      base[i] = mix(base[i]!, 150, k)
      base[i + 1] = mix(base[i + 1]!, 130, k)
      base[i + 2] = mix(base[i + 2]!, 140, k)
    }
  }
}
