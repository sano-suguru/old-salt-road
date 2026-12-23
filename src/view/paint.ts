import { heldSource, score } from './lighting'
import { limit } from './pixels'
import type { Pos, Prop, Game } from '../game/model'
import { Batch } from './batch'
import { mat, noise, size } from './palette'

export type Camera = {
  motion?: import('./motion').Motion
  level?: number
  x: number
  y: number
  angle: number
  k: number
  alpha: number
  // 主人公が倒れて更新が止まった後の秒数。
  after?: number
  low: boolean
  focus?: Prop
  aim?: Pos & { z?: number }
  blood?: boolean
  flash?: boolean
  preview?: Prop
  risk?: Prop[]
  // 設定で選ぶ攻撃範囲の表示、広げた視界の角度、暗部の明るさ。
  warnings?: boolean
  wider?: number
  // 大きな建物の前で引いている間は、輪郭の分かる距離まで見せる。
  distant?: boolean
  bright?: number
  // 正気の揺らぎと、倍率を変えた直後の溶暗の残り。
  dread?: number
  blend?: number
  // 撮影と形の確認では、視界の判定を省いて全身を映す。
  reveal?: boolean
  // 止まった場面でも視線の動きだけは進める。
  now?: number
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
// 獣脂の炎は煤けた橙、弔いの蜜蝋は澄んだ淡い金。
export const tallow = [1.25, 0.66, 0.27] as const
export const tau = 2 * Math.PI
export const tone = (c: number, v: number) =>
  (Math.min(255, (c >> 16) * v) << 16) |
  (Math.min(255, ((c >> 8) & 255) * v) << 8) |
  Math.min(255, (c & 255) * v)
// 炎や血など、材の古さに関係しない面。
const lit = new Set<number>([
  mat.water,
  mat.ring,
  mat.glow,
  mat.warning,
  mat.flame,
  mat.smoke,
  mat.wick,
  mat.blood,
])
const stained = new Map<number, number>()
// 鮮やかな色ほど灰色へ寄せ、明るい漆喰ほど強く沈める。灯りの下で材の違いは残す。
export function grime(c: number, wear: number) {
  const key = c + (Math.round(wear * 32) << 24)
  const old = stained.get(key)
  if (old !== undefined) return old
  const r = c >> 16,
    g = (c >> 8) & 255,
    b = c & 255
  const l = r * 0.3 + g * 0.59 + b * 0.11
  const rich = (Math.max(r, g, b) - Math.min(r, g, b)) / 255
  const fade = Math.min(0.88, 0.46 + wear * 0.16 + rich * 0.4),
    dim = Math.max(0.2, 1.02 - wear * 0.18 - (l / 255) * 0.34)
  const mix = (v: number, k: number) => Math.round((v * (1 - fade) + l * k * fade) * dim)
  const out = (mix(r, 1.05) << 16) | (mix(g, 0.98) << 8) | mix(b, 0.88)
  stained.set(key, out)
  return out
}
export class Paint extends Batch {
  air: Paint | undefined
  cover: import('./canopy').Cover | undefined
  // 設定で選んだときだけ、攻撃の届く範囲を地面に描く。
  warnings = false
  hills = false
  cos = 1
  sin = 0
  k = 16
  flash = true
  seconds = 0
  // 位置と強さ、色と届く距離。
  lamps = new Float32Array(4 * limit.normal.lights)
  hues = new Float32Array(4 * limit.normal.lights)
  private order = new Float64Array(limit.normal.lights)
  private world: Game | undefined
  private cx = 0
  private cy = 0
  // 小さな木は倍率を変えるまで同じ本数の枝で描く。移動中に幹ごと切り替えない。
  simple = false
  used = 0
  lightLimit = 0
  // 煤と雨で古びた程度。0なら材の色をそのまま使う。
  wear = 0
  // 東西を向く家は、南北を向く家として組んだ形を家の中心で四分の一回して置く。
  spin: { x: number; y: number } | undefined
  turn(h: { x: number; y: number }) {
    this.spin = { x: h.x, y: h.y }
    const { cos, sin } = this
    this.cos = sin
    this.sin = -cos
  }
  unturn() {
    this.spin = undefined
    const { cos, sin } = this
    this.cos = -sin
    this.sin = cos
  }
  override quad(
    x: number,
    y: number,
    z: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    c: number,
    m = 0,
    u = 1,
    v = 1,
  ) {
    if (this.wear && !lit.has(m)) c = grime(c, this.wear)
    const s = this.spin
    if (s) super.quad(s.x + y - s.y, s.y - x + s.x, z, ay, -ax, az, by, -bx, bz, c, m, u, v)
    else super.quad(x, y, z, ax, ay, az, bx, by, bz, c, m, u, v)
  }
  // 焼き付けた地面の蝋燭のうち、毎回炎を描き直す芯の位置。x、y、zの順に並ぶ。
  readonly wicks: number[] = []
  start(camera: Camera, t: number, g?: Game) {
    this.cover = undefined
    this.world = g
    this.cx = g?.player.x ?? camera.x
    this.cy = g?.player.y ?? camera.y
    this.simple = sparse(camera)
    this.flash = camera.flash !== false
    this.count = 0
    this.wicks.length = 0
    this.volumes.count = 0
    this.cos = Math.cos((camera.angle * Math.PI) / 180)
    this.sin = Math.sin((camera.angle * Math.PI) / 180)
    this.k = camera.k
    this.seconds = t
    this.lamps.fill(0)
    this.used = 0
    this.wear = 0
    this.lightLimit = limit[camera.low || (camera.level ?? 0) >= 3 ? 'low' : 'normal'].lights
  }
  // 負の強さは揺れる炎の位相。暗い所ほど揺れが分かる程度の幅に留める。
  lamp(
    x: number,
    y: number,
    z: number,
    v = 1,
    held = false,
    hue: readonly [number, number, number] = tallow,
    radius = 5 + Math.min(1.4, v < 0 ? 0.92 - v * 0.08 : v) * 4,
  ) {
    if (!this.lightLimit) return
    const s = this.spin
    if (s) {
      const u = s.x + y - s.y
      y = s.y - x + s.x
      x = u
    }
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
      this.hues.copyWithin(0, 4, 4 * this.used)
      this.used--
    }
    let at = this.used
    while (at > 0 && this.order[at - 1]! < rank) at--
    this.order.copyWithin(at + 1, at, this.used)
    this.lamps.copyWithin((at + 1) * 4, at * 4, 4 * this.used)
    this.hues.copyWithin((at + 1) * 4, at * 4, 4 * this.used)
    this.order[at] = rank
    this.used++
    const i = at * 4
    this.lamps[i] = x
    this.lamps[i + 1] = y
    this.lamps[i + 2] = z
    this.lamps[i + 3] = v < 0 ? 0.98 - v * 0.14 : v
    this.hues[i] = hue[0]
    this.hues[i + 1] = hue[1]
    this.hues[i + 2] = hue[2]
    this.hues[i + 3] = radius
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
  // 上面と手前の二面。明暗は面の向きと灯りから求めるため、色は変えない。片側だけの斜材は quad で直接登録する。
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
      c,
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
      c,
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
      c,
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
  // 炎も発光オブジェクトも16×16の枠を横に8枚並べる。一灯の芯と縁を同じ面に載せる。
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

// 掘り出した石。向きの違う欠片を重ね、箱の角を残さない。
export function chunk(p: Paint, x: number, y: number, z: number, r: number, c: number, seed = 0) {
  const a = noise(x * 7.3 + seed, y * 5.1) * tau
  const lean = 0.7 + noise(seed, x * 3.7) * 0.6
  p.box(x, y, z, r * 1.5, r * 1.05, r * 0.62, tone(c, 0.8), mat.scree, a)
  p.box(
    x + Math.cos(a) * r * 0.22,
    y + Math.sin(a) * r * 0.22,
    z + r * 0.3,
    r * 1.02,
    r * 0.82,
    r * 0.66 * lean,
    c,
    mat.scree,
    a + 0.7,
  )
  p.box(
    x - Math.cos(a + 0.5) * r * 0.42,
    y - Math.sin(a + 0.5) * r * 0.42,
    z,
    r * 0.62,
    r * 0.7,
    r * 0.86,
    tone(c, 0.9),
    mat.scree,
    a + 1.25,
  )
}
