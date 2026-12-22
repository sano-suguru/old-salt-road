import type { Prop } from '../game/model'
import { type Paint, tone } from './paint'
import { mat, noise } from './palette'

// 西門の外。宅地の境を通る旧市壁の根石。街道の轍（-0.034）より低く、
// 石を抜き取った窪みも芝に沈んだ基礎も、地面に一枚ずつ置く。
export function foundations(p: Paint, y0: number, radius: number, low: boolean) {
  function bed(x: number, y: number, a: number, i: number, worn: boolean, ring = false) {
    const r = noise(i, 127),
      s = noise(i, 881),
      u = Math.cos(a),
      v = Math.sin(a)
    if ((!ring && r < 0.16) || (worn && s < 0.3)) return
    p.ground(x, y, -0.058, 1.33 + r, 1.36 + s, worn ? 0x827449 : 0x746544, mat.leaf, a + r * 0.6)
    if (!ring && r < 0.26) return
    // 切石の残る外面と、芯に詰めた丸石。
    p.ground(
      x + v * 0.48,
      y - u * 0.48,
      -0.046,
      ring ? 0.84 : 0.62 + s * 0.39,
      0.44 + r * 0.24,
      tone(0xafa38a, 0.88 + r * 0.32),
      mat.plaster,
      a + (s - 0.5) * 0.17,
    )
    if (s > 0.42 || ring)
      p.ground(
        x - v * 0.5,
        y + u * 0.5,
        -0.047,
        ring ? 0.52 : 0.42 + r * 0.52,
        0.36,
        tone(0xad9f83, 0.92 + s * 0.25),
        mat.plaster,
        a + (r - 0.5) * 0.36,
      )
    if (!low) {
      p.ground(x + u * 0.24, y + v * 0.24, -0.044, 0.41, 0.26, 0x827e69, mat.plaster, a + s)
      p.ground(x - u * 0.2, y - v * 0.2, -0.043, 0.25, 0.29, 0xb3a17d, mat.leaf, a + r)
      if (s > 0.62)
        p.ground(
          x + v * 1.17,
          y - u * 1.17,
          -0.05,
          0.24 + r * 0.24,
          0.26,
          0x999272,
          mat.plaster,
          a + r,
        )
    }
  }
  const near = (y: number, size: number) => Math.abs(y - y0) < radius + size
  // 所々で石を持ち去り、側道と家並みの間に短い区間だけが残った。
  for (const [first, last] of runs) {
    if (!near((first + last) / 2, (last - first) / 2 + 2)) continue
    for (let y: number = first; y <= last; y++)
      bed(1459.45, y, -Math.PI / 2, y, y === first || y === last)
  }
  // 南の張り出し。積み方を放射状に変えて、崩れた半円塔の輪郭を残す。
  if (near(1555, 5)) {
    p.ground(1459.05, 1555, -0.069, 4.96, 5.11, 0x867748, mat.leaf)
    for (let i = 0; i < 10; i++) {
      const a = ((i + 0.5) * Math.PI) / 10
      bed(1459.6 - 2.38 * Math.sin(a), 1555 + 2.38 * Math.cos(a), Math.PI + a, 260 + i, false, true)
    }
  }
  // 折れた控壁。根元の外側に崩れた一角だけが残る。
  if (near(1489, 4)) {
    bed(1458.3, 1489, Math.PI, 726, false)
    bed(1458.3, 1490, Math.PI, 727, false)
    bed(1457.4, 1489.3, 3.57, 733, false)
  }
  if (!near(1530, 6)) return
  for (let i = 0; i < 7; i++) {
    bed(1455.6 + i, 1527.5, 0, 380 + i, i < 2)
    if (i < 4) bed(1459.6 + i, 1532.5, Math.PI, 500 + i, false)
  }
  // 荷車の轍を残したまま、両脇で踏み固められた敷石を出す。
  for (let i = 0; i < 7; i++)
    for (let j = -3; j <= 3; j++) {
      const r = noise(i, j + 82)
      if (r < 0.32 || ((i === 0 || i === 6) && r < 0.65)) continue
      p.ground(
        1457.25 + i * 0.66 + (j % 2) * 0.28,
        1530 + j * 0.52,
        -0.041,
        0.47 + r * 0.16,
        0.42,
        tone(0xbfa47f, 0.79 + 0.34 * r),
        mat.plaster,
        (r - 0.57) * 0.1,
      )
    }
  for (const side of [-1, 1]) {
    const x = 1459 + side * 7,
      y = 1530 + side * 2.5
    p.ground(x, y, -0.038, 1.2, 4.6, 0xa98253, mat.leaf, -0.06)
    p.ground(x, y, -0.036, 0.69, 3.8, 0xc49e68, mat.leaf)
  }
}

const runs = [
  [1467, 1474],
  [1482, 1492],
  [1500, 1503],
  [1508, 1510],
  [1518, 1527],
  [1533, 1538],
  [1541, 1543],
  [1549, 1552],
  [1558, 1561],
  [1568, 1574],
  [1586, 1593],
] as const

// 退避路の左右で、割れた胸壁が一段ずつ落ちる。立体は元の当たり判定内だけ。
export function curtain(p: Paint, b: Prop, cut: boolean) {
  const n = b.x < 1459 ? 1452 : 1466,
    side = Math.sign(b.x - n)
  const height = cut ? 0.42 : 0.68
  p.box(b.x, b.y, -0.06, b.w, b.h, height + 0.06, 0xb6a888, mat.stone)
  for (let i = 0; i < 4; i++) {
    const r = noise(b.x, i + 275),
      w = b.w / 4,
      x = b.x + side * (i - 1.5) * w,
      h = cut ? 0.08 : 0.11 + (i === 0 ? 0 : 0.22) + 0.32 * r
    p.box(x, b.y, height, w - 0.02, b.h, h, tone(0x988f79, 0.88 + 0.24 * r), mat.stone)
    p.box(x, b.y, height + h, w - 0.04, b.h, 0.08, r > 0.44 ? 0xa89f83 : 0x7e8346, mat.plaster)
    if (r > 0.45) p.ground(x, b.y, height + h + 0.083, w * 0.82, 0.48, 0x79803c, mat.leaf, 0.2)
  }
}
