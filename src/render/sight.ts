import { clamp, wrap } from '../core/math.ts'
import type { Cave } from '../world/cave.ts'
import type { Box, Pos } from '../world/site.ts'
import type { Space } from '../world/space.ts'
import { H, W, project, tilt, type Camera } from './screen.ts'
import { bodyLimit, lampLimit, rays } from './shaders/common.ts'
import { Thicket } from './thicket.ts'

// 主人公に見える範囲と、灯りの届く範囲。表示だけに使い、敵の判定へは戻さない。
const row = rays * 4
// 光源から見た線分を、向きごとの距離の表に書き込む。
function segment(out: Float32Array, at: number, ax: number, ay: number, bx: number, by: number) {
  for (let f = 0; f < 4; f++) {
    const sign = f & 1 ? -1 : 1
    let x0 = (f < 2 ? ax : ay) * sign,
      y0 = f < 2 ? ay : ax,
      x1 = (f < 2 ? bx : by) * sign,
      y1 = f < 2 ? by : bx
    // 両端が同じ境界の外なら、この向きへは投影されない。
    if ((x0 < y0 && x1 < y1) || (x0 < -y0 && x1 < -y1) || (x0 < 0.02 && x1 < 0.02)) continue
    // |y| <= x の楔へ切り詰める。
    let t0 = 0,
      t1 = 1
    const dx = x1 - x0,
      dy = y1 - y0
    for (const [p, d] of [
      [x0 - y0, dx - dy],
      [x0 + y0, dx + dy],
      [x0 - 0.02, dx],
    ] as const) {
      if (Math.abs(d) < 1e-9) {
        if (p < 0) t0 = 2
      } else if (d > 0) t0 = Math.max(t0, -p / d)
      else t1 = Math.min(t1, -p / d)
    }
    if (t0 >= t1) continue
    ;[x0, y0, x1, y1] = [x0 + dx * t0, y0 + dy * t0, x0 + dx * t1, y0 + dy * t1]
    let s0 = y0 / x0,
      s1 = y1 / x1
    if (s0 > s1) {
      ;[s0, s1] = [s1, s0]
      ;[x0, y0, x1, y1] = [x1, y1, x0, y0]
    }
    const from = Math.max(0, Math.floor(((s0 + 1) * rays) / 2)),
      to = Math.min(rays - 1, Math.floor(((s1 + 1) * rays) / 2)),
      nx = y1 - y0,
      ny = x0 - x1,
      c = x0 * nx + y0 * ny
    const lo = Math.min(x0, x1),
      hi = Math.max(x0, x1)
    for (let i = from; i <= to; i++) {
      const s = ((i + 0.5) * 2) / rays - 1,
        q = nx + ny * s
      const d = Math.abs(q) < 1e-6 ? lo : clamp(c / q, lo, hi),
        k = at + f * rays + i
      if (d < out[k]!) out[k] = d
    }
  }
}
// 洞窟の壁の輪郭。一度だけ線分にしておく。
const outlines = new WeakMap<Cave, Map<number, number[]>>()
const patch = 8
function outline(cave: Cave) {
  let map = outlines.get(cave)
  if (map) return map
  outlines.set(cave, (map = new Map()))
  const [x0, y0, x1, y1] = cave.box,
    u = 0.5,
    n = Math.ceil((x1 - x0) / u),
    m = Math.ceil((y1 - y0) / u)
  let above = new Float32Array(n + 1)
  for (let j = 0; j <= m; j++) {
    const line = new Float32Array(n + 1)
    for (let i = 0; i <= n; i++) line[i] = cave.open(x0 + i * u, y0 + j * u) - 0.08
    if (j)
      for (let i = 0; i < n; i++) {
        const v = [above[i]!, above[i + 1]!, line[i + 1]!, line[i]!]
        const cut: number[] = []
        const spots = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ] as const
        for (let e = 0; e < 4; e++) {
          const a = v[e]!,
            b = v[(e + 1) & 3]!
          if (a > 0 === b > 0) continue
          const t = a / (a - b),
            p = spots[e]!,
            q = spots[(e + 1) & 3]!
          cut.push(
            x0 + (i + p[0] + (q[0] - p[0]) * t) * u,
            y0 + (j - 1 + p[1] + (q[1] - p[1]) * t) * u,
          )
        }
        if (cut.length < 4) continue
        const k = Math.floor(cut[0]! / patch) * 4096 + Math.floor(cut[1]! / patch)
        const list = map.get(k)
        if (list) list.push(...cut)
        else map.set(k, cut)
      }
    above = line
  }
  return map
}
// 立木の幹や柱。首を振れば向こうが見える太さなので、主人公の目は遮らない。家の壁は、窓の脇の細い所も残す。
const slender = (space: Space, b: Box) =>
  Math.max(b.hw, b.hd) < 0.45 &&
  Math.min(b.hw, b.hd) > Math.max(b.hw, b.hd) * 0.8 &&
  !space.site.items[b.item]?.house
export type Lamp = Pos & {
  hue: readonly [number, number, number]
  power: number
  reach: number
  // 日差しに負けて狭まる分を掛ける割合。遮る物の表は使い回すので、元の reach で調べておく。
  spread?: number
  // 光を通す高さの下限と上限。部屋の灯りを上下の階へ漏らさない。
  low?: number
  high?: number
  // 遮る物の表を使い回す目印。動く灯りは省く。
  key?: string
  // 一方だけを照らす灯り。向きと、光の半分の角度。遮りは level の高さで調べる。
  cone?: { turn: number; half: number; level: number }
}
export const chartCells = 128
const cell = 0.5
export const chartMetres = chartCells * cell
const sector = 32,
  side = sector / cell

// 光の届く球が画面に掛かるか。カメラは1コマ前の物なので、動いた分の余裕を持たせる。
export function touches(c: Camera, l: Lamp) {
  const p = project(c, l.x, l.y, l.z),
    r = (l.reach * (l.spread ?? 1) + 3) * c.k
  return Math.abs(p.x) < W / 2 + r && Math.abs(p.y) < H / 2 + r
}

export class Sight {
  readonly reach = new Float32Array(row * (lampLimit + 2)).fill(99)
  readonly lamps = new Float32Array(lampLimit * 4)
  readonly hues = new Float32Array(lampLimit * 4)
  readonly storeys = new Float32Array(lampLimit * 3)
  readonly cones = new Float32Array(lampLimit * 4)
  count = 0
  private keys: string[] = []
  // 書き換えた行。次に送る分だけを持つ。
  readonly changed = new Set<number>()
  private boxes: Box[] = []
  x = 0
  y = 0
  z = 0
  private level = 0
  facing = 0
  range = 14.5
  layer = 0
  readonly memory = new Uint8Array(chartCells * chartCells * 2)
  origin = { x: 0, y: 0 }
  fresh = true
  private charts = new Map<string, Uint8Array>()
  // 直前に書いた区画。
  private page: { x: number; y: number; map: Uint8Array } | undefined
  private place = ''
  private last = -1
  private stamped = -1
  private thicket = new Thicket()
  private glimpses = new Map<number, { value: number; time: number }>()

  private cast(space: Space, at: number, p: Pos, r: number, height: number, eye: boolean) {
    this.reach.fill(99, at, at + row)
    space.within(
      p.layer,
      p.x,
      p.y,
      r,
      this.boxes,
      (b) => !b.open && (!eye || b.look) && b.z0 <= height && height <= b.z1,
    )
    for (const b of this.boxes) {
      if (eye && slender(space, b)) continue
      const ax = b.c * b.hw,
        ay = b.s * b.hw,
        bx = -b.s * b.hd,
        by = b.c * b.hd,
        x = b.x - p.x,
        y = b.y - p.y
      // 灯りを抱えている物は、その灯りを遮らない。
      const u = -x * b.c - y * b.s,
        v = -y * b.c + x * b.s
      if (Math.abs(u) < b.hw + 0.02 && Math.abs(v) < b.hd + 0.02) continue
      const { reach } = this
      segment(reach, at, x - ax - bx, y - ay - by, x + ax - bx, y + ay - by)
      segment(reach, at, x + ax - bx, y + ay - by, x + ax + bx, y + ay + by)
      segment(reach, at, x + ax + bx, y + ay + by, x - ax + bx, y - ay + by)
      segment(reach, at, x - ax + bx, y - ay + by, x - ax - bx, y - ay - by)
    }
    if (p.layer) {
      const map = outline(space.site.cave(p.layer)!)
      for (let i = Math.floor((p.x - r) / patch); i <= Math.floor((p.x + r) / patch); i++)
        for (let j = Math.floor((p.y - r) / patch); j <= Math.floor((p.y + r) / patch); j++) {
          const l = map.get(i * 4096 + j)
          if (!l) continue
          for (let k = 0; k + 3 < l.length; k += 4)
            segment(this.reach, at, l[k]! - p.x, l[k + 1]! - p.y, l[k + 2]! - p.x, l[k + 3]! - p.y)
        }
    }
  }
  // 近い灯りから上限まで選ぶ。camera を渡すと、光が画面に届かない灯りを除く。
  illuminate(space: Space, list: readonly Lamp[], c: { x: number; y: number }, camera?: Camera) {
    const near = list
      .map((l) => ({
        l,
        d: Math.hypot(l.x - c.x, l.y - c.y) - l.reach * (l.cone ? 1.2 : 0.6) - l.power * 1.2,
      }))
      .filter((v) => v.d < 17 && v.l.power > 0.01 && (!camera || touches(camera, v.l)))
      .toSorted((a, b) => a.d - b.d)
      .slice(0, lampLimit)
    // 同じ灯りは同じ行に置き、遮る物の表を使い回す。
    const free: number[] = [],
      placed = new Map<number, Lamp>()
    const wait = new Set(near.map((n) => n.l))
    for (let i = 0; i < lampLimit; i++) {
      const hit = near.find(
        (n) => n.l.key && `${n.l.key}/${space.version}` === this.keys[i] && wait.has(n.l),
      )
      if (hit) {
        placed.set(i, hit.l)
        wait.delete(hit.l)
      } else free.push(i)
    }
    for (const l of wait) {
      const i = free.shift()!
      placed.set(i, l)
      this.keys[i] = l.key ? `${l.key}/${space.version}` : ''
      this.cast(space, i * row, l, l.reach, l.cone?.level ?? l.z, false)
      this.changed.add(i)
    }
    this.count = placed.size ? Math.max(...placed.keys()) + 1 : 0
    for (let i = 0; i < lampLimit; i++) {
      const l = placed.get(i)
      if (!l) {
        this.keys[i] = ''
        this.lamps[i * 4 + 3] = 0
        this.hues[i * 4 + 3] = 0.01
        continue
      }
      this.lamps.set([l.x, l.y, l.z, l.power], i * 4)
      this.hues.set([...l.hue, l.reach * (l.spread ?? 1)], i * 4)
      this.storeys.set([l.low ?? -999, l.high ?? 999, i], i * 3)
      const { cone } = l
      this.cones.set(
        cone ? [Math.cos(cone.turn), Math.sin(cone.turn), Math.cos(cone.half), 1] : [0, 0, 0, 0],
        i * 4,
      )
    }
  }
  look(
    space: Space,
    eye: Pos & { facing: number; storey: string; crouch: boolean },
    seconds: number,
    range: number,
  ) {
    const jump = this.place !== eye.storey || seconds < this.last || this.last < 0
    const dt = jump ? 1 : Math.min(0.1, seconds - this.last)
    this.last = seconds
    this.place = eye.storey
    this.x = eye.x
    this.y = eye.y
    this.z = eye.z
    this.layer = eye.layer
    this.range += (range - this.range) * (jump ? 1 : 1 - Math.exp(-dt * 3))
    const turn = wrap(eye.facing - this.facing),
      limit = dt * 11
    this.facing += jump ? turn : clamp(turn * Math.min(1, dt * 14), -limit, limit)
    this.cast(
      space,
      lampLimit * row,
      eye,
      Math.max(this.range + 3, 22),
      eye.z + (eye.crouch ? 1.15 : 1.5),
      true,
    )
    this.changed.add(lampLimit)
    this.level = eye.z + (eye.crouch ? 1.15 : 1.5)
    const at = (lampLimit + 1) * row
    this.thicket.sweep(space, { ...eye, z: this.level }, this.range, this.reach, at)
    this.changed.add(lampLimit + 1)
    const beat = Math.floor(seconds * 8)
    if (beat !== this.stamped || jump) {
      this.stamped = beat
      this.stamp()
      this.window()
    }
  }
  private stop(dx: number, dy: number) {
    const alongX = Math.abs(dx) >= Math.abs(dy),
      axis = alongX ? dx : dy,
      slope = (alongX ? dy : dx) / Math.max(1e-4, Math.abs(axis)),
      face = (alongX ? 0 : 2) + (axis < 0 ? 1 : 0),
      bin = clamp(Math.floor(((slope + 1) * rays) / 2), 0, rays - 1)
    return this.reach[lampLimit * row + face * rays + bin]!
  }
  private clear(dx: number, dy: number, slack = 0.3) {
    return Math.max(Math.abs(dx), Math.abs(dy)) <= this.stop(dx, dy) + slack
  }
  // その向きの壁までの距離。
  free(angle: number) {
    const dx = Math.cos(angle),
      dy = Math.sin(angle),
      alongX = Math.abs(dx) >= Math.abs(dy),
      axis = alongX ? dx : dy
    return this.stop(dx, dy) / Math.abs(axis)
  }
  // 火に照らされた所か。範囲の外でも、照らされた者は見える。
  private lit(p: Pos) {
    for (let i = 0; i < this.count; i++) {
      const at = i * 4,
        r = this.hues[at + 3]!,
        k = 1 - ((p.x - this.lamps[at]!) ** 2 + (p.y - this.lamps[at + 1]!) ** 2) / (r * r)
      if (k > 0 && k * k * this.lamps[at + 3]! > 0.25) return true
    }
    return false
  }
  // 体のどこかが見えるか。向いていない側の近くも、気配として見せる。
  sees(p: Pos, r = 0.25) {
    if (p.layer !== this.layer || Math.abs(p.z - this.z) > 9) return false
    const dx = p.x - this.x,
      dy = p.y - this.y,
      d = Math.hypot(dx, dy)
    if (d < 0.8) return true
    if (d > this.range + 1 && !(d < this.range * 1.9 && this.lit(p))) return false
    const sx = (-dy / d) * r,
      sy = (dx / d) * r
    return (
      this.clear(dx, dy, 0.1) ||
      this.clear(dx + sx, dy + sy, 0.1) ||
      this.clear(dx - sx, dy - sy, 0.1)
    )
  }
  // 背の高い草に隠れているか。z は相手の頭の高さ。
  screened(space: Space, p: Pos) {
    return this.thicket.hides(space, { layer: this.layer, x: this.x, y: this.y, z: this.level }, p)
  }
  // turned は、向きを変えただけで、間を遮る物はない時に真。今まで見えていた者を、すぐには消さない。
  fade(id: number, visible: boolean, seconds: number, turned?: () => boolean) {
    const old = this.glimpses.get(id)
    if (!old) {
      if (!visible) return 0
      this.glimpses.set(id, { value: 0.05, time: seconds })
      return 0.05
    }
    const dt = clamp(seconds - old.time, 0, 0.2)
    old.time = seconds
    old.value = clamp(
      old.value + (visible ? dt * 7 : old.value > 0 && turned?.() ? -dt * 0.3 : -dt * 4),
    )
    return old.value
  }
  private note(i: number, j: number, value: number, above: number) {
    const x = Math.floor(i / side),
      y = Math.floor(j / side)
    // 続けて書く升は、ほとんどが同じ区画にある。
    if (!this.page || this.page.x !== x || this.page.y !== y) {
      const key = `${this.place}:${x},${y}`
      let map = this.charts.get(key)
      if (!map) this.charts.set(key, (map = new Uint8Array(side * side * 2)))
      this.page = { x, y, map }
    }
    const { map } = this.page
    const k = (i - x * side + (j - y * side) * side) * 2 + above
    if (map[k]! < value) map[k] = value
  }
  private stamp() {
    this.page = undefined
    const r = this.range,
      n = Math.ceil(r / cell),
      i0 = Math.floor(this.x / cell),
      j0 = Math.floor(this.y / cell)
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const dx = (i0 + i + 0.5) * cell - this.x,
          dy = (j0 + j + 0.5) * cell - this.y,
          d = Math.hypot(dx, dy)
        if (d > r) continue
        const value = d < r * 0.85 ? 255 : 150
        // 屋根は塀や壁の向こうでも見える。
        this.note(i0 + i, j0 + j, value, 1)
        if (this.clear(dx, dy)) this.note(i0 + i, j0 + j, value, 0)
      }
  }
  private window() {
    const i0 = Math.floor(this.x / cell) - chartCells / 2,
      j0 = Math.floor(this.y / cell) - chartCells / 2
    this.origin = { x: i0 * cell, y: j0 * cell }
    this.memory.fill(0)
    for (let y = Math.floor(j0 / side); y * side < j0 + chartCells; y++)
      for (let x = Math.floor(i0 / side); x * side < i0 + chartCells; x++) {
        const map = this.charts.get(`${this.place}:${x},${y}`)
        if (!map) continue
        const left = Math.max(i0, x * side),
          right = Math.min(i0 + chartCells, (x + 1) * side)
        for (let j = Math.max(j0, y * side); j < Math.min(j0 + chartCells, (y + 1) * side); j++) {
          const r = (j - y * side) * side - x * side
          this.memory.set(
            map.subarray((r + left) * 2, (r + right) * 2),
            ((j - j0) * chartCells + left - i0) * 2,
          )
        }
      }
    this.fresh = true
  }
  // 記録を読み直した時に、覚えた地形を捨てる。
  forget() {
    this.charts.clear()
    this.glimpses.clear()
    this.last = -1
  }
}

// ビットの位置は遮りの表の行。灯りが消えて空いた行は詰めない。
type Area = { x: number; y: number; w: number; h: number; mask: number }
export function lightAreas(camera: Camera, sight: Sight) {
  const lamps: { bit: number; x: number; y: number; rr: number; bottom: number; top: number }[] = []
  let everywhere = 0
  const angle = camera.tilt ?? tilt,
    down = Math.abs(Math.sin(angle)),
    up = Math.cos(angle)
  for (let i = 0; i < sight.count; i++) {
    const k = 4 * i
    if (sight.lamps[k + 3]! <= 0) continue
    // 光の筋は高さによらず届く。
    if (sight.cones[k + 3]) {
      everywhere |= 1 << i
      continue
    }
    const z = sight.lamps[k + 2]!,
      at = project(camera, sight.lamps[k]!, sight.lamps[k + 1]!, z),
      x = at.x + W / 2,
      y = H / 2 - at.y,
      r = sight.hues[k + 3]! * camera.k
    // 部屋の上下限と光の球の両方に収め、カメラを画素に合わせる分を残す。
    const low = (sight.storeys[3 * i]! - z) * camera.k * up,
      high = (sight.storeys[3 * i + 1]! - z) * camera.k * up
    lamps.push({
      bit: 1 << i,
      x,
      y,
      rr: (r + 3) ** 2,
      bottom: y + Math.min(low, high) - r * down - 3,
      top: y + Math.max(low, high) + r * down + 3,
    })
  }

  // 各辺から、灯りが届かない帯を切り取ったときに省ける画素数を数える。
  const inspect = (x: number, y: number, w: number, h: number) => {
    const gaps: number[][] = [[], [], [], []]
    let mask = everywhere
    for (const l of lamps) {
      if (l.top <= y || l.bottom >= y + h) continue
      const dx = l.x - clamp(l.x, x, x + w),
        dy = l.y - clamp(l.y, Math.max(y, l.bottom), Math.min(y + h, l.top))
      if (dx * dx + dy * dy >= l.rr) continue
      mask |= l.bit
      const rx = Math.sqrt(l.rr - dy * dy),
        ry = Math.sqrt(l.rr - dx * dx)
      gaps[0]!.push(l.x - rx - x)
      gaps[1]!.push(x + w - l.x - rx)
      gaps[2]!.push(Math.max(l.y - ry, l.bottom) - y)
      gaps[3]!.push(y + h - Math.min(l.y + ry, l.top))
    }
    let gain = 0,
      across = false,
      cut = 0
    for (const [edgeIndex, lengths] of gaps.entries()) {
      // 長い順なら、先頭から i までの灯りはどれもこの幅の帯に届かない。
      lengths.sort((a, b) => b - a)
      for (let i = 0; i < lengths.length; i++) {
        const span = Math.floor(lengths[i]!)
        if (span <= 0) break
        // 円が辺に接するとき、丸めで区画と同じ幅になることがある。
        if (span >= (edgeIndex < 2 ? w : h)) continue
        const saved = span * (i + 1) * (edgeIndex < 2 ? h : w)
        if (saved > gain) {
          gain = saved
          across = edgeIndex < 2
          cut = edgeIndex % 2 ? (across ? w : h) - span : span
        }
      }
    }
    return { area: { x, y, w, h, mask }, gain, across, cut }
  }
  // 以前の80画素格子と同じ最大40回の描画で、効果の大きい境から選ぶ。
  const parts = [inspect(0, 0, W, H)]
  while (parts.length < 40) {
    let best = 0
    for (let i = 1; i < parts.length; i++) if (parts[i]!.gain > parts[best]!.gain) best = i
    const {
      area: { x, y, w, h },
      gain,
      across,
      cut,
    } = parts[best]!
    // 灯り1個で40画素四方に満たない節約なら、描画命令を増やさない。
    if (gain < 1600) break
    if (across) {
      parts[best] = inspect(x, y, cut, h)
      parts.push(inspect(x + cut, y, w - cut, h))
    } else {
      parts[best] = inspect(x, y, w, cut)
      parts.push(inspect(x, y + cut, w, h - cut))
    }
  }
  return parts.map((p) => p.area)
}

// 足元の影と輪郭が映る区画に加え、体が遮る可能性のある灯りの区画にも残す。
export function bodyMask(
  camera: Camera,
  sight: Sight,
  figures: readonly { x: number; y: number; z: number; tall: number }[],
) {
  const bodies = figures.slice(0, bodyLimit).map(({ x, y, z, tall }) => {
    const mid = project(camera, x, y, z + tall / 2)
    // 足元から頭上までを囲む球。高さ5 m超の敵は横穴の天井の暗さにも関わる。
    const r =
      tall > 5
        ? Infinity
        : Math.hypot(Math.max(0.8, tall * 0.46) + 0.3, tall / 2 + 0.4) * camera.k + 3
    let lamps = 0
    for (let i = 0; i < sight.count; i++) {
      const j = 4 * i
      // 光線からの距離は、影の半幅とぼかしを足しても0.41 m以内。
      if (Math.hypot(x - sight.lamps[j]!, y - sight.lamps[j + 1]!) <= sight.hues[j + 3]! + 0.5)
        lamps |= 1 << i
    }
    return { x: W / 2 + mid.x, y: H / 2 - mid.y, r, lamps }
  })
  return ({ x, y, w, h, mask }: Area) => {
    let bits = 0
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]!
      if (
        b.lamps & mask ||
        (Math.abs(b.x - x - w / 2) <= w / 2 + b.r && Math.abs(b.y - y - h / 2) <= h / 2 + b.r)
      )
        bits |= 1 << i
    }
    // シェーダーは先頭の体だけを主人公として扱う。
    return bits ? bits | 1 : 0
  }
}
