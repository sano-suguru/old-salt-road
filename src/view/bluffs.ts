import type { Game, Prop } from '../game/model'
import { nearby } from '../world/space'
import { tone, type Paint } from './paint'
import { mat, noise } from './palette'

// 傾斜した地層を二つの三角形に分ける。端の二点は同じ位置に集めてもよい。
type Corner = [number, number, number]
function slab(p: Paint, a: Corner, b: Corner, c: Corner, d: Corner, color: number) {
  p.quad(
    ...a,
    b[0] - a[0],
    b[1] - a[1],
    b[2] - a[2],
    c[0] - a[0],
    c[1] - a[1],
    c[2] - a[2],
    color,
    mat.plaster,
    0.43,
    Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) * 0.16,
  )
  p.data.set(d, p.count * 28 - 7)
}

export function bluff(p: Paint, g: Game, b: Prop, cut: boolean) {
  const horizontal = b.id.startsWith('bluff-x-')
  const { name } = b
  const axis = horizontal ? b.x : b.y,
    radius = (horizontal ? b.w : b.h) / 2,
    n = horizontal ? b.y : b.x,
    half = (horizontal ? b.h : b.w) / 2
  const elevation = cut ? 0.48 : b.stage! / 100
  const copper = name === '緑青の崖',
    red = name === '赤い川崖',
    lime = name === '白い断崖',
    moss = name === '苔の岩棚',
    wet = name === '葦の岸'
  const rock = copper
    ? 0x93695a
    : red
      ? 0x964a32
      : lime
        ? 0xa19e96
        : moss
          ? 0x716f63
          : wet
            ? 0x876947
            : 0x947d5e
  const cap = copper ? 0x977667 : lime ? 0xa39f91 : moss ? 0x5a743d : wet ? 0x7c873e : 0x8d9747
  const vein = copper ? 0x56967d : lime ? 0xd7ceb9 : red ? 0xe08949 : 0xb18d5b
  const prefix = b.id.slice(0, b.id.lastIndexOf('-') + 1)
  const adjoining = nearby(g, b, radius + 0.1).filter((q) => q !== b && q.id.startsWith(prefix))
  const N = Math.max(3, Math.ceil(1.24 * radius))
  const point = (u: number, v: number, z: number): Corner => (horizontal ? [u, v, z] : [v, u, z])
  const key = Number(prefix.split('-')[2])
  // 端点を隣の断面と共有する。岩壁は平面状にせず節理に沿って折る。
  const section = (j: number) => {
    const edge = j === 0 ? -1 : j === N ? 1 : 0
    const u = axis - radius + (2 * radius * j) / N
    const rand = (t: number) => noise(u * 101, key * 149 + t)
    const other = edge
      ? adjoining.find(
          (q) => (horizontal ? q.x : q.y) - (edge * (horizontal ? q.w : q.h)) / 2 === u,
        )
      : undefined
    const center = other ? (n + (horizontal ? other.y : other.x)) / 2 : n
    const depth = other ? (half + (horizontal ? other.h : other.w) / 2) / 2 : half
    const end = edge && !other
    const level = cut
      ? elevation
      : end
        ? 0.68 * elevation
        : other
          ? (elevation + other.stage! / 100) / 2
          : elevation
    const along = (k: number) => (end ? u - edge * radius * 0.51 * k * k : u)
    const peak = point(
      along(1),
      center + (rand(1) - 0.5) * depth * 0.75,
      level * (0.91 + rand(2) * 0.13),
    )
    const side = (sign: number) => {
      const k = (t: number) => rand(9 * t + sign)
      const f = (d: number, h: number) => point(along(h), center + depth * sign * d, h * level)
      const seam = 0.31 + k(4) * 0.22
      const crown = (lime || copper ? 0.72 : 0.89) + k(7) * 0.09
      const angle = end ? 0.71 : 0.95
      return [
        point(u, n + sign * half, -0.16),
        point(u, n + sign * (half + 0.19 - 0.3 * k(1)), level * (0.14 + k(2) * 0.12)),
        f(0.96 - 0.12 * k(3), seam),
        f(0.94 - 0.11 * k(3), seam + 0.018 + 0.056 * k(5)),
        f(0.92 - 0.17 * k(6), 0.62 + k(7) * 0.09),
        f(angle * (0.49 + 0.38 * k(8)), crown),
        peak,
      ]
    }
    return { left: side(-1), right: side(1), rand }
  }
  let prev = section(0)
  for (let j = 1; j <= N; j++) {
    const next = section(j)
    for (const side of ['left', 'right'] as const) {
      const u = prev[side],
        v = next[side]
      const sign = side === 'left' ? -1 : 1
      const sun = sign * (horizontal ? 0.13 : -0.22)
      const rand = (t: number) => prev.rand(t * 11 + sign)
      const mineral = (copper || red || lime) && rand(2) > 0.24
      const colors = [
        tone(rock, 0.57),
        tone(rock, 0.84),
        mineral ? (copper && rand(3) > 0.47 ? 0xe2ac5b : vein) : tone(rock, 0.68),
        rock,
        !lime && !copper && rand(6) > 0.48 ? cap : rock,
        cap,
      ]
      for (let k = 0; k < 6; k++) {
        const c = colors[k]!
        const light = k === 5 ? 0.85 + rand(k + 7) * 0.46 : 0.85 + sun + rand(k + 7) * 0.27
        slab(p, u[k]!, v[k]!, u[k + 1]!, v[k + 1]!, tone(c, light))
        const end = j === 1 ? u : j === N ? v : null
        if (end && sign > 0) {
          const lo = j === 1 ? prev.left : next.left
          slab(p, lo[k]!, end[k]!, lo[k + 1]!, end[k + 1]!, tone(c, 0.69 + rand(k + 3) * 0.31))
        }
      }
      if (cut) continue
      const foot = u[0]!,
        crest = u[5]!,
        r = rand(15)
      // 崖錐の崩れと斜面から垂れる根。岸では穂が続き、林では灌木が根を張る。
      for (let d = 0; d < 3; d++) {
        const size = 0.14 + rand(19 + d) * 0.74
        const angle = rand(28 + d) * 3
        const shift = size * 0.37 + d * 0.33
        const dx = horizontal ? 0.42 * d : sign * shift,
          dy = horizontal ? sign * shift : 0.42 * d
        p.box(
          foot[0] + dx,
          foot[1] + dy,
          -0.115,
          size,
          size * 0.68,
          0.1 + size * 0.68,
          tone(rock, 0.69 + r * 0.41),
          mat.plaster,
          angle,
        )
      }
      if (r > 0.69 && (copper || lime)) {
        const [x, y, z] = crest
        p.box(
          x,
          y,
          z - 0.29,
          0.61 + r,
          r,
          0.26 + rand(31) * 0.72,
          tone(rock, 1.27),
          mat.plaster,
          rand(27) * 3,
        )
        p.box(
          x + 0.37,
          y + 0.27,
          z - 0.47,
          0.56,
          0.88,
          0.47 + r * 0.23,
          tone(rock, 0.9),
          mat.plaster,
          r,
        )
      }
      if (!copper && !lime && r > 0.22) {
        const [x, y, z] = crest
        if (moss || r > 0.69) {
          const leaf = moss ? 0x3d5e30 : wet ? 0x77802c : 0x808337
          p.sprite(x, y, z - 0.39, 1.45 + r, 0.87 + r, tone(leaf, 0.7 + r * 0.3), mat.leaf)
          p.sprite(x + 0.18, y + 0.24, z + 0.04, 0.73 + r, 0.54 + r, tone(leaf, 1.26), mat.leaf)
        }
        p.sprite(x, y, z - 0.25, 1.54 + 0.4 * r, 0.8 + r * 0.9, tone(cap, 1.23), mat.grass, 0.125)
        if (r > 0.55) {
          const [a, targetY, h] = v[4]!
          p.rod(x, y, z, a - x, targetY - y, h - z, 0.12, moss ? 0x604232 : cap)
        }
      }
    }
    prev = next
  }
}
