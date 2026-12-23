import type { Game, Prop } from '../game/model'
import { nearby } from '../world/space'
import { tone, type Paint, tau } from './paint'
import { mat, noise } from './palette'

type Corner = [number, number, number]
export function slab(
  p: Paint,
  a: Corner,
  b: Corner,
  c: Corner,
  d: Corner,
  color: number,
  lo = 0,
  hi = 0,
  material: number = mat.outcrop,
) {
  p.quad(
    a[0],
    a[1],
    a[2],
    b[0] - a[0],
    b[1] - a[1],
    b[2] - a[2],
    c[0] - a[0],
    c[1] - a[1],
    c[2] - a[2],
    color,
    material,
    0,
  )
  const i = p.count * 28
  p.data[i - 7] = d[0]
  p.data[i - 6] = d[1]
  p.data[i - 5] = d[2]
  if (!lo && !hi) return
  // 岩肌の模様は世界座標で引く。空いたU成分に各頂点での鉱脈の濃さを渡す。
  p.data[i - 23] = lo
  p.data[i - 16] = lo
  p.data[i - 9] = hi
  p.data[i - 2] = hi
}

// 割れ落ちた一片。低い側を地面に埋め、高い割れ口に光を残す。
export function flake(
  p: Paint,
  x: number,
  y: number,
  z: number,
  size: number,
  r: number,
  color: number,
  limit = Infinity,
) {
  // 読みやすいように下げた岩棚の上へ、割れ口だけが飛び出さないようにする。
  const left = size * (0.11 + 0.39 * r)
  const right = size * (0.54 - 0.35 * r)
  z = Math.min(z, limit - Math.max(left, right))
  const dx = (r - 0.5) * size
  const a: Corner = [x - size * 0.62, y + dx, z - 0.16]
  const b: Corner = [x - dx * 0.47, y - size * 0.43, z - 0.12]
  const c: Corner = [x + size * 0.51, y - dx, z - 0.14]
  const d: Corner = [x + dx * 0.7, y + size * 0.41, z - 0.12]
  const u: Corner = [x - 0.38 * size, y + dx * 0.5, z + left]
  const v: Corner = [x + 0.24 * size, y - dx * 0.68, z + right]
  slab(p, a, b, u, v, tone(color, 0.84))
  slab(p, b, c, v, v, tone(color, 0.63))
  slab(p, c, d, v, u, tone(color, 0.74))
  slab(p, d, a, u, u, tone(color, 1.08))
}

// 低木の奥は濃く、日を受ける芽は明るく。葉の向きを岩肌に固定する。
function shrub(p: Paint, foot: Corner, w: number, h: number, leaf: number) {
  const [x, y, z] = foot
  const shade = tone(leaf, 0.73),
    green = tone(leaf, 1.05),
    tip = tone(leaf, 1.26)
  p.quad(x - w, y, z + h, 2 * w, 0.19, 0.07, 0, -0.15, -h - 0.23, shade, mat.leaf)
  p.quad(x + 0.11, y - w * 0.74, z + h, 0.17, 1.41 * w, -0.06, -0.14, 0, -h - 0.12, green, mat.leaf)
  p.quad(
    x - w * 0.81,
    y - 0.59 * w,
    z + h * 0.87,
    w * 1.62,
    0,
    0.09,
    0,
    w * 1.18,
    -0.13,
    tip,
    mat.leaf,
  )
}

// 露頭は不動。標高を加える手前の岩肌を近場だけ蓄え、回転や風での作り直しを避ける。
// 人物の手前で下げた区画は別枠。斜めに削る両隣と省略描画の遠景は都度組み直す。
type Profiles = Map<Prop, Pick<Paint, 'count' | 'data'>>
const ledges = new WeakMap<Game, Profiles>()
const lowered = new WeakMap<Game, Profiles>()
export function bluff(p: Paint, g: Game, b: Prop, cut: boolean, hidden?: ReadonlySet<string>) {
  const horizontal = b.id.startsWith('bluff-x-')
  const { name } = b
  const axis = horizontal ? b.x : b.y,
    radius = (horizontal ? b.w : b.h) / 2,
    n = horizontal ? b.y : b.x,
    half = (horizontal ? b.h : b.w) / 2
  const copper = name === '緑青の崖',
    red = name === '赤い川崖',
    lime = name === '白い断崖',
    moss = name === '苔の岩棚',
    wet = name === '葦の岸'
  const rock = copper
    ? 0x896454
    : red
      ? 0x994e37
      : lime
        ? 0x98978e
        : moss
          ? 0x706e5b
          : wet
            ? 0x876947
            : 0x947d5e
  const cap = copper ? 0x997962 : lime ? 0xa19c8a : moss ? 0x484636 : wet ? 0x595441 : 0x645e49
  const leaf = moss ? 0x325735 : wet ? 0x544e39 : lime ? 0x585244 : 0x514b3c
  const prefix = b.id.slice(0, b.id.lastIndexOf('-') + 1)
  const key = Number(prefix.split('-')[2])
  const adjoining = nearby(g, b, radius + 0.1).filter((q) => q !== b && q.id.startsWith(prefix))
  const adjoiningEnd = (s: number) =>
    adjoining.find(
      (q) => (horizontal ? q.x : q.y) - (s * (horizontal ? q.w : q.h)) / 2 === axis + s * radius,
    )
  const first = adjoiningEnd(-1),
    last = adjoiningEnd(1)
  const leftCut = first && hidden?.has(first.id),
    rightCut = last && hidden?.has(last.id)
  const N = Math.max(3, Math.ceil(1.24 * radius))
  const point = (u: number, v: number, z: number): Corner => (horizontal ? [u, v, z] : [v, u, z])
  const dry = copper || lime
  const far = p.simple && p.k <= 20 && !cut
  const keep = cut || (!leftCut && !rightCut && !far)
  const profiles = cut ? lowered : ledges
  const cache = profiles.get(g)
  const saved = keep && cache?.get(b)
  if (saved) {
    p.append(saved)
    return
  }
  const start = p.count
  const section = (j: number) => {
    const edge = j === 0 ? -1 : j === N ? 1 : 0
    const neighbor = edge < 0 ? first : edge > 0 ? last : undefined
    const end = edge && !neighbor
    const u = axis - radius + (2 * radius * j) / N
    const rand = (t: number) => noise(u * 101, key * 149 + t)
    // 端点を隣と共有。人物の手前では両隣の縁も斜めに削り、切り口を閉じる。
    const center = neighbor ? (n + (horizontal ? neighbor.y : neighbor.x)) / 2 : n
    const depth = neighbor ? (half + (horizontal ? neighbor.h : neighbor.w) / 2) / 2 : half
    const base = neighbor ? (b.stage! + neighbor.stage!) / 200 : b.stage! / 100
    const blend = cut ? 0 : Math.min(1, (leftCut ? j : N) * 0.4, (rightCut ? N - j : N) * 0.4)
    const profile = 0.37 + rand(21) * 0.18
    const level = profile + (base - profile) * blend * (end ? 0.74 : 1)
    const recess = end ? Math.min(0.84 * radius, 2.4) * (1.15 - rand(9) * 0.44) : 0
    const peak = point(
      u - edge * recess,
      center + (rand(1) - 0.5) * depth * 0.57,
      level * (0.84 + rand(2) * 0.19),
    )
    const side = (sign: number) => {
      const k = (t: number) => rand(9 * t + sign)
      const seam = 0.31 + k(4) * 0.17
      const leach = 0.018 + 0.08 * k(5)
      const lean = -edge * recess * (0.59 + 0.38 * k(10)) + (edge ? 0 : k(11) - 0.5) * 0.8
      const f = (d: number, h: number) => point(u + lean * h, center + depth * sign * d, h * level)
      return [
        point(u - (end ? edge * 0.36 : 0), n + sign * half, -0.19),
        point(
          u - (end ? edge * 0.59 : 0),
          n + sign * (half + 0.2 - 0.38 * k(1)),
          level * (0.14 + k(2) * 0.09),
        ),
        f(0.97 - 0.13 * k(3), seam),
        f(0.91 - 0.11 * k(3), seam + leach),
        f(0.96 - 0.21 * k(6), 0.59 + k(7) * 0.12),
        f((end ? 0.68 : 0.94) * (0.44 + 0.46 * k(8)), (dry ? 0.67 : 0.81) + k(7) * 0.17),
        peak,
      ]
    }
    return { left: side(-1), right: side(1), rand, edge, end, u, blend }
  }
  function chips(foot: Corner, r: number, dx: number, dy: number, rand: (i: number) => number) {
    if (r < 0.29 || far) return
    const [x, y] = foot
    const scale = 0.37 + r * r * 0.89
    const color = tone(rock, 0.68 + rand(2) * 0.58)
    flake(p, x + dx * scale * 0.36, y + dy * scale * 0.36, 0.027, scale, rand(17), color)
    const count = r > 0.8 ? 4 : 1
    for (let i = 0; i < count; i++) {
      const offset = rand(42 + i) - 0.5,
        dist = 0.23 + rand(66 + i) * 1.12
      const s = scale * (0.13 + rand(26 + i) * 0.49)
      const shardX = x + dx * dist + dy * offset,
        shardY = y + dy * dist - dx * offset
      if (s > 0.31) flake(p, shardX, shardY, 0, s, rand(12 + i), tone(color, 1.16))
      else p.quad(shardX, shardY, 0.027, s, 0, 0.018, -s * 0.45, s * 0.57, 0, color)
    }
  }
  // 山の端は両肩を一枚でふさがず、割れた先端から傾いた稜線を何本か立ち上げる。
  const close = (s: ReturnType<typeof section>) => {
    if (!s.edge) return
    const count = s.end ? Math.max(3, Math.round(half * 1.4)) : 1
    let prev = s.left
    for (let j = 1; j <= count; j++) {
      const rand = (k: number) => s.rand(k + j * 137)
      const f = j / count
      const next =
        j === count
          ? s.right
          : s.left.map((a, k) => {
              if (k === 6) return a
              const c = s.right[k]!,
                h = k / 6
              const q = point(
                s.edge * ((rand(k) - 0.2) * 0.72 - (0.42 + rand(7)) * 1.05 * h),
                (rand(8) - 0.5) * 0.79 * h,
                (rand(k + 17) - 0.4) * 0.53 * h * s.blend,
              )
              return [
                a[0] + f * (c[0] - a[0]) + q[0],
                a[1] + f * (c[1] - a[1]) + q[1],
                a[2] + f * (c[2] - a[2]) + q[2],
              ] as Corner
            })
      for (let k = 0; k < (s.end ? 6 : 2); k++) {
        const color = k === 5 ? cap : rock
        slab(
          p,
          prev[k]!,
          next[k]!,
          prev[k + 1]!,
          next[k + 1]!,
          tone(color, 0.53 + 0.37 * rand(k + 23) + k * 0.057),
        )
      }
      if (s.end && cut) {
        // 崖の端は長い直線にせず、ずれた板石の先だけを草から覗かせる。
        const a = next[1]!
        const t = rand(33)
        flake(
          p,
          a[0],
          a[1],
          0.04,
          0.62 + t * 0.44,
          rand(13),
          tone(rock, 0.8 + rand(19) * 0.46),
          0.58,
        )
      } else if (s.end)
        chips(next[0]!, rand(49), horizontal ? s.edge : 0, horizontal ? 0 : s.edge, rand)
      prev = next
    }
  }
  let prev = section(0)
  close(prev)
  for (let j = 1; j <= N; j++) {
    const next = section(j)
    for (const side of ['left', 'right'] as const) {
      const u = prev[side],
        v = next[side],
        sign = side === 'left' ? -1 : 1
      const sun = sign * (horizontal ? 0.15 : -0.19)
      const rand = (t: number) => prev.rand(t * 11 + sign)
      const dusty = noise(Math.floor(prev.u / 4), key * 5 + sign)
      const stain = rand(3)
      const lichen = dusty > 0.72 && rand(6) > 0.18
      const ore = copper ? (dusty < 0.46 ? 0.57 + stain * 0.79 : -(0.23 + stain * 0.86)) : 0
      const low = ore * (0.47 + rand(22) * 0.44)
      const wetBase = red || wet || moss
      const colors = [
        tone(rock, wetBase ? 0.45 : 0.64),
        tone(rock, 0.78),
        tone(rock, 0.56 + rand(2) * 0.36),
        rock,
        lichen && !dry ? leaf : rock,
        cut
          ? rand(133) > 0.83
            ? tone(cap, 1.05)
            : tone(rock, 0.89 + rand(72) * 0.38)
          : tone(cap, 0.59 + (0.41 * (prev.blend + next.blend)) / 2),
      ]
      for (let k = 0; k < 6; k++) {
        const light = k === 5 ? 0.98 + rand(k + 7) * 0.23 : 0.84 + sun + rand(k + 7) * 0.31
        slab(
          p,
          u[k]!,
          v[k]!,
          u[k + 1]!,
          v[k + 1]!,
          tone(colors[k]!, light),
          k === 2 ? low : k === 3 ? ore : 0,
          k === 1 ? low : k === 2 ? ore : 0,
          k >= 4 && (cut || prev.blend + next.blend < 1.1) ? mat.scree : mat.outcrop,
        )
      }
      if (far) continue
      if (cut) {
        // 切り下げた縁にも破砕面を残し、歩ける坂との区別をつける。
        const [x, y, z] = u[4]!
        flake(
          p,
          x,
          y,
          z - 0.13,
          0.39 + stain * 0.34,
          rand(11),
          tone(rock, 0.97 + rand(5) * 0.49),
          0.58,
        )
        const foot = u[1]!
        const width = 0.55 + rand(86) * 0.46
        if (stain > 0.36)
          flake(p, foot[0], foot[1], 0.04, width, rand(81), tone(rock, 0.78 + stain * 0.38), 0.58)
        const front = u[5]!,
          back = u[6]!
        const dx = back[0] - front[0],
          dy = back[1] - front[1]
        const count = Math.max(1, Math.round(half * 0.78))
        for (let piece = 0; piece < count; piece++) {
          const t = (piece + rand(73 + piece) * 0.75) / count
          const r = rand(95 + piece)
          if (r > 0.38) {
            const gain = rand(156 + piece)
            const size = 0.56 + r * 0.53
            const top = 0.48 + 0.103 * rand(233 + piece)
            flake(
              p,
              front[0] + dx * t,
              front[1] + dy * t,
              0.39,
              size,
              gain,
              tone(rock, 0.95 + rand(271 + piece) * 0.51),
              top,
            )
          }
        }
        continue
      }
      const dx = horizontal ? 0 : sign,
        dy = horizontal ? sign : 0
      chips(u[0]!, rand(15), dx, dy, rand)
      if (prev.blend < 0.7) continue
      const [x, y, z] = u[5]!
      const r = rand(16)
      if ((lichen && r > 0.37) || (!dry && dusty < 0.43 && r > 0.58)) {
        // 湿った割れ目に寄り添って生え、日向へ小枝を伸ばす。葉面の向きも岩肌に固定。
        const w = (0.48 + rand(31) * 0.94) * (moss ? 1.39 : 1)
        const h = (0.49 + 0.48 * r) * w
        shrub(p, u[5]!, w, h, leaf)
        if (wetBase && r > 0.63) {
          const [tx, ty, tz] = v[4]!
          p.quad(x, y, z, 0.1 * dx, 0.1 * dy, 0.03, tx - x, ty - y, tz - z, moss ? 0x604232 : cap)
        }
      } else if (r < 0.26) {
        p.quad(
          x - 0.57,
          y,
          z + 0.63,
          1.16,
          0,
          0,
          0,
          0.29,
          -0.75,
          tone(leaf, 1.39),
          mat.grass,
          0.125,
          0.125,
        )
      } else if (r > 0.53) {
        flake(p, x, y, z - 0.08, 0.81 + r * rand(32), rand(4), tone(rock, 1.14))
      }
    }
    prev = next
  }
  close(prev)
  if (keep) {
    const nearbyLedges = cache ?? new Map<Prop, Pick<Paint, 'count' | 'data'>>()
    if (!cache) profiles.set(g, nearbyLedges)
    if (nearbyLedges.size >= (cut ? 8 : 72)) nearbyLedges.delete(nearbyLedges.keys().next().value!)
    nearbyLedges.set(b, { count: p.count - start, data: p.data.slice(start * 28, p.count * 28) })
  }
}

// 面取りした岩。角の数と割れ方を置き場所ごとに変える。
export function boulder(
  p: Paint,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  salt: number,
  squash = 0.8,
  color = 0x8f897c,
) {
  const n = radius < 0.3 ? 5 : 7,
    spin = noise(salt, x) * tau
  const ring = Array.from({ length: n }, (_, i) => {
    const a = spin + (i * tau) / n,
      d = radius * (0.82 + noise(i + salt, y) * 0.36),
      top = 0.42 + noise(x, i + salt) * 0.26,
      u = Math.cos(a) * d,
      v = Math.sin(a) * d * squash
    return {
      base: [x + u, y + v, z] as [number, number, number],
      rim: [x + u * 0.8, y + v * 0.8, z + height * top] as [number, number, number],
      peak: [x + u * 0.3, y + v * 0.3, z + height * (0.9 + noise(i, salt) * 0.12)] as [
        number,
        number,
        number,
      ],
    }
  })
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % n]!,
      c = tone(color, 0.74 + noise(i + salt * 3, x) * 0.42)
    slab(p, a.base, b.base, a.rim, b.rim, tone(c, 0.82), 0)
    slab(p, a.rim, b.rim, a.peak, b.peak, c, 0)
  }
  p.ground(x, y, z + height * 0.93, radius * 0.62, radius * squash * 0.62, color, mat.outcrop, spin)
}
