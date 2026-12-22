import { heldSource, score } from './lighting'
import { limit } from './pixels'
import type { Pos, Prop, Game } from '../game/model'
import { Batch } from './batch'
import { mat, size } from './palette'

export type Camera = {
  motion?: import('./motion').Motion
  level?: number
  x: number
  y: number
  angle: number
  k: number
  alpha: number
  low: boolean
  focus?: Prop
  aim?: Pos & { z?: number }
  blood?: boolean
  flash?: boolean
  preview?: Prop
  risk?: Prop[]
}
export const sparse = (camera: Camera) => camera.low || (camera.level ?? 0) >= 2
export const wood = 0x825336,
  dark = 0x442f27,
  beam = 0x533526,
  oak = 0xb77b44,
  cream = 0xfce3a4,
  white = 0xffffff,
  rock = 0xaaa28b,
  iron = 0x34333a
export const tau = 2 * Math.PI
export const tone = (c: number, v: number) =>
  (Math.min(255, (c >> 16) * v) << 16) |
  (Math.min(255, ((c >> 8) & 255) * v) << 8) |
  Math.min(255, (c & 255) * v)
export class Paint extends Batch {
  air: Paint | undefined
  cover: import('./canopy').Cover | undefined
  hills = false
  cos = 1
  sin = 0
  k = 16
  flash = true
  seconds = 0
  lamps = new Float32Array(4 * limit.normal.lights)
  private order = new Float64Array(limit.normal.lights)
  private world: Game | undefined
  private cx = 0
  private cy = 0
  private economy = false
  farTree(x: number, y: number) {
    return this.economy && (this.cx - x) ** 2 + (this.cy - y) ** 2 > 22 ** 2
  }
  used = 0
  lightLimit = 0
  start(camera: Camera, t: number, g?: Game) {
    this.cover = undefined
    this.world = g
    this.cx = g?.player.x ?? camera.x
    this.cy = g?.player.y ?? camera.y
    this.economy = sparse(camera)
    this.flash = camera.flash !== false
    this.count = 0
    if (this.planes) this.planes.count = this.planes.held = 0
    this.people.count = this.distant.count = this.player.count = 0
    this.cos = Math.cos((camera.angle * Math.PI) / 180)
    this.sin = Math.sin((camera.angle * Math.PI) / 180)
    this.k = camera.k
    this.seconds = t
    this.lamps.fill(0)
    this.used = 0
    this.lightLimit = limit[camera.low || (camera.level ?? 0) >= 3 ? 'low' : 'normal'].lights
  }
  lamp(x: number, y: number, z: number, v = 1, held = false) {
    if (!this.lightLimit) return
    if (held && this.world) {
      const hand = heldSource(this.world, x, y)
      x = hand.x
      y = hand.y
    }
    // 遠い灯から順に並べる。満灯なら先頭を外し、末尾の手持ち灯・船首灯を守る。
    const rank = held ? -1 : score(this.world, this.cx, this.cy, x, y)
    if (this.used === this.lightLimit) {
      if (rank >= this.order[0]!) return
      this.order.copyWithin(0, 1, this.used)
      this.lamps.copyWithin(0, 4, 4 * this.used)
      this.used--
    }
    let at = this.used
    while (at > 0 && this.order[at - 1]! < rank) at--
    this.order.copyWithin(at + 1, at, this.used)
    this.lamps.copyWithin((at + 1) * 4, at * 4, 4 * this.used)
    this.order[at] = rank
    this.used++
    const i = at * 4
    this.lamps[i] = x
    this.lamps[i + 1] = y
    this.lamps[i + 2] = z
    this.lamps[i + 3] = v
  }
  ground(x: number, y: number, z: number, w: number, h: number, c: number, m = 0, angle = 0) {
    const a = Math.cos(angle),
      b = Math.sin(angle)
    // 影・血痕・粉は1枚の輪郭を使う。8 mの床タイルとして切ると透明な隅しか残らない。
    const decal = m === mat.leaf || m >= mat.ring
    this.quad(
      x - (w * a - h * b) / 2,
      y - (w * b + h * a) / 2,
      z,
      w * a,
      w * b,
      0,
      -h * b,
      h * a,
      0,
      c,
      m,
      decal ? 1 : w / 8,
      decal ? 1 : h / 8,
    )
  }
  // 手前の二面と上面。片側だけの斜材は quad で直接登録する。
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    height: number,
    c: number,
    m = 0,
    angle = 0,
  ) {
    const a = Math.cos(angle),
      b = Math.sin(angle)
    const sx = a * this.sin + b * this.cos > 0 ? 1 : -1,
      sy = a * this.cos - b * this.sin > 0 ? 1 : -1
    const wx = w * a,
      wy = w * b,
      hx = -h * b,
      hy = h * a
    this.quad(
      x - (wx + hx) / 2,
      y - (wy + hy) / 2,
      z + height,
      wx,
      wy,
      0,
      hx,
      hy,
      0,
      tone(c, 1.13),
      m,
      w / 8,
      h / 8,
    )
    this.quad(
      x + (sx * wx - hx) / 2,
      y + (sx * wy - hy) / 2,
      z,
      hx,
      hy,
      0,
      0,
      0,
      height,
      tone(c, 0.63 + 0.15 * sx * (-a + 0.48 * b)),
      m,
      h / 8,
      height / 8,
    )
    this.quad(
      x + (sy * hx - wx) / 2,
      y + (sy * hy - wy) / 2,
      z,
      wx,
      wy,
      0,
      0,
      0,
      height,
      tone(c, 0.78 + 0.18 * sy * (b + 0.48 * a)),
      m,
      w / 8,
      height / 8,
    )
  }
  // カメラに正対する輪郭。手前に倒れて見えないよう高さ方向は鉛直。
  sprite(x: number, y: number, z: number, w: number, h: number, c: number, m = 0, uv = 1) {
    this.quad(
      x - (this.cos * w) / 2,
      y + (this.sin * w) / 2,
      z + h,
      this.cos * w,
      -this.sin * w,
      0,
      0,
      0,
      -h,
      c,
      m,
      uv,
      uv,
    )
  }
  // 炎も鬼火も16×16の枠を横に8枚並べる。一灯の芯と縁を同じ面に載せる。
  flame(x: number, y: number, z: number, w: number, h: number, m: number, frame: number) {
    const lines = m === mat.wick ? 12 : 16
    const start = this.count
    this.sprite(x, y, z, w, h, white, m)
    for (let i = start * 28; i < this.count * 28; i += 7) {
      this.data[i + 5] = ((frame % 8) * 16 + this.data[i + 5]! * 16) / size
      this.data[i + 6] = (Math.floor(frame / 8) * 16 + this.data[i + 6]! * lines) / size
    }
  }
  rod(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    rise: number,
    thick: number,
    c: number,
    m = 0,
  ) {
    const dx = u * this.cos - v * this.sin,
      dy = (u * this.sin + v * this.cos) * 0.573576 - rise * 0.819152
    const norm = thick / Math.max(0.001, Math.hypot(dx, dy))
    const bx = -dy * norm * this.cos,
      by = dy * norm * this.sin,
      bz = (-dx * norm) / 0.819152
    this.quad(x - bx / 2, y - by / 2, z - bz / 2, u, v, rise, bx, by, bz, c, m)
  }
}
