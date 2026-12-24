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
// 昼に外から覗く屋内は、窓の明かりで部屋の奥まで分かる。
const roomRange = 10

type Glimpse = { value: number; time: number }
export class Vision {
  readonly sight: Sight = { arc: 120, range: dayRange }
  facing = 0
  x = 0
  y = 0
  floor = 0
  z = 0
  // 升目ごとに、足元の記憶と、軒より上の屋根や塔の記憶を並べる。
  readonly memory = new Uint8Array(cells * cells * 2)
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
  // 隙間へ寄せた目の、体の中心からのずれ。
  private lean = { x: 0, y: 0 }

  // 覗いている戸や開きかけの戸は、隙間の幅だけ視線を通す。
  update(
    g: Game,
    body: { x: number; y: number },
    seconds: number,
    reach: Float32Array,
    ajar: (b: Prop) => number,
    spy?: { x: number; y: number; angle: number },
  ) {
    const p = g.player
    const jump = this.world !== g || this.floor !== p.floor || seconds < this.last
    const dt = jump ? 1 : Math.min(0.1, seconds - this.last)
    if (this.world !== g) {
      this.world = g
      this.charts.clear()
      for (const t of g.visited) {
        this.recall(g, t)
        if (!t.end) continue
        const n = Math.floor(Math.hypot(t.end.x - t.x, t.end.y - t.y) / 6)
        for (let i = 1; i <= n; i++)
          this.recall(g, {
            x: t.x + ((t.end.x - t.x) * i) / n,
            y: t.y + ((t.end.y - t.y) * i) / n,
            floor: t.floor,
          })
      }
      this.stamped = -1
    }
    this.last = seconds
    const draw = jump ? 1 : Math.min(1, dt * 12)
    this.lean.x += ((spy ? spy.x - body.x : 0) - this.lean.x) * draw
    this.lean.y += ((spy ? spy.y - body.y : 0) - this.lean.y) * draw
    const at = { x: body.x + this.lean.x, y: body.y + this.lean.y }
    this.x = at.x
    this.y = at.y
    this.floor = p.floor
    // 体の向きより少し遅れて視線が回る。
    const aim = (spy?.angle ?? p.angle) - this.facing
    const turn = Math.atan2(Math.sin(aim), Math.cos(aim))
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
    const night = this.floor < 0 || sun(g.time) < 0.5
    if (!night && (r < roomRange || !inside(g, p) || !!inside(g, g.player))) return true
    return r < darkRange || this.lit(g, p)
  }
  // 自ら光る物は、間に遮る物がなければ、向いていない側でも遠くから見える。
  glows(p: Pos) {
    if (p.floor !== this.floor) return false
    const dx = p.x - this.x,
      dy = p.y - this.y
    return Math.hypot(dx, dy) < this.sight.range * 2.4 && this.clear(dx, dy)
  }
  // 姿を滑らかに出し入れする濃さ。0なら描かない。
  fade(g: Game, a: Actor, at: { x: number; y: number } = a) {
    const where = { x: at.x, y: at.y, floor: a.floor }
    const visible = a.name === '鬼火' ? this.glows(where) : this.sees(g, where, a.z ?? 0)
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
      map = new Uint8Array(side * side * 2)
      this.charts.set(key, map)
    }
    return map
  }
  private note(i: number, j: number, floor: number, value: number, above = false) {
    const x = Math.floor(i / side),
      y = Math.floor(j / side)
    const map = this.chart(x, y, floor)
    const k = (i - x * side + (j - y * side) * side) * 2 + Number(above)
    if (map[k]! < value) map[k] = value
  }
  // 通った道の周りは覚えている。入っていない家は屋根だけを覚え、中は外を通っただけでは分からない。
  private recall(g: Game, p: Pos) {
    const r = p.floor ? 6 : 11
    const shut = g.houses.filter(
      (h) =>
        h.floor === p.floor &&
        Math.abs(h.x - p.x) < h.w / 2 + r &&
        Math.abs(h.y - p.y) < h.h / 2 + r &&
        !(Math.abs(h.x - p.x) < h.w / 2 && Math.abs(h.y - p.y) < h.h / 2),
    )
    const i0 = Math.floor(p.x / cell),
      j0 = Math.floor(p.y / cell)
    for (let j = -r / cell; j <= r / cell; j++)
      for (let i = -r / cell; i <= r / cell; i++) {
        const d = Math.hypot(i, j) * cell
        if (d >= r) continue
        const x = (i0 + i + 0.5) * cell,
          y = (j0 + j + 0.5) * cell
        const value = d < r - 3 ? 230 : 120
        this.note(i0 + i, j0 + j, p.floor, value, true)
        if (shut.some((h) => Math.abs(h.x - x) < h.w / 2 && Math.abs(h.y - y) < h.h / 2)) continue
        this.note(i0 + i, j0 + j, p.floor, value)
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
        if (d > r || (d > 1.6 && !this.cone(dx, dy, d))) continue
        const value = d < r * 0.85 ? 255 : 150
        // 屋根は塀や壁の向こうでも見える。
        this.note(i0 + i, j0 + j, this.floor, value, true)
        if (this.clear(dx, dy)) this.note(i0 + i, j0 + j, this.floor, value)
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
          const row = (j - y * side) * side - x * side
          this.memory.set(
            map.subarray((row + left) * 2, (row + right) * 2),
            ((j - j0) * cells + left - i0) * 2,
          )
        }
      }
    this.fresh = true
  }
}
