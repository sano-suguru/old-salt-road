import { chance, clamp, cloud, fract } from '../grain.ts'
import {
  wrap,
  type Floor,
  type Glow,
  type Nook,
  type Part,
  type Parts,
  type Room,
  type Solid,
} from '../part.ts'
import { box, egg, put, rod, stuff, tube } from '../shapes.ts'
import { beam, lay, ogive, tiles, trim, voussoir, type Shape } from './city.ts'
import { debris } from './cityrubble.ts'

// 中へ入れる大聖堂。幅13 m。A（正面）、B（身廊）、C（祭壇）を y の向きに 7.3 m おきに並べる。
// 手前から A を y=+7.3、B を 0、C を -7.3 に置くと、柱の間隔3.65 mがつなぎ目でもそろう。
const bay = 3.65,
  end = 3.65,
  // 身廊の柱列、外壁の内側と外側。
  pier = 3.4,
  inner = 6,
  outer = 6.5
type Part3 = 'A' | 'B' | 'C'
const face = 3.1,
  rear = -3.1
const pave = (d: number, x: number, y: number) => {
  const n = Math.floor(x / 0.9),
    m = Math.floor(y / 0.9)
  put(
    d + (fract(x / 0.9) < 0.05 || fract(y / 0.9) < 0.05 ? 0.03 : 0),
    stuff.stone,
    x,
    y,
    0.1 + 0.6 * chance(n, m, 5) + (Math.abs(x) < 0.9 ? 0.2 : 0),
  )
}
const hall =
  (part: Part3): Shape =>
  (x, y, z) => {
    const ax = Math.abs(x),
      // つなぎ目の外へは出さない。A の正面と C の奥だけが閉じる。
      cut = part === 'A' ? -y - end : part === 'B' ? Math.abs(y) - end : y - end,
      limit = part === 'A' ? Math.max(cut, y - face) : part === 'C' ? Math.max(cut, rear - y) : cut
    const lost =
      part === 'B'
        ? Math.min(
            Math.hypot(x + 1.7, y - 0.3, (z - 11.4) * 0.8) - 2.9,
            Math.hypot(x + 3.6, y - 1.2, z - 9) - 1.5,
          ) -
          (cloud(x * 1.3, y * 1.3, z * 1.3) - 0.5) * 1.8
        : 9
    const seam = y + 30,
      k = (fract(y / bay + 0.5) - 0.5) * bay,
      line = (fract(y / bay) - 0.5) * bay
    // 床
    if (z < 1) pave(Math.max(ax - outer + 0.1, z - 0.09, limit), x, y)
    // 側廊の外壁と、色硝子の窓
    if (ax > 5 && z < 7) {
      const w = Math.max(ogive(k, z, 0.48, 3.3), 1.9 - z),
        slope = z < 1.2 ? 0.1 : 0
      const wall = Math.max(ax - outer - slope, inner - ax, z - 5.35, limit)
      lay(Math.max(wall, -w), seam, z + 4.2, x < 0 ? 31 : 32, 0.42, 0.8)
      voussoir(Math.max(Math.abs(w - 0.02) - 0.13, Math.abs(ax - 6.25) - 0.33, limit), k, z, 3.3, 1)
      put(Math.max(w, Math.abs(ax - 6.25) - 0.05, limit), stuff.lead, k, z)
      for (const q of [1.25, 5.2])
        trim(Math.max(Math.abs(ax - outer) - 0.13, Math.abs(z - q) - 0.09, limit), seam, 0.2)
      // 控え壁と、身廊を支える飛び梁
      const out = z < 2.4 ? 0.62 : z < 5 ? 0.45 : 0.3
      lay(
        Math.max(Math.abs(line) - 0.3, ax - outer - out, outer - 0.2 - ax, z - 6.5, limit),
        Math.abs(line) > 0.24 ? x : line,
        z + 4.2,
        33,
        0.42,
        0.7,
      )
      for (const [q, o] of [
        [2.4, 0.68],
        [5, 0.5],
      ] as const)
        trim(
          Math.max(
            Math.abs(line) - 0.36,
            ax - outer - o,
            outer - 0.2 - ax,
            Math.abs(z - q) - 0.07,
            limit,
          ),
          y,
          0.2,
        )
    }
    if (ax > 5.8 && z > 6 && z < 8.4)
      trim(
        Math.max(
          (Math.abs(line) + Math.abs(ax - 6.62)) * 0.8 - 0.3 + Math.max(0, z - 6.6) * 0.2,
          6.4 - z,
          z - 8.1,
          limit,
        ),
        y,
        z,
        0.35,
      )
    if (ax > 3.2 && ax < 7 && z > 5.4 && z < 9.6) {
      const t = (6.6 - ax) / 2.8,
        arc = 6.5 + 2.5 * Math.sin(clamp(t) * 1.45)
      if (t > -0.2)
        trim(
          Math.max(
            Math.abs(line) - 0.17,
            Math.abs(z - arc) * 0.72 - 0.17,
            limit,
            lost < 0.4 ? 0.1 : -1,
          ),
          ax * 2,
          0.2,
          0.4,
          0.35,
        )
    }
    // 側廊の屋根
    if (ax > 3.4 && z > 4.4 && z < 8.4) {
      const h = (ax - outer - 0.15) * 0.62 + (z - 5.35) * 0.785
      tiles(
        h,
        (6.7 - ax) * -1.27 + 9,
        seam,
        Math.max(limit, ax - outer - 0.32, 3.6 - ax, -lost * 0.7),
        x < 0 ? 34 : 35,
        0.69,
      )
      put(
        Math.max(h + 0.13, limit + 0.02, 5.2 - z, 3.55 - ax, 0.7 - lost, ax - outer + 0.1),
        stuff.dark,
      )
    }
    // 柱列と、その上の壁
    if (ax > 2.4 && ax < 4.4 && z < 10.6) {
      const v = ax - pier,
        r = Math.hypot(v, line),
        a = Math.atan2(line, v)
      if (z < 4.4) {
        const flute = 0.05 * Math.cos(a * 4)
        trim(Math.max(r - 0.42 - flute, z - 3.2, limit), a * 2, z, 0.55)
        trim(Math.max(r - 0.62 + Math.max(0, z - 0.25) * 0.4, z - 0.5, limit), a, 0.2)
        trim(Math.max(r - 0.44 - Math.max(0, z - 2.85) * 0.6, 2.8 - z, z - 3.24, limit), a, 0.2)
      }
      const o = ogive(k, z, 1.36, 3.1),
        w = Math.max(ogive(k, z, 0.42, 8.55), 7.75 - z)
      lay(
        Math.max(Math.abs(v) - 0.3, 3.1 - z, -o, -w, z - 9.7, limit, -lost),
        seam,
        z + 4.2,
        x < 0 ? 36 : 37,
        0.42,
        0.8,
      )
      voussoir(
        Math.max(Math.abs(o - 0.12) - 0.13, Math.abs(v) - 0.36, 3.1 - z, limit),
        k,
        z,
        3.1,
        2,
      )
      if (z > 7) {
        voussoir(
          Math.max(Math.abs(w - 0.02) - 0.11, Math.abs(v) - 0.36, limit, -lost),
          k,
          z,
          8.55,
          3,
        )
        put(Math.max(w, Math.abs(v) - 0.05, limit, -lost), stuff.lead, k, z)
      }
      trim(Math.max(Math.abs(v) - 0.38, Math.abs(z - 9.62) - 0.1, limit, -lost), seam, 0.2)
      trim(Math.max(v, -v - 0.4, Math.abs(z - 6.1) - 0.08, limit), seam, 0.2)
      // 壁に添って天井へ伸びる細い柱
      trim(
        Math.max(Math.hypot(v + 0.34, line) - 0.12, 3.2 - z, z - 9.6, limit, -lost),
        y,
        z,
        0.6,
        0.5,
      )
    }
    // 身廊の屋根。C の奥は寄棟にする。
    if (z > 9 && ax < 5) {
      const side = (ax - 3.85) * 0.73 + (z - 9.6) * 0.683,
        hip = part === 'C' ? (rear - 0.25 - y) * 0.79 + (z - 9.6) * 0.61 : -9,
        h = Math.max(side, hip),
        edge = Math.max(part === 'C' ? cut : limit, part === 'A' ? y - face + 0.4 : -9, 9.35 - z)
      tiles(
        h,
        (13.7 - z) * 1.46,
        hip > side ? x : seam,
        Math.max(edge, -lost * 0.8),
        hip > side ? 40 : x < 0 ? 38 : 39,
        0.685,
      )
      put(Math.max(h + 0.13, edge, 9.75 - z, 0.8 - lost), stuff.dark)
      const n = Math.floor(seam / 0.73)
      if (lost < 3)
        put(
          Math.max(
            Math.abs(fract(seam / 0.73) - 0.5) * 0.73 - 0.075,
            Math.abs(side + 0.24) - 0.1,
            edge,
            -(lost + 0.5 + 1.6 * chance(n, x < 0 ? 1 : 2, 5)),
          ),
          stuff.timber,
          z,
          y,
          n,
        )
      put(
        Math.max(
          Math.hypot(x, z - 13.62) - 0.14 + (fract(seam / 0.4) < 0.14 ? 0.04 : 0),
          part === 'C' ? -0.6 - y : -9,
          edge,
          -lost,
        ),
        stuff.slate,
        seam,
        0.9,
        chance(Math.floor(seam / 0.4), 3, 4),
      )
    }
    // 崩れた天井に残る石の肋
    if (part === 'B' && ax < 3.4 && z > 6) {
      const o = ogive(x, z, 3.05, 6.2) + (z > 10 ? 9 : 0)
      const snap = z - 8.9 - 0.7 * chance(Math.floor(y / bay), x < 0 ? 1 : 2, 3)
      trim(
        Math.max(Math.abs(o + 0.12) - 0.16, Math.abs(line) - 0.17, limit, x < 0 ? snap : -1),
        ax * 2 + z,
        z,
        0.5,
        0.4,
      )
    }
  }

// 正面。尖った入口、薔薇窓、段の付いた控え壁。
const front: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    v = y - face
  if (v < -1.4) return
  const gate = ogive(x, z, 1.2, 1.9),
    door = Math.max(ax - 1.2, z - 2.72, 0.1 - z),
    rose = Math.hypot(x, z - 8) - 1.35,
    side = ax - 5,
    lancet = Math.max(ogive(side, z, 0.36, 3.3), 1.7 - z)
  // 身廊の幅は切妻まで、側廊は片流れに沿って上がる。
  const top = ax < 3.85 ? 14.05 - ax * 1.07 : 7.5 - (ax - 3.85) * 0.74
  const wall = Math.max(ax - outer, Math.abs(v + 0.1) - 0.45, (z - top) * 0.7)
  lay(Math.max(wall, -door, -rose, -lancet), x + 20, z + 4.2, 21, 0.42, 0.8)
  if (wall < 0.5) {
    trim(
      Math.max(Math.abs((z - top) * 0.7) - 0.1, Math.abs(v + 0.1) - 0.58, ax - outer - 0.1),
      x,
      z,
      0.5,
      0.45,
    )
    // 薔薇窓。石の輻と、色硝子。
    const l = rose + 1.35,
      a = Math.atan2(z - 8, x),
      f = fract((a * 10) / 6.283) - 0.5
    trim(Math.max(Math.abs(rose) - 0.16, Math.abs(v + 0.1) - 0.56), a * 4, z, 0.3, 0.45)
    if (l < 1.6) {
      const bar = Math.min(
        Math.abs(f) * l * 0.63 - 0.05,
        Math.abs(l - 0.4) - 0.07,
        Math.abs(Math.hypot(l - 0.98, f * l * 0.63 - 0.31 * Math.sign(f)) - 0.2) - 0.04,
      )
      put(Math.max(l - 1.35, bar, Math.abs(v + 0.1) - 0.12), stuff.dressed, x, z, 0.6)
      put(Math.max(l - 1.35, Math.abs(v + 0.1) - 0.05), stuff.lead, a * l, l * 1.3)
    }
    put(Math.max(lancet, Math.abs(v + 0.1) - 0.05), stuff.lead, side, z)
    voussoir(Math.max(Math.abs(lancet - 0.02) - 0.12, Math.abs(v + 0.1) - 0.55), side, z, 3.3, 4)
    trim(
      Math.max(
        ax - outer - 0.05,
        Math.abs(z - 5.9) - 0.1,
        Math.abs(v - 0.3) - 0.16,
        z > top ? 1 : -1,
      ),
      x,
      0.2,
    )
  }
  // 奥へ重なる弓形と、戸の上の浮き彫り
  if (z < 7.4 && v > -0.8) {
    for (let i = 0; i < 4; i++) {
      const o = Math.max(ogive(x, z, 1.2 + 0.25 * (i + 1), 1.9), -ogive(x, z, 1.2 + 0.25 * i, 1.9)),
        a = z > 1.9 ? Math.atan2(z - 1.9, ax + 0.85) * 4 : z / 0.4
      put(
        Math.max(o + 0.02, v - 0.5 - i * 0.17, -v - 0.2, -z - 0.5),
        stuff.dressed,
        x,
        z,
        fract(a) < 0.14 ? -1 : (i & 1) * 0.5 + 0.4 * chance(Math.floor(a), i, 2),
      )
    }
    put(Math.max(gate, 2.62 - z, Math.abs(v - 0.1) - 0.2), stuff.dressed, x, z, 0.25)
    // 横たわる巨人を彫った浮き彫り
    put(
      Math.max(
        gate + 0.1,
        Math.min(
          egg(x, v - 0.3, z - 2.86, 0.72, 0.12, 0.13),
          egg(x + 0.8, v - 0.3, z - 2.95, 0.15, 0.12, 0.15),
          rod(x, v - 0.3, z, [0.2, 0, 2.95], [0.05, 0, 3.3], 0.06),
        ),
      ),
      stuff.pallor,
    )
    trim(Math.max(ax - 1.3, Math.abs(z - 2.66) - 0.07, Math.abs(v - 0.15) - 0.28), x, 0.2)
    const slope = (z - 6.6) * 0.55 + ax * 0.835
    put(Math.max(slope, -ogive(x, z, 2.18, 1.9), v - 0.95, -v, 1.9 - z), stuff.stone, x, z, 0.45)
    put(Math.max(Math.abs(slope) - 0.11, v - 1.12, -v, 2 - z), stuff.dressed, x, z, 0.7)
    const s = Math.floor((ax + 0.35) / 0.7) * 0.7
    put(egg(ax - s, v - 0.98, z - 6.8 + s * 1.518, 0.16, 0.16, 0.23), stuff.dressed, x, z, 0.8)
    put(
      Math.max(ax - 2.6 - (v < 0.95 ? 0.25 : 0), z - (v < 0.95 ? 0.09 : 0.0), v - 1.6, -v - 0.6),
      stuff.dressed,
      x,
      y,
      fract(x / 0.9) < 0.05 ? -1 : 0.3,
    )
  }
  // 控え壁と小尖塔
  for (const c of [3.7, 6.2]) {
    const u = ax - c,
      tall = c < 5 ? 10.4 : 6.6,
      d = z < 2.6 ? 1.15 : z < 5.6 ? 0.85 : 0.55
    if (Math.abs(u) > 1.3 || z > tall + 3) continue
    lay(
      Math.max(Math.abs(u) - 0.44, v - d, -v - 0.2, z - tall),
      Math.abs(u) > 0.38 ? y : u,
      z + 4.2,
      22,
      0.42,
      0.72,
    )
    for (const [q, w] of [
      [2.6, 1.2],
      [5.6, 0.92],
      [tall, 0.62],
    ] as const)
      trim(Math.max(Math.abs(u) - 0.52, v - w, -v - 0.3, Math.abs(z - q) - 0.08), x, 0.2)
    put(
      Math.max(
        (Math.abs(u) + Math.abs(v - 0.1) - 0.52 + Math.max(0, z - tall - 0.4) * 0.26) * 0.7,
        tall - z,
        z - tall - 2.3,
      ),
      stuff.dressed,
      x,
      z,
      fract(z / 0.4) < 0.13 ? -1 : 0.4,
    )
  }
}
const candles = Array.from({ length: 22 }, (_, i) => ({
  x: (chance(i, 1, 7) - 0.5) * 4.6,
  y: -0.75 - 0.5 * chance(i, 2, 7),
  h: 0.07 + 0.11 * chance(i, 3, 7),
}))
// 祭壇、奥の三連窓、右の側廊から納骨堂へ下りる口。
const choir: Shape = (x, y, z) => {
  const ax = Math.abs(x)
  if (y < -2.2) {
    const c = x > 1 ? 1.75 : x < -1 ? -1.75 : 0,
      u = x - c,
      tall = c ? 5.2 : 6.2,
      w = Math.max(ogive(u, z, 0.62, tall), 2.6 - z),
      side = Math.max(ogive(ax - 5, z, 0.4, 3.2), 1.8 - z)
    const top = ax < 3.75 ? 9.7 : 7.5 - (ax - 3.85) * 0.74
    const d = Math.max(ax - outer, Math.abs(y - rear + 0.25) - 0.25, z - top)
    lay(Math.max(d, -w, -side), x + 20, z + 4.2, 23, 0.42, 0.8)
    voussoir(Math.max(Math.abs(w - 0.02) - 0.13, Math.abs(y - rear + 0.25) - 0.34), u, z, tall, 5)
    put(Math.max(Math.min(w, side), Math.abs(y - rear + 0.25) - 0.05), stuff.lead, x, z)
    voussoir(
      Math.max(Math.abs(side - 0.02) - 0.12, Math.abs(y - rear + 0.25) - 0.34),
      ax - 5,
      z,
      3.2,
      6,
    )
    trim(
      Math.max(ax - outer - 0.05, Math.abs(z - 1.25) - 0.09, Math.abs(y - rear + 0.5) - 0.12),
      x,
      0.2,
    )
    trim(Math.max(ax - 3.8, Math.abs(z - 9.65) - 0.12, Math.abs(y - rear + 0.35) - 0.3), x, 0.2)
    for (const e of [3.7, 6.2]) {
      const v = ax - e
      lay(
        Math.max(
          Math.abs(v) - 0.36,
          rear - 0.95 - y - (z > 3.4 ? -0.3 : 0),
          y - rear,
          z - (e < 5 ? 10.2 : 6.4),
        ),
        Math.abs(v) > 0.3 ? y : v,
        z + 4.2,
        24,
      )
      put(
        Math.max(
          (Math.abs(v) +
            Math.abs(y - rear + 0.3) -
            0.44 +
            Math.max(0, z - (e < 5 ? 10.4 : 6.6)) * 0.28) *
            0.7,
          (e < 5 ? 10.2 : 6.4) - z,
          z - (e < 5 ? 12 : 8),
        ),
        stuff.dressed,
        x,
        z,
        0.4,
      )
    }
  }
  // 二段の台と祭壇
  if (ax < 3.2 && z < 3) {
    for (const [q, f] of [
      [0.2, -0.45],
      [0.4, -0.95],
    ] as const)
      trim(Math.max(ax - 2.7, y - f, rear - y, z - q - 0.05), x, y, 0.9, 0.25)
    lay(box(x, y + 2.15, z - 0.85, 1.1, 0.42, 0.45), x, z, 25, 0.3, 0.55)
    trim(box(x, y + 2.15, z - 1.34, 1.28, 0.55, 0.07), x, 0.2)
    put(
      Math.max(
        box(x + 0.25, y + 2.15, z - 1.15, 0.55, 0.59, 0.3),
        -box(x + 0.25, y + 2.15, z - 1.1, 0.6, 0.53, 0.29),
      ),
      stuff.cloth,
      0,
      0,
      0.5,
    )
    // 祭壇の奥に立つ、神の肋骨を割って作った衝立
    for (const e of [-1.5, -0.9, 0.9, 1.5])
      put(
        rod(x, y, z, [e, -2.85, 0.4], [e * 0.7, -2.8, 2.7 - 0.3 * Math.abs(e)], 0.1, 0.05),
        stuff.bone,
        z,
        1,
      )
    for (const c of candles) {
      const u = x - c.x,
        v = y - c.y
      if (u * u + v * v > 0.09) continue
      const base = c.y < -0.95 ? 0.45 : 0.25
      put(tube(u, v, z - base - c.h, 0.05, c.h), stuff.wax)
      put(egg(u, v, z - base - c.h * 2 - 0.06, 0.045, 0.045, 0.09), stuff.fire)
    }
  }
  // 地下への口
  const h = x - 4.75,
    k = y - 0.3
  if (Math.abs(h) < 1.8 && Math.abs(k) < 2 && z < 1.4) {
    const rim = Math.max(Math.abs(h) - 0.62, Math.abs(k) - 0.95)
    trim(Math.max(Math.abs(rim - 0.08) - 0.13, z - 0.24), k, 0.2)
    put(Math.max(rim, Math.abs(z - 0.1) - 0.03), stuff.dark)
    const n = Math.floor((k + 0.95) / 0.32)
    put(Math.max(rim + 0.02, z - 0.02 - n * 0.02, n > 2 ? -1 : 1), stuff.stone, h, k, 0.2 + n * 0.1)
  }
}
const heap = debris(-1.4, 0.4, 1.9, 1.7, 0.75, 121, 26, 6)
const tomb: Shape = (x, y, z) => {
  const u = x - 4.9
  if (Math.abs(u) > 1.6 || Math.abs(y) > 2) return
  lay(box(u, y, z - 0.35, 0.52, 1.05, 0.4), Math.abs(u) > 0.45 ? y : u, z, 122, 0.36, 0.5)
  trim(box(u, y, z - 0.8, 0.62, 1.15, 0.07), y, 0.2)
  // 横たわる騎士の像
  let d = egg(u, y - 0.1, z - 0.95, 0.27, 0.8, 0.16)
  d = Math.min(
    d,
    egg(u, y + 0.78, z - 0.99, 0.14, 0.17, 0.14),
    box(u, y - 0.05, z - 1.08, 0.05, 0.45, 0.04),
    box(u, y + 0.28, z - 1.08, 0.17, 0.05, 0.04),
  )
  put(d, stuff.pallor)
}

const wallsOf = (part: Part3): Solid[] => {
  const y0 = part === 'C' ? rear - 0.5 : -end,
    y1 = part === 'A' ? face : end,
    mid = (y0 + y1) / 2,
    deep = y1 - y0
  return [-1, 1].flatMap((s) => [
    { x: s * 6.25, y: mid, w: 0.5, d: deep, z0: 0, z1: 5.3 },
    ...[-1.825, 1.825].map((y) => ({ x: s * pier, y, w: 0.8, d: 0.8, z0: 0, z1: 6 })),
    { x: s * pier, y: mid, w: 0.6, d: deep, z0: 5.2, z1: part === 'B' && s < 0 ? 7 : 9.6 },
  ])
}
const rooms = (part: Part3): Room[] => {
  const y0 = part === 'C' ? rear : -end,
    y1 = part === 'A' ? face - 0.55 : end,
    y = (y0 + y1) / 2,
    d = y1 - y0
  return [
    { name: part === 'C' ? '祭壇の間' : '身廊', x: 0, y, w: 6.2, d, z: 0, tall: 6.4 },
    { name: '側廊', x: -4.7, y, w: 2.6, d, z: 0, tall: 5 },
    { name: '側廊', x: 4.7, y, w: 2.6, d, z: 0, tall: 5 },
  ]
}
const nooks = (part: Part3): Nook[] => {
  const main = part === 'C' ? '祭壇の間' : '身廊'
  return [
    ...[-1, 1].flatMap((s) =>
      [-1.825, 1.825]
        .filter((y) => !(part === 'C' && s > 0 && y > 0))
        .map((y) => ({ x: s * 5.6, y, z: 0.09, turn: s > 0 ? Math.PI : 0, room: '側廊' })),
    ),
    ...(part === 'B'
      ? []
      : [-1.9, 1.9].map((x) => ({
          x,
          y: 1.2,
          z: 0.09,
          turn: Math.PI / 2,
          room: main,
          use: 'middle',
        }))),
  ]
}
const ground = (part: Part3): Floor => {
  const y0 = part === 'C' ? rear : -end - 0.02,
    y1 = part === 'A' ? face + 0.1 : end + 0.02
  return { x: 0, y: (y0 + y1) / 2, w: 12.6, d: y1 - y0, z: 0.09, stuff: 'stone' }
}
const inside = (x: number, y: number, z: number) =>
  Math.abs(x) < 6.1 && z < 9 && y < 2.6 && y > -3.2
const section = (part: Part3, add: Shape, seed: number, rest: Partial<Part>): Part => {
  const base = hall(part)
  return {
    lo: [-7.2, part === 'C' ? -4.2 : -end, -0.6],
    hi: [7.2, part === 'A' ? 4.8 : end, 14],
    form: wrap((x, y, z) => {
      base(x, y, z)
      add(x, y, z)
      foot(part, x, y, z)
    }),
    growth: {
      ivy: 0.12,
      moss: 0.36,
      seed,
      shelter: (x, y, z) => part !== 'B' && inside(x, y, z),
    },
    ...rest,
    rooms: rooms(part),
    nooks: nooks(part),
    solids: [...wallsOf(part), ...(rest.solids ?? [])],
    floors: [ground(part), ...(rest.floors ?? [])],
  }
}
const foot = (part: Part3, x: number, y: number, z: number) => {
  if (z > 1) return
  const ax = Math.abs(x)
  const cut =
    part === 'A'
      ? Math.max(-y - end, y - face - 0.45)
      : part === 'B'
        ? Math.abs(y) - end
        : Math.max(y - end, rear - 0.6 - y)
  lay(
    Math.max(ax - outer - 0.14, z - (ax > inner + 0.2 ? 0.45 : 0.02), cut),
    y + 30,
    z + 4.2,
    26,
    0.42,
    0.8,
  )
}
const altarGlow: readonly Glow[] = [
  { x: 0, y: -0.9, z: 0.8, kind: 'candle', power: 1.5, reach: 8, flame: 0 },
  { x: -1.6, y: -1, z: 0.7, kind: 'candle', power: 0.7, reach: 4, flame: 0 },
]

// 回廊の一片。x の端 ±2 でつなぐ。手前の左の弓形は庭へ抜けられる。
const cloister: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    k = ax - 1,
    limit = ax - 2
  pave(Math.max(limit, Math.abs(y) - 1.65, z - 0.1), x, y)
  lay(
    Math.max(limit, Math.abs(y + 1.5) - 0.2, (z - 3.6) * 0.9 + (y - 1.7) * 0.43 + 0.1),
    x + 20,
    z + 4.2,
    131,
    0.42,
    0.8,
  )
  const o = ogive(k, z, 0.82, 1.95)
  lay(
    Math.max(limit, Math.abs(y - 1.4) - 0.2, 1.95 - z, -o, z - 3.55),
    x + 20,
    z + 4.2,
    132,
    0.36,
    0.6,
  )
  voussoir(
    Math.max(Math.abs(o - 0.1) - 0.11, Math.abs(y - 1.4) - 0.27, 1.95 - z, limit),
    k,
    z,
    1.95,
    1,
  )
  for (const [u, w] of [
    [ax, 0],
    [ax - 2, 0],
  ] as const)
    for (const f of [1.27, 1.53]) {
      const l = Math.hypot(u, y - f) - w
      trim(
        Math.max(
          l - 0.095 + (fract(z * 1.2 + Math.atan2(y - f, u) * 0.32) < 0.3 ? 0.02 : 0),
          z - 1.9,
          limit,
        ),
        z,
        z,
        0.7,
        0.5,
      )
      for (const [q, r] of [
        [0.68, 0.17],
        [1.86, 0.19],
      ] as const)
        trim(Math.max(l - r, Math.abs(z - q) - 0.08, limit), x, 0.2)
    }
  if (x > -0.2 || x < -1.8) {
    lay(Math.max(limit, Math.abs(y - 1.4) - 0.24, z - 0.58), x + 20, z + 4.2, 133, 0.3, 0.55)
    trim(Math.max(limit, Math.abs(y - 1.4) - 0.32, Math.abs(z - 0.6) - 0.06), x, 0.2)
  }
  // 片流れの屋根と、下に見える梁
  if (z > 2.6) {
    const h = (z - 3.6) * 0.9 + (y - 1.7) * 0.43
    tiles(h, y + 9, x + 20, Math.max(limit, y - 1.95, -1.7 - y), 134, 0.67)
    put(Math.max(h + 0.13, limit, 3.75 - z, y - 1.2, -1.4 - y), stuff.dark)
    for (const e of [-1, 1]) beam(x, y, z, [e, -1.4, 3.35], [e, 1.3, 3.35], 0.09, e)
  }
  // 壁の低い腰掛けと、消えかけた墓碑
  lay(Math.max(limit, Math.abs(y + 1.18) - 0.18, z - 0.44), x + 20, z + 4.2, 135, 0.22, 0.7)
  put(
    Math.max(
      Math.abs(x - 0.7) - 0.38,
      ogive(x - 0.7, z, 0.38, 1.75),
      1 - z,
      Math.abs(y + 1.28) - 0.05,
    ),
    stuff.dressed,
    x,
    z,
    fract(z / 0.16) < 0.3 && z < 1.8 ? -1 : 0.5,
  )
}

// 納骨堂の内壁の一片。x の端 ±2 でつなぎ、y=0 の面を部屋へ向ける。
const crypt: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    limit = ax - 2
  const row = z < 1.02 ? 0 : z < 1.88 ? 1 : 2,
    u = ax - 0.93,
    w = z - (0.6 + row * 0.86),
    id = (x < 0 ? 0 : 1) + row * 2
  const cell = Math.max(
    Math.abs(u) - 0.74,
    w - 0.26 - (0.55 - Math.min(0.55, u * u)) * 0.12,
    -w - 0.28,
    -y - 0.72,
  )
  lay(
    Math.max(limit, y + 0.08 + (z > 2.7 ? 0.1 * Math.sin(z * 3) : 0), -y - 1, z - 3.05, -cell),
    x + 20,
    z + 4.2,
    141,
    0.36,
    0.62,
  )
  trim(Math.max(Math.abs(cell) - 0.06, Math.abs(y + 0.06) - 0.06, limit), u, 0.2, 0.4, 0.2)
  put(Math.max(cell + 0.02, -y - 0.74, y + 0.68), stuff.dark)
  // 中央の柱型と、天井を受ける弓形
  trim(Math.max(ax - 0.16, y - 0.08, -y - 0.3, z - 2.5), x, z, 0.45, 0.35)
  trim(Math.max(ax - 0.24, y - 0.16, -y - 0.3, Math.abs(z - 2.5) - 0.09), x, 0.2)
  trim(Math.max(limit, y - 0.1, -y - 0.3, Math.abs(z - 2.86) - 0.12), x, 0.2)
  trim(Math.max(limit, y - 0.08, -y - 0.3, z - 0.16), x, 0.2)
  const base = -0.28
  if (Math.abs(u) < 1.2 && y < 0.5) {
    if (id === 0 || id === 5) {
      // 布に巻かれた者
      const q = x < 0 ? x + 0.93 : x - 0.93
      put(
        Math.min(
          egg(q, y + 0.4, w - base - 0.13, 0.62, 0.19, 0.14),
          egg(q + 0.62, y + 0.4, w - base - 0.13, 0.14, 0.13, 0.13),
        ) + (Math.abs(fract(q / 0.25) - 0.5) > 0.4 ? 0.03 : 0),
        stuff.linen,
      )
    } else if (id === 3 || id === 4) {
      // 積んだ頭骨
      for (let i = 0; i < 7; i++) {
        const cx = -0.54 + (i % 4) * 0.35 + (i > 3 ? 0.17 : 0),
          cz = base + 0.13 + (i > 3 ? 0.22 : 0)
        const s = egg(u - cx, y + 0.34 + 0.08 * chance(i, id, 3), w - cz, 0.14, 0.16, 0.14),
          eye = Math.hypot(Math.abs(u - cx) - 0.05, y + 0.18, w - cz + 0.01) - 0.045
        put(Math.max(s, -eye), stuff.bone, 0, 1)
      }
    } else if (id === 1) {
      // 口を開けた棺
      const b = box(u, y + 0.42, w - base - 0.15, 0.64, 0.24, 0.15)
      put(Math.max(b, -box(u, y + 0.42, w - base - 0.25, 0.58, 0.18, 0.18)), stuff.plank, u, w, 0.4)
      put(
        rod(u, y, w, [-0.5, -0.1, base + 0.04], [0.55, 0.02, base + 0.4], 0.05),
        stuff.plank,
        u,
        w,
        0.7,
      )
      put(
        rod(u, y, w, [0.1, -0.35, base + 0.28], [0.35, 0.03, base + 0.18], 0.035),
        stuff.bone,
        0,
        1,
      )
    }
  }
  for (const [e, h] of [
    [-0.12, 0.1],
    [0.02, 0.16],
    [0.13, 0.07],
  ] as const) {
    put(tube(x - e, y - 0.02, z - 2.6 - h, 0.04, h), stuff.wax)
    if (h > 0.08) put(egg(x - e, y - 0.02, z - 2.66 - h * 2, 0.04, 0.04, 0.08), stuff.fire)
  }
}

export const sanctum: Parts = {
  cathedralHallA: section('A', front, 101, {
    solids: [
      { x: -3.85, y: 3, w: 5.3, d: 0.95, z0: 0, z1: 7.5 },
      { x: 3.85, y: 3, w: 5.3, d: 0.95, z0: 0, z1: 7.5 },
      { x: 0, y: 3, w: 2.4, d: 0.95, z0: 2.7, z1: 9.6 },
      ...[-2.05, 2.05].map((x) => ({ x, y: 3.85, w: 1.2, d: 0.8, z0: 0, z1: 4 })),
    ],
    gaps: [{ kind: 'gate', x: 0, y: 3, z: 0.09, w: 2.4, h: 2.6, turn: Math.PI / 2 }],
    glows: [{ x: 0, y: 3.6, z: 8, kind: 'window', power: 0.6, reach: 5 }],
  }),
  cathedralHallB: section(
    'B',
    (x, y, z) => {
      heap(x, y, z)
      tomb(x, y, z)
    },
    102,
    {
      solids: [
        { x: -1.4, y: 0.4, w: 2.4, d: 2.1, z0: 0, z1: 0.8, look: false },
        { x: 4.9, y: 0, w: 1.2, d: 2.3, z0: 0, z1: 1, look: false },
      ],
    },
  ),
  cathedralHallC: section('C', choir, 103, {
    solids: [
      { x: 0, y: rear - 0.25, w: 13, d: 0.5, z0: 0, z1: 9 },
      { x: 0, y: -2.15, w: 2.5, d: 1.1, z0: 0, z1: 1.4, look: false },
    ],
    floors: [
      { x: 0, y: -1.78, w: 5.4, d: 2.66, z: 0.25, stuff: 'stone' },
      { x: 0, y: -2.03, w: 5.4, d: 2.16, z: 0.45, stuff: 'stone' },
    ],
    gaps: [{ kind: 'hatch', x: 4.75, y: 0.3, z: 0.12, w: 1.2, h: 1.9, turn: Math.PI / 2 }],
    glows: altarGlow,
  }),
  cloister: {
    lo: [-2, -1.75, -0.6],
    hi: [2, 2.1, 5.4],
    form: wrap((x, y, z) => {
      cloister(x, y, z)
      if (z < 0.2)
        lay(Math.max(Math.abs(x) - 2, Math.abs(y) - 1.7, z + 0.01), x + 20, z + 4.2, 136, 0.42, 0.8)
    }),
    growth: { ivy: 0.12, moss: 0.42, seed: 104 },
    solids: [
      { x: 0, y: -1.4, w: 4, d: 0.75, z0: 0, z1: 0.6 },
      { x: 0, y: -1.5, w: 4, d: 0.4, z0: 0, z1: 4.2 },
      { x: 1, y: 1.4, w: 2, d: 0.5, z0: 0, z1: 0.66, look: false },
      ...[-1.95, 0, 1.95].map((x) => ({
        x,
        y: 1.4,
        w: x ? 0.14 : 0.3,
        d: 0.5,
        z0: 0,
        z1: 3.4,
        look: false,
      })),
    ],
    floors: [{ x: 0, y: 0, w: 4.04, d: 3.2, z: 0.1, stuff: 'stone' }],
  },
  crypt: {
    lo: [-2, -1, -0.1],
    hi: [2, 0.3, 3.1],
    form: wrap(crypt),
    growth: { moss: 0.2, seed: 105 },
    solids: [{ x: 0, y: -0.5, w: 4, d: 1.05, z0: 0, z1: 3 }],
    glows: [{ x: 0, y: 0.1, z: 2.8, kind: 'candle', power: 0.6, reach: 4, flame: 0 }],
  },
}
