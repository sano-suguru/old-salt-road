import type { Look } from '../art/tones.ts'
import { look } from '../art/tones.ts'
import { clamp, mix, type Spot } from '../core/math.ts'
import { curved } from './land.ts'
import { kinds, soil, type Soil } from './soil.ts'
import type { Hole, Wall } from './turf.ts'

// 地下。部屋と通路をつないだ平面を、地上と同じ座標の下に置く。
export type Chamber = {
  name?: string
  x: number
  y: number
  // 四角い部屋は w と d、丸い部屋は w と d を直径として round を付ける。
  w: number
  d: number
  z: number
  turn?: number
  round?: boolean
  floor?: Soil
  wall?: Wall
}
type Gallery = {
  // 折れ線の各点の高さを z に並べる。省くと z0 から z1 へ均等に下る。
  path: readonly Spot[]
  wide: number
  z0: number
  z1: number
  floor?: Soil
  wall?: Wall
}
export type CavePlan = {
  id: string
  name: string
  region: string
  look: Look
  wall: Wall
  floor: Soil
  tall?: number
  chambers: readonly Chamber[]
  galleries: readonly Gallery[]
  // 床に重ねる材。
  patches?: readonly { x: number; y: number; r: number; what: Soil }[]
  // deep を付けると、水面は床に沿って傾き、その深さで流れる。
  water?: readonly {
    x: number
    y: number
    r: number
    level: number
    deep?: number
    name?: string
  }[]
}
type Leg = Gallery & {
  points: Spot[]
  along: number[]
  long: number
  x0: number
  x1: number
  y0: number
  y1: number
}
const blend = 0.8
export class Cave implements Hole {
  readonly plan: CavePlan
  readonly layer: number
  readonly look: number
  readonly wall: Wall
  readonly tall: number
  readonly box: readonly [number, number, number, number]
  private legs: Leg[]
  // 同じ地点で続けて調べる床と壁は、同じ計算結果を使う。変動する水位は含めない。
  private found = {
    x: NaN,
    y: NaN,
    d: 0,
    second: 0,
    z: undefined as number | undefined,
    floor: 'rock' as Soil,
    wall: 'rock' as Wall,
    room: '',
  }
  constructor(plan: CavePlan, layer: number) {
    this.plan = plan
    this.layer = layer
    this.look = look[plan.look]
    this.wall = plan.wall
    this.tall = plan.tall ?? 2.4
    this.legs = plan.galleries.map((g) => {
      const points = curved(g.path, 1.5),
        along = [0]
      for (let i = 1; i < points.length; i++)
        along.push(
          along[i - 1]! +
            Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y),
        )
      const xs = points.map((p) => p.x),
        ys = points.map((p) => p.y)
      return {
        ...g,
        points,
        along,
        long: along.at(-1)!,
        x0: Math.min(...xs) - g.wide / 2,
        x1: Math.max(...xs) + g.wide / 2,
        y0: Math.min(...ys) - g.wide / 2,
        y1: Math.max(...ys) + g.wide / 2,
      }
    })
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9
    const add = (x: number, y: number, r: number) => {
      x0 = Math.min(x0, x - r)
      y0 = Math.min(y0, y - r)
      x1 = Math.max(x1, x + r)
      y1 = Math.max(y1, y + r)
    }
    for (const c of plan.chambers) add(c.x, c.y, Math.hypot(c.w, c.d) / 2)
    for (const l of this.legs) for (const p of l.points) add(p.x, p.y, l.wide)
    this.box = [x0 - 4, y0 - 4, x1 + 4, y1 + 4]
  }
  // 岩までの符号付き距離（空いた所が負）と、その場所の床を求める。
  private probe(x: number, y: number) {
    const f = this.found
    if (f.x === x && f.y === y) return f
    let best = 1e9,
      second = 1e9,
      sum = 0,
      z = 0,
      top = -1
    f.floor = this.plan.floor
    f.wall = this.plan.wall
    f.room = ''
    const take = (
      d: number,
      height: number,
      floor: Soil | undefined,
      wall: Wall | undefined,
      room: string,
    ) => {
      if (d < best) {
        second = best
        best = d
        f.wall = wall ?? this.plan.wall
      } else if (d < second) second = d
      // 床の高さは、近い空洞どうしをなだらかにつなぐ。
      const near = clamp(blend - d, 0, 1.6)
      if (near > 0) {
        sum += near
        z += height * near
        if (near > top) {
          top = near
          f.floor = floor ?? this.plan.floor
          f.room = room
        }
      }
    }
    for (const c of this.plan.chambers) {
      const a = Math.cos(c.turn ?? 0),
        b = Math.sin(c.turn ?? 0),
        u = (x - c.x) * a + (y - c.y) * b,
        v = (y - c.y) * a - (x - c.x) * b
      const d = c.round
        ? (Math.hypot(u / (c.w / 2), v / (c.d / 2)) - 1) * Math.min(c.w, c.d) * 0.5
        : Math.max(Math.abs(u) - c.w / 2, Math.abs(v) - c.d / 2)
      take(d, c.z, c.floor, c.wall, c.name ?? '')
    }
    for (const l of this.legs) {
      // 最も近い壁にも床の補間にも届かない通路は、線分まで調べなくてよい。
      // 丸め誤差を見込んで 1 cm 広げる。
      const pad = Math.max(best, blend) + 0.01
      const bound = Math.max(l.x0 - x, x - l.x1, l.y0 - y, y - l.y1)
      if (bound > pad) {
        second = Math.min(second, bound)
        continue
      }
      let near = 1e18,
        s = 0
      for (let i = 0; i < l.points.length - 1; i++) {
        const p = l.points[i]!,
          q = l.points[i + 1]!,
          ux = q.x - p.x,
          uy = q.y - p.y
        const k = clamp(((x - p.x) * ux + (y - p.y) * uy) / Math.max(1e-6, ux * ux + uy * uy))
        const e = (x - p.x - ux * k) ** 2 + (y - p.y - uy * k) ** 2
        if (e < near) {
          near = e
          s = mix(l.along[i]!, l.along[i + 1]!, k)
        }
      }
      take(Math.sqrt(near) - l.wide / 2, mix(l.z0, l.z1, s / l.long), l.floor, l.wall, '')
    }
    f.x = x
    f.y = y
    f.d = best
    f.second = second
    f.z = sum ? z / sum : undefined
    return f
  }
  private deep(x: number, y: number) {
    // 近い空洞ほど強く寄せて、なだらかにつなぐ。段があると、岩の中に切り口の筋が見える。
    let sum = 0,
      z = 0
    const add = (d: number, height: number) => {
      const w = Math.max(d, 0.3) ** -4
      sum += w
      z += height * w
    }
    for (const c of this.plan.chambers)
      add(Math.hypot(x - c.x, y - c.y) - Math.max(c.w, c.d) / 2, c.z)
    for (const l of this.legs)
      for (let i = 0; i < l.points.length; i += 2) {
        const p = l.points[i]!
        add(Math.hypot(x - p.x, y - p.y) - l.wide / 2, mix(l.z0, l.z1, l.along[i]! / l.long))
      }
    return z / sum
  }
  open = (x: number, y: number) => this.probe(x, y).d
  // 1 m進むと各壁までの距離は最大1 m変わる。次の候補との差の半分までは最寄りの壁が変わらない。
  wallRange = (x: number, y: number) => {
    const f = this.probe(x, y)
    return (f.second - f.d) / 2
  }
  height = (x: number, y: number) => (this.probe(x, y).z ??= this.deep(x, y))
  room = (x: number, y: number) => this.probe(x, y).room
  wallAt = (x: number, y: number) => this.probe(x, y).wall
  soil(x: number, y: number) {
    for (const p of this.plan.patches ?? [])
      if (Math.hypot(x - p.x, y - p.y) < p.r) return soil[p.what]
    return soil[this.probe(x, y).floor]
  }
  water(x: number, y: number, levels: Readonly<Record<string, number>>) {
    let stream = -99
    for (const p of this.plan.water ?? []) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d >= p.r + (p.deep ? 1.5 : 0)) continue
      if (!p.deep) return (p.name ? levels[p.name] : undefined) ?? p.level
      // 流れの端は少しずつ浅くする。急に終わると、地面の升の形が見える。
      stream = Math.max(stream, Math.min(p.deep, (p.r - d) * 0.6))
    }
    return stream > -99 ? this.height(x, y) + stream : -99
  }
  paint = (x: number, y: number, w: Float32Array) => {
    w[soil[this.probe(x, y).floor]] = 1
    for (const p of this.plan.patches ?? []) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d < p.r + 1) w[soil[p.what]]! += 1.6 * clamp(p.r + 0.5 - d)
    }
  }
}
export { kinds }
