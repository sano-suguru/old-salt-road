import type { Actor, Game, Pos, Prop } from '../game/model'
import { inside, nearby, screens, solid } from '../world/space'
import { alcoved } from './arch'
import { cast, sun } from './lighting'
import { lampLimit, rays } from './shaders'

// 主人公に見えている範囲。表示と音の案内だけに使い、敵の判定へは戻さない。
const cells = 128
const cell = 0.5
export const chartMetres = cells * cell
const sector = 32
const side = sector / cell
const width = rays * 4

export type Sight = { arc: number; range: number }
// 夜目の届く範囲と、灯りに照らされて見える範囲は別に扱う。
export const darkRange = 6
export const dayRange = 14.5

type Glimpse = { value: number; time: number }
export class Vision {
  readonly sight: Sight = { arc: 120, range: dayRange }
  facing = 0
  x = 0
  y = 0
  floor = 0
  z = 0
  readonly memory = new Uint8Array(cells * cells)
  origin = { x: 0, y: 0 }
  fresh = true
  private world: Game | undefined
  private charts = new Map<string, Uint8Array>()
  private last = 0
  private stamped = -1
  private lights: Float32Array | undefined
  private lightCount = 0
  private hues: Float32Array | undefined
  private glimpses = new WeakMap<Actor, Glimpse>()
  private row = new Float32Array(width)

  // 覗いている戸や開きかけの戸は、隙間の幅だけ視線を通す。
  update(
    g: Game,
    at: { x: number; y: number },
    seconds: number,
    reach: Float32Array,
    ajar: (b: Prop) => number,
  ) {
    const p = g.player
    const jump = this.world !== g || this.floor !== p.floor || seconds < this.last
    const dt = jump ? 1 : Math.min(0.1, seconds - this.last)
    if (this.world !== g) {
      this.world = g
      this.charts.clear()
      for (const t of g.visited) {
        this.recall(t)
        if (!t.end) continue
        const n = Math.floor(Math.hypot(t.end.x - t.x, t.end.y - t.y) / 6)
        for (let i = 1; i <= n; i++)
          this.recall({
            x: t.x + ((t.end.x - t.x) * i) / n,
            y: t.y + ((t.end.y - t.y) * i) / n,
            floor: t.floor,
          })
      }
      this.stamped = -1
    }
    this.last = seconds
    this.x = at.x
    this.y = at.y
    this.floor = p.floor
    // 体の向きより少し遅れて視線が回る。
    const turn = Math.atan2(Math.sin(p.angle - this.facing), Math.cos(p.angle - this.facing))
    const limit = dt * 11
    this.facing += jump ? turn : Math.max(-limit, Math.min(limit, turn * Math.min(1, dt * 14)))
    const from = lampLimit * width
    this.row.fill(99)
    for (const b of nearby(g, { ...at, floor: p.floor }, this.sight.range + 3)) {
      const gap = b.kind === 'door' && b.hp > 0 ? ajar(b) : 0
      if (!gap && !solid(b, 'look')) continue
      let w = b.w,
        h = b.h,
        x = b.x,
        y = b.y
      if (gap >= 1) continue
      // 炉や窯は芯だけで視線を切り、手前の面と上面が見えるようにする。
      if (b.kind === 'stone' && b.id.endsWith('-heart')) {
        w *= 0.35
        h *= 0.35
      }
      // 棚の正面と、すぐ後ろの壁、壁龕の奥は暗くしない。奥の縁に立てた薄い板で切る。
      if (screens(b) || alcoved(b)) {
        if (w >= h) {
          y += Math.sign(y - at.y) * (h / 2 - 0.05)
          h = 0.1
        } else {
          x += Math.sign(x - at.x) * (w / 2 - 0.05)
          w = 0.1
        }
      }
      if (gap > 0) {
        // 蝶番の側に残る戸板。隙間は戸先から広がる。
        if (w >= h) {
          x -= (w * gap) / 2
          w *= 1 - gap
        } else {
          y -= (h * gap) / 2
          h *= 1 - gap
        }
      }
      cast(this.row, 0, x - at.x - w / 2, x - at.x + w / 2, y - at.y - h / 2, y - at.y + h / 2)
    }
    reach.set(this.row, from)
    const beat = Math.floor(seconds * 10)
    if (beat !== this.stamped || jump) {
      this.stamped = beat
      this.stamp(g)
      this.window()
    }
  }
  illuminate(lights: Float32Array, hues: Float32Array, count: number) {
    this.lights = lights
    this.hues = hues
    this.lightCount = count
  }
  // 視線の通る距離。主軸の距離を求め、部材の手前なら見える。
  private clear(dx: number, dy: number, slack = 0.3) {
    const alongX = Math.abs(dx) >= Math.abs(dy)
    const axis = alongX ? dx : dy
    const slope = (alongX ? dy : dx) / Math.max(1e-4, Math.abs(axis))
    const face = (alongX ? 0 : 2) + (axis < 0 ? 1 : 0)
    const bin = Math.max(0, Math.min(rays - 1, Math.floor(((slope + 1) * rays) / 2)))
    return Math.abs(axis) <= this.row[face * rays + bin]! + slack
  }
  private cone(dx: number, dy: number, r: number) {
    const c = (dx * Math.cos(this.facing) + dy * Math.sin(this.facing)) / r
    return c > Math.cos((this.sight.arc * Math.PI) / 360) - 0.02
  }
  lit(g: Game, p: { x: number; y: number }, z = 1) {
    const { lights, hues } = this
    if (!lights || !hues) return false
    for (let i = 0; i < this.lightCount; i++) {
      const dx = lights[i * 4]! - p.x,
        dy = lights[i * 4 + 1]! - p.y,
        r = hues[i * 4 + 3]! * 0.86
      if (dx * dx + dy * dy < r * r && Math.abs(z) < 40) return true
    }
    return false
  }
  sees(g: Game, p: Pos, z = 0) {
    if (p.floor !== this.floor) return false
    const dx = p.x - this.x,
      dy = p.y - this.y,
      r = Math.hypot(dx, dy)
    if (r < 0.7) return true
    if (r > this.sight.range || !this.cone(dx, dy, r)) return false
    // 胴の両脇のどちらかが見えればよい。戸口の端から肩だけが覗く。
    const sx = (-dy / r) * 0.22,
      sy = (dx / r) * 0.22
    if (
      z < 2 &&
      !this.clear(dx, dy, 0.1) &&
      !this.clear(dx + sx, dy + sy, 0.1) &&
      !this.clear(dx - sx, dy - sy, 0.1)
    )
      return false
    const dark = this.floor < 0 || sun(g.time) < 0.5 || (!!inside(g, p) && !inside(g, g.player))
    return !dark || r < darkRange || this.lit(g, p)
  }
  // 姿を滑らかに出し入れする濃さ。0なら描かない。
  fade(g: Game, a: Actor, at: { x: number; y: number } = a) {
    const visible = this.sees(g, { x: at.x, y: at.y, floor: a.floor }, a.z ?? 0)
    const old = this.glimpses.get(a)
    if (!old) {
      if (!visible) return 0
      this.glimpses.set(a, { value: 0.01, time: this.last })
      return 0.01
    }
    const dt = Math.max(0, Math.min(0.2, this.last - old.time))
    old.time = this.last
    old.value = Math.max(0, Math.min(1, old.value + (visible ? dt * 7 : -dt * 4)))
    return old.value
  }
  // 視界の外でも、手の届くほど近い相手は気配だけを伝える。
  presence(a: { x: number; y: number }, floor: number) {
    return floor === this.floor && Math.hypot(a.x - this.x, a.y - this.y) < 3
  }
  private chart(x: number, y: number, floor: number) {
    const key = x + ',' + y + ',' + floor
    let map = this.charts.get(key)
    if (!map) {
      map = new Uint8Array(side * side)
      this.charts.set(key, map)
    }
    return map
  }
  private note(i: number, j: number, floor: number, value: number) {
    const x = Math.floor(i / side),
      y = Math.floor(j / side)
    const map = this.chart(x, y, floor)
    const k = i - x * side + (j - y * side) * side
    if (map[k]! < value) map[k] = value
  }
  private recall(p: Pos) {
    const r = p.floor ? 6 : 11
    const i0 = Math.floor(p.x / cell),
      j0 = Math.floor(p.y / cell)
    for (let j = -r / cell; j <= r / cell; j++)
      for (let i = -r / cell; i <= r / cell; i++) {
        const d = Math.hypot(i, j) * cell
        if (d < r) this.note(i0 + i, j0 + j, p.floor, d < r - 3 ? 230 : 120)
      }
  }
  private stamp(g: Game) {
    const dark = this.floor < 0 || sun(g.time) < 0.5
    const r = dark ? darkRange + 1 : this.sight.range
    const n = Math.ceil(r / cell)
    const i0 = Math.floor(this.x / cell),
      j0 = Math.floor(this.y / cell)
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const dx = (i0 + i + 0.5) * cell - this.x,
          dy = (j0 + j + 0.5) * cell - this.y
        const d = Math.hypot(dx, dy)
        if (d > r || (d > 1.6 && !this.cone(dx, dy, d)) || !this.clear(dx, dy)) continue
        this.note(i0 + i, j0 + j, this.floor, d < r * 0.85 ? 255 : 150)
      }
  }
  private window() {
    const i0 = Math.floor(this.x / cell) - cells / 2,
      j0 = Math.floor(this.y / cell) - cells / 2
    this.origin = { x: i0 * cell, y: j0 * cell }
    this.memory.fill(0)
    for (let y = Math.floor(j0 / side); y * side < j0 + cells; y++)
      for (let x = Math.floor(i0 / side); x * side < i0 + cells; x++) {
        const map = this.charts.get(x + ',' + y + ',' + this.floor)
        if (!map) continue
        const left = Math.max(i0, x * side),
          right = Math.min(i0 + cells, (x + 1) * side)
        for (let j = Math.max(j0, y * side); j < Math.min(j0 + cells, (y + 1) * side); j++) {
          const row = (j - y * side) * side
          this.memory.set(
            map.subarray(row + left - x * side, row + right - x * side),
            (j - j0) * cells + left - i0,
          )
        }
      }
    this.fresh = true
  }
}
