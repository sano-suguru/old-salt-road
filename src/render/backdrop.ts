import { layerOf } from '../world/pulse.ts'
import { pulses } from '../world/regions/pulses.ts'
import type { Limber } from '../art/part.ts'
import { row, steps, tone } from '../art/tones.ts'
import type { Item, Site } from '../world/site.ts'
import { partOf } from '../world/site.ts'
import { nature } from '../art/parts/nature.ts'
import { severed } from './cut.ts'
import { group, type Atlas, type Model } from './atlas.ts'
import type { Kit, Program } from './gl.ts'
import type { Ground } from './ground.ts'
import { H, tilt, W, type Camera } from './screen.ts'
import { mapMetres, mapScale, mapSide, span } from './shaders/common.ts'

// 動かない物の画像と、日影と天井の図。歩いた分だけずらし、新しく見えた帯だけを描く。
export const margin = 80
const bands = 4
const sheetW = W + margin * 2
const sheetH = H + margin * 2
export type Plane = readonly [number, number, number]
export type Cut = {
  mode: 1 | 2
  nearA: Plane
  nearB: Plane
  farA: Plane
  farB: Plane
  // 家の手前の面。
  faceA: Plane
  faceB: Plane
  // 低く残す高さと、天井の高さ。
  low: number
  ceil: number
  // 屋外で切る物。省くと、手前の地面も含めてすべて切る。
  only?: (it: Item) => boolean
}
export type View = {
  key: string
  k: number
  angle: number
  tilt: number
  layer: number
  lit: boolean
  cut: Cut | undefined
}
type Rect = { x0: number; y0: number; x1: number; y1: number; urgent?: boolean }
type Set = {
  albedo: WebGLTexture
  bearing: WebGLTexture
  depth: WebGLTexture
  shade: WebGLTexture
  frame: WebGLFramebuffer
  shading: WebGLFramebuffer
}
type Programs = {
  brick: Program
  brickShadow: Program
  ground: Program
  groundShadow: Program
  shade: Program
  shift: Program
  shiftOne: Program
  shiftDepth: Program
}
const meets = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0

// 日影（傾いた光）か天井（真上）の一枚。
class Chart {
  private kit: Kit
  private maps: { t: WebGLTexture; f: WebGLFramebuffer }[]
  private now = 0
  at = { x: 0, y: 0 }
  slant: [number, number] = [0, 0]
  ready = false
  private making:
    | { at: { x: number; y: number }; slant: [number, number]; left: Rect[] }
    | undefined
  // 描き直す範囲。歩いて図がずれても使えるよう、世界の側の画素で持つ。
  private dirty: Rect[] = []
  readonly slot: 'sunDepth' | 'skyDepth'
  constructor(kit: Kit, slot: 'sunDepth' | 'skyDepth') {
    this.kit = kit
    this.slot = slot
    const { gl } = kit
    this.maps = [0, 1, 2].map(() => {
      const t = kit.plane(slot, gl.DEPTH_COMPONENT24, mapSide, mapSide)
      return { t, f: kit.target([], t) }
    })
  }
  static origin(c: { x: number; y: number; z: number }, slant: readonly [number, number]) {
    return {
      x: Math.round((c.x - slant[0] * c.z) * mapScale),
      y: Math.round((c.y - slant[1] * c.z) * mapScale),
    }
  }
  bind() {
    this.kit.bind(this.slot, this.maps[this.now]!.t)
  }
  get busy() {
    return !!this.making
  }
  // 描き直した時に true を返す。
  update(
    c: { x: number; y: number; z: number },
    slant: readonly [number, number],
    paint: Paint,
    settle: boolean,
  ): boolean {
    const moved = this.move(c, slant, paint)
    return (settle && this.repair(paint)) || moved
  }
  private repair(paint: Paint) {
    if (!this.dirty.length || !this.ready) return false
    const list = merge(this.dirty)
    this.dirty = []
    let left = mapSide * mapSide * 0.5
    let changed = false
    for (const b of list) {
      if (left <= 0) {
        this.dirty.push(b)
        continue
      }
      const r = {
        x0: Math.max(0, b.x0 - this.at.x + mapSide / 2),
        y0: Math.max(0, b.y0 - this.at.y + mapSide / 2),
        x1: Math.min(mapSide, b.x1 - this.at.x + mapSide / 2),
        y1: Math.min(mapSide, b.y1 - this.at.y + mapSide / 2),
      }
      if (r.x1 <= r.x0 || r.y1 <= r.y0) continue
      left -= (r.x1 - r.x0) * (r.y1 - r.y0)
      this.fill(this.maps[this.now]!.f, this.at, this.slant, r, paint)
      changed = true
    }
    return changed
  }
  private move(
    c: { x: number; y: number; z: number },
    slant: readonly [number, number],
    paint: Paint,
  ): boolean {
    const turned = Math.abs(slant[0] - this.slant[0]) + Math.abs(slant[1] - this.slant[1]) > 1e-4
    const to = Chart.origin(c, slant)
    const whole = { x0: 0, y0: 0, x1: mapSide, y1: mapSide }
    if (!this.ready) {
      this.slant = [slant[0], slant[1]]
      this.at = to
      this.fill(this.maps[this.now]!.f, this.at, this.slant, whole, paint)
      this.ready = true
      this.making = undefined
      this.dirty.length = 0
      return true
    }
    if (this.making) {
      const m = this.making
      const next = this.maps[2]!
      // 光の向きは少しずつしか変わらないので、1コマに1区画ずつ描く。遠くへ歩いた時は急ぐ。
      const budget =
        Math.max(Math.abs(to.x - m.at.x), Math.abs(to.y - m.at.y)) > 6 * mapScale ? 2 : 1
      for (let i = 0; i < budget && m.left.length; i++)
        this.fill(next.f, m.at, m.slant, m.left.pop()!, paint)
      if (m.left.length) return false
      this.making = undefined
      this.maps[2] = this.maps[this.now]!
      this.maps[this.now] = next
      this.at = m.at
      this.slant = m.slant
      return true
    }
    if (turned) {
      const left: Rect[] = []
      const n = 4,
        d = mapSide / n
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++)
          left.push({ x0: i * d, y0: j * d, x1: (i + 1) * d, y1: (j + 1) * d })
      this.making = { at: to, slant: [slant[0], slant[1]], left }
      return false
    }
    const mx = to.x - this.at.x,
      my = to.y - this.at.y
    if (Math.max(Math.abs(mx), Math.abs(my)) < 6 * mapScale) return false
    if (Math.max(Math.abs(mx), Math.abs(my)) > mapSide * 0.6) {
      this.ready = false
      return this.move(c, slant, paint)
    }
    const { gl } = this.kit,
      from = this.maps[this.now]!,
      into = this.maps[1 - this.now]!
    this.kit.bind('depth', from.t)
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.f)
    gl.viewport(0, 0, mapSide, mapSide)
    gl.useProgram(paint.programs.shiftDepth.p)
    gl.uniform2i(paint.programs.shiftDepth.at('origin'), mx, my)
    paint.screen()
    this.now = 1 - this.now
    this.at = to
    for (const r of strips(mx, my, mapSide, mapSide))
      this.fill(into.f, this.at, this.slant, r, paint)
    return true
  }
  private fill(
    f: WebGLFramebuffer,
    at: { x: number; y: number },
    slant: [number, number],
    r: Rect,
    paint: Paint,
  ) {
    const { gl } = this.kit
    gl.bindFramebuffer(gl.FRAMEBUFFER, f)
    gl.viewport(0, 0, mapSide, mapSide)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    paint.shadows(at, slant, r)
    gl.disable(gl.SCISSOR_TEST)
  }
  // 後から着いた地面の影を入れる。
  relay(x: number, y: number, side: number, z0: number, z1: number) {
    if (!this.ready) return
    const range = (from: number, way: number) =>
      [
        Math.floor((from - Math.max(way * z0, way * z1)) * mapScale),
        Math.ceil((from + side - Math.min(way * z0, way * z1)) * mapScale),
      ] as const
    const [x0, x1] = range(x, this.slant[0]),
      [y0, y1] = range(y, this.slant[1])
    this.dirty.push({ x0, y0, x1, y1 })
  }
  // 物が増えたり消えたりした所だけを描き直す。
  mend(item: Item, model: Model) {
    if (!this.ready) return
    if (this.making) {
      // 作りかけの図は、初めからやり直す。
      this.making = undefined
    }
    const b = shadowBounds(item, model.lo, model.hi, this.slant)
    this.dirty.push({
      x0: Math.floor(b.x0) - 1,
      y0: Math.floor(b.y0) - 1,
      x1: Math.ceil(b.x1) + 1,
      y1: Math.ceil(b.y1) + 1,
    })
  }
}
// ずらした後に空く帯。x0 からの向きは描画先と同じ。
function strips(mx: number, my: number, w: number, h: number): Rect[] {
  const out: Rect[] = []
  if (mx > 0) out.push({ x0: w - mx, y0: 0, x1: w, y1: h })
  if (mx < 0) out.push({ x0: 0, y0: 0, x1: -mx, y1: h })
  const x0 = mx < 0 ? -mx : 0,
    x1 = mx > 0 ? w - mx : w
  if (my > 0) out.push({ x0, y0: h - my, x1, y1: h })
  if (my < 0) out.push({ x0, y0: 0, x1, y1: -my })
  return out
}
function shadowBounds(
  it: Item,
  lo: readonly number[],
  hi: readonly number[],
  slant: readonly [number, number],
): Rect {
  const c = Math.cos(it.turn) * it.size,
    s = Math.sin(it.turn) * it.size
  const cx = (lo[0]! + hi[0]!) / 2,
    cy = (lo[1]! + hi[1]!) / 2,
    hw = (hi[0]! - lo[0]!) / 2,
    hd = (hi[1]! - lo[1]!) / 2,
    z0 = it.z + lo[2]! * it.size,
    z1 = it.z + hi[2]! * it.size
  const x = it.x + cx * c - cy * s - (slant[0] * (z0 + z1)) / 2,
    y = it.y + cx * s + cy * c - (slant[1] * (z0 + z1)) / 2
  const w = Math.abs(c) * hw + Math.abs(s) * hd + (Math.abs(slant[0]) * (z1 - z0)) / 2,
    d = Math.abs(s) * hw + Math.abs(c) * hd + (Math.abs(slant[1]) * (z1 - z0)) / 2
  return {
    x0: (x - w) * mapScale,
    y0: (y - d) * mapScale,
    x1: (x + w) * mapScale,
    y1: (y + d) * mapScale,
  }
}
// 部屋の中を見る時に、枝葉の3割より多くが部屋の前に重なる草木か。
function screens(it: Item, m: Model, cut: Cut, angle: number) {
  const r = (Math.min(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1]) / 2) * it.size * 0.7,
    top = m.hi[2] * it.size
  let over = 0
  for (const rise of [0.35, 0.65, 0.95])
    for (const side of [-1, 0, 1])
      over += Number(
        severed(
          cut,
          {
            x: it.x + Math.cos(angle) * r * side,
            y: it.y - Math.sin(angle) * r * side,
            z: it.z + top * rise,
          },
          angle,
        ),
      )
  return over > 2
}
// 建物をまたぐ神の骨。部屋の壁と同じ面で切ると、壁の外に三角の切れ端が残る。
const ribs: ReadonlySet<string> = new Set(['rib0', 'ribVein', 'ribTop'])
function spans(it: Item, { bounds: b }: Model, cut: Cut, angle: number) {
  const c = Math.cos(it.turn) * it.size,
    s = Math.sin(it.turn) * it.size
  for (let i = 0; i < b.length; i += 6) {
    const u = (b[i]! + b[i + 3]!) / 2,
      v = (b[i + 1]! + b[i + 4]!) / 2,
      p = {
        x: it.x + u * c - v * s,
        y: it.y + u * s + v * c,
        z: it.z + ((b[i + 2]! + b[i + 5]!) / 2) * it.size,
      }
    if (severed(cut, p, angle)) return true
  }
  return false
}
function viewBounds(it: Item, lo: readonly number[], hi: readonly number[], v: View): Rect {
  const t = it.turn + v.angle,
    c = Math.cos(it.turn) * it.size,
    s = Math.sin(it.turn) * it.size
  const cx = (lo[0]! + hi[0]!) / 2,
    cy = (lo[1]! + hi[1]!) / 2,
    hw = ((hi[0]! - lo[0]!) / 2) * it.size,
    hd = ((hi[1]! - lo[1]!) / 2) * it.size,
    z0 = it.z + lo[2]! * it.size,
    z1 = it.z + hi[2]! * it.size
  const x = it.x + cx * c - cy * s,
    y = it.y + cx * s + cy * c
  const ca = Math.cos(v.angle),
    sa = Math.sin(v.angle),
    u = x * ca - y * sa,
    q = x * sa + y * ca
  // 部品の軸を画面の向きへ回した時の半幅。
  const a = Math.abs(Math.cos(t)),
    b = Math.abs(Math.sin(t)),
    w = a * hw + b * hd,
    d = b * hw + a * hd,
    sinB = Math.sin(v.tilt),
    cosB = Math.cos(v.tilt)
  return {
    x0: (u - w) * v.k,
    x1: (u + w) * v.k,
    y0: ((q - d) * sinB - z1 * cosB) * v.k,
    y1: ((q + d) * sinB - z0 * cosB) * v.k,
  }
}

// しなる色の帯を、帯の番号の桁で表す。
const supple = ({ only }: Limber) =>
  only
    ? only.reduce((v, t) => v | (t === 'lit' ? 3 << 24 : 1 << ((tone[t] - 1) / steps)), 0) >>> 0
    : 0xffffffff
// 不動の物を描く手続き。背景、日影、天井で共用する。
export class Paint {
  readonly kit: Kit
  readonly programs: Programs
  readonly atlas: Atlas
  readonly ground: Ground
  private blank: WebGLVertexArrayObject
  site: Site | undefined
  layer = 0
  alive: (it: Item) => boolean = () => true
  // 灯りの火が消えている物。
  cold: (it: Item) => boolean = () => false
  // 今の範囲の物。日影は広く、画面は狭く選ぶ。
  private around = new Set<Item>()
  private where = { x: 1e9, y: 1e9, layer: -1 }
  constructor(kit: Kit, programs: Programs, atlas: Atlas, ground: Ground) {
    this.kit = kit
    this.programs = programs
    this.atlas = atlas
    this.ground = ground
    this.blank = kit.gl.createVertexArray()
  }
  screen() {
    const { gl } = this.kit
    gl.bindVertexArray(this.blank)
    gl.depthFunc(gl.ALWAYS)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.depthFunc(gl.LEQUAL)
  }
  // 近くの物を選び、断面を頼んでおく。
  gather(x: number, y: number, layer: number) {
    if (!this.site) return
    if (Math.hypot(x - this.where.x, y - this.where.y) > 6 || layer !== this.where.layer) {
      this.where = { x, y, layer }
      this.layer = layer
      const r = mapMetres / 2 + 12,
        found = [...this.site.itemsNear(layer, x - r, y - r, x + r, y + r, new Set())]
      const far = (it: Item) => (it.x - x) ** 2 + (it.y - y) ** 2
      // 近い物から頼む。
      this.around = new Set(found.toSorted((a, b) => far(a) - far(b)))
      const near = new Map<string, number>()
      for (const it of this.around) if (!near.has(it.part)) near.set(it.part, Math.sqrt(far(it)))
      // 動く部品は不動の物に入らない。近さを知らせないと、物の多い都で最初に諦められる。
      for (const p of pulses) {
        if (layerOf(this.site, p) !== layer) continue
        const d = Math.hypot(p.x - x, p.y - y)
        for (const part of p.parts) near.set(part, Math.min(d, near.get(part) ?? 1e6))
      }
      this.atlas.survey(near)
    }
    for (const it of this.around) if (this.alive(it)) this.atlas.want(it.part)
  }
  private indoors = new WeakMap<Item, boolean>()
  private sheltered(it: Item) {
    let v = this.indoors.get(it)
    if (v === undefined) this.indoors.set(it, (v = !!this.site?.room({ ...it, z: it.z + 0.4 })))
    return v
  }
  reset() {
    this.where = { x: 1e9, y: 1e9, layer: -1 }
  }
  items() {
    return this.around
  }
  private pose(p: Program, it: Item, m: Model, dir: readonly [number, number, number]) {
    const { gl } = this.kit,
      c = Math.cos(it.turn),
      s = Math.sin(it.turn),
      v = it.size / 24
    gl.uniformMatrix3fv(p.at('axes'), false, [c * v, s * v, 0, -s * v, c * v, 0, 0, 0, v])
    const [ox, oy, oz] = m.origin
    gl.uniform3f(
      p.at('root'),
      it.x + (ox * c - oy * s) * it.size,
      it.y + (ox * s + oy * c) * it.size,
      it.z + oz * it.size,
    )
    // 視線を部品の升の向きに直す。
    gl.uniform3f(
      p.at('ray'),
      (dir[0] * c + dir[1] * s) / v,
      (dir[1] * c - dir[0] * s) / v,
      dir[2] / v,
    )
  }
  private runs(m: Model, see: (lo: number[], hi: number[]) => boolean) {
    const { gl } = this.kit
    gl.bindVertexArray(m.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buffer)
    const draw = (from: number, to: number) => {
      for (let i = 0; i < 3; i++)
        gl.vertexAttribPointer(i + 1, 3, gl.UNSIGNED_SHORT, false, 18, from * 18 + i * 6)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, to - from)
    }
    const b = m.bounds,
      n = b.length / 6
    let start = -1
    for (let g = 0; g < n; g++) {
      const o = g * 6
      const ok = see([b[o]!, b[o + 1]!, b[o + 2]!], [b[o + 3]!, b[o + 4]!, b[o + 5]!])
      if (ok && start < 0) start = g
      if (!ok && start >= 0) {
        draw(start * group, g * group)
        start = -1
      }
    }
    if (start >= 0) draw(start * group, m.count)
  }
  shadows(at: { x: number; y: number }, slant: readonly [number, number], r: Rect) {
    const { gl } = this.kit,
      p = this.programs.brickShadow
    const area = {
      x0: r.x0 + at.x - mapSide / 2,
      y0: r.y0 + at.y - mapSide / 2,
      x1: r.x1 + at.x - mapSide / 2,
      y1: r.y1 + at.y - mapSide / 2,
    }
    const aim = (q: Program) => {
      gl.useProgram(q.p)
      gl.uniform1i(q.at('stage'), 1)
      gl.uniform2f(q.at('slant'), slant[0], slant[1])
      gl.uniform3f(q.at('mapping'), at.x, at.y, mapScale)
    }
    aim(this.programs.groundShadow)
    this.ground.cast(this.programs.groundShadow, slant, area)
    aim(p)
    gl.uniform1i(p.at('cutting'), 0)
    gl.enable(gl.CULL_FACE)
    const dir = [-slant[0], -slant[1], -1] as const
    for (const it of this.around) {
      if (!this.alive(it)) continue
      const m = this.atlas.models.get(it.part)
      if (!m || !meets(shadowBounds(it, m.lo, m.hi, slant), area)) continue
      this.pose(p, it, m, dir)
      this.runs(m, (lo, hi) => meets(shadowBounds(it, lo, hi, slant), area))
    }
    gl.disable(gl.CULL_FACE)
  }
  aim(q: Program, v: { k: number; angle: number; tilt: number }, ox: number, oy: number) {
    const { gl } = this.kit
    gl.useProgram(q.p)
    gl.uniform1i(q.at('stage'), 0)
    gl.uniform4f(
      q.at('projection'),
      Math.cos(v.angle),
      -Math.sin(v.angle),
      v.k,
      v.k * Math.sin(v.tilt),
    )
    gl.uniform2f(q.at('offset'), ox, oy)
  }
  cut(q: Program, cut: Cut | undefined) {
    const { gl } = this.kit
    gl.uniform1i(q.at('cutting'), cut?.mode ?? 0)
    if (!cut) return
    gl.uniform3f(q.at('nearA'), ...cut.nearA)
    gl.uniform3f(q.at('nearB'), ...cut.nearB)
    gl.uniform3f(q.at('farA'), ...cut.farA)
    gl.uniform3f(q.at('farB'), ...cut.farB)
    gl.uniform3f(q.at('faceA'), ...cut.faceA)
    gl.uniform3f(q.at('faceB'), ...cut.faceB)
    gl.uniform3f(q.at('levels'), cut.low, cut.ceil, 0)
  }
  // area は画面の画素（下向き）で、描く範囲の外の物を省く。
  surfaces(v: View, ox: number, oy: number, area: Rect, cut = v.cut, skip?: (it: Item) => boolean) {
    const { gl } = this.kit,
      p = this.programs.brick
    this.aim(this.programs.ground, v, ox, oy)
    gl.uniform4f(this.programs.ground.at('scoop'), ...scoop(cut))
    this.ground.draw(this.programs.ground, v, area)
    this.aim(p, v, ox, oy)
    this.cut(p, cut)
    gl.uniform1f(p.at('ghost'), 0)
    const sa = Math.sin(v.angle),
      ca = Math.cos(v.angle),
      cosB = Math.cos(v.tilt)
    const dir = [-sa * cosB, -ca * cosB, -Math.sin(v.tilt)] as const
    gl.enable(gl.CULL_FACE)
    const list: [number, Item, Model][] = []
    for (const it of this.around) {
      if (!this.alive(it) || skip?.(it)) continue
      const m = this.atlas.models.get(it.part)
      if (!m || !meets(viewBounds(it, m.lo, m.hi, v), area)) continue
      if (cut?.mode === 1 && it.part in nature && screens(it, m, cut, v.angle)) continue
      if (cut?.mode === 1 && ribs.has(it.part) && spans(it, m, cut, v.angle)) continue
      list.push([it.x * sa + it.y * ca + it.z * 0.7, it, m])
    }
    list.sort((a, b) => b[0] - a[0])
    for (const [, it, m] of list) {
      this.pose(p, it, m, dir)
      // 草木は、部屋の壁と同じ面で切ると枝葉がまっすぐに断たれる。丸ごと残すか、丸ごと外す。
      if (cut?.mode === 1) gl.uniform1i(p.at('cutting'), it.part in nature ? 0 : 1)
      else if (cut?.only) gl.uniform1i(p.at('cutting'), cut.only(it) ? 2 : 0)
      gl.uniform1i(
        p.at('row'),
        row(it.look, this.cold(it) ? 'cold' : it.lit && v.lit ? 'night' : 'day'),
      )
      // 屋根の下までは風が吹き込まない。
      const limber = this.sheltered(it) ? undefined : partOf(it.part).limber,
        { from = 0, give = 0, low } = limber ?? {}
      gl.uniform3f(
        p.at('limber'),
        it.z + from * it.size,
        low === undefined ? give : -give,
        it.z + (low ?? 0) * it.size,
      )
      if (limber) gl.uniform1ui(p.at('supple'), supple(limber))
      this.runs(m, (lo, hi) => meets(viewBounds(it, lo, hi, v), area))
    }
    gl.disable(gl.CULL_FACE)
  }
}

export class Backdrop {
  kit: Kit
  private paint: Paint
  private sets: Set[]
  private now = 0
  view: View | undefined
  at = { x: 0, y: 0 }
  private making: { view: View; at: { x: number; y: number }; left: Rect[] } | undefined
  private dirty: Rect[] = []
  // 日影の図が変わった。余裕のあるコマでまとめて塗り直す。
  stale = false
  private rested = 0
  // 日影を塗り直している帯。
  private band = bands
  private mended = 0
  private clock = 0
  readonly sun: Chart
  readonly sky: Chart
  bare: {
    albedo: WebGLTexture
    bearing: WebGLTexture
    depth: WebGLTexture
    frame: WebGLFramebuffer
    shading: WebGLFramebuffer
  }
  bareAt: { x: number; y: number; key: string } | undefined
  private dug = scoop()
  private bareHalf = 0
  constructor(kit: Kit, paint: Paint) {
    this.kit = kit
    this.paint = paint
    const { gl } = kit
    this.sun = new Chart(kit, 'sunDepth')
    this.sky = new Chart(kit, 'skyDepth')
    this.sets = [0, 1, 2].map(() => {
      const albedo = kit.plane('albedo', gl.RGBA8, sheetW, sheetH),
        bearing = kit.plane('bearing', gl.RGBA8, sheetW, sheetH),
        depth = kit.plane('depth', gl.DEPTH_COMPONENT24, sheetW, sheetH),
        shade = kit.plane('shade', gl.R8, sheetW, sheetH)
      return {
        albedo,
        bearing,
        depth,
        shade,
        frame: kit.target([albedo, bearing], depth),
        shading: kit.target([shade]),
      }
    })
    const albedo = kit.plane('bareAlbedo', gl.RGBA8, bareSide, bareSide),
      bearing = kit.plane('bareBearing', gl.RGBA8, bareSide, bareSide),
      depth = kit.plane('bareDepth', gl.DEPTH_COMPONENT24, bareSide, bareSide),
      shade = kit.plane('bareShade', gl.R8, bareSide, bareSide)
    this.bare = {
      albedo,
      bearing,
      depth,
      frame: kit.target([albedo, bearing], depth),
      shading: kit.target([shade]),
    }
  }
  get busy() {
    return !!this.making || !this.view || this.dirty.length > 0 || this.band < bands
  }
  static origin(c: Camera) {
    const ca = Math.cos(c.angle),
      sa = Math.sin(c.angle),
      sinB = Math.sin(c.tilt ?? tilt),
      cosB = Math.cos(c.tilt ?? tilt)
    return {
      x: Math.round((c.x * ca - c.y * sa) * c.k),
      y: Math.round(((c.x * sa + c.y * ca) * sinB - c.z * cosB) * c.k),
    }
  }
  bind(i = this.now) {
    const s = this.sets[i]!
    this.kit.bind('albedo', s.albedo)
    this.kit.bind('bearing', s.bearing)
    this.kit.bind('depth', s.depth)
    this.kit.bind('shade', s.shade)
  }
  private area(r: Rect, at: { x: number; y: number }): Rect {
    return {
      x0: r.x0 + at.x - sheetW / 2,
      x1: r.x1 + at.x - sheetW / 2,
      y0: r.y0 + at.y - sheetH / 2,
      y1: r.y1 + at.y - sheetH / 2,
    }
  }
  private fill(i: number, v: View, at: { x: number; y: number }, r: Rect, shade = true) {
    const { gl } = this.kit,
      s = this.sets[i]!
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.frame)
    gl.viewport(sheetW / 2 - span, sheetH / 2 - span, 2 * span, 2 * span)
    gl.enable(gl.SCISSOR_TEST)
    // 帯は上からの画素で数え、描画先では下から数える。
    gl.scissor(r.x0, sheetH - r.y1, r.x1 - r.x0, r.y1 - r.y0)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    this.paint.surfaces(v, -at.x, -at.y, this.area(r, at))
    if (shade) this.shade(i, v, at)
    gl.disable(gl.SCISSOR_TEST)
  }
  private shade(i: number, v: View, at: { x: number; y: number }) {
    const { gl } = this.kit,
      s = this.sets[i]!,
      p = this.paint.programs.shade
    this.bind(i)
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.shading)
    gl.viewport(0, 0, sheetW, sheetH)
    this.paint.aim(p, v, -at.x, -at.y)
    gl.uniform2f(p.at('extent'), sheetW, sheetH)
    this.light(p, v.layer)
    this.paint.screen()
  }
  // 日影を調べる面に、図の位置を渡す。
  light(p: Program, layer: number) {
    const { gl } = this.kit
    this.sun.bind()
    this.sky.bind()
    gl.uniform4f(p.at('sunAt'), this.sun.at.x, this.sun.at.y, ...this.sun.slant)
    gl.uniform2f(p.at('skyAt'), this.sky.at.x, this.sky.at.y)
    gl.uniform1f(p.at('perMetre'), 1 / mapMetres)
    gl.uniform1i(p.at('under'), layer)
  }
  // 物の周りを描き直す。
  mend(it: Item, urgent = false) {
    const m = this.paint.atlas.models.get(it.part)
    if (!m) return
    if (!it.layer) {
      this.sun.mend(it, m)
      this.sky.mend(it, m)
    }
    this.recolor(it, urgent)
  }
  // 形は同じで、色だけが変わった物を塗り直す。
  recolor(it: Item, urgent = false) {
    const m = this.paint.atlas.models.get(it.part)
    if (!m) return
    if (this.view?.layer === it.layer) this.touch(viewBounds(it, m.lo, m.hi, this.view), urgent)
    if (this.making) this.making.left = sheets.slice()
    this.bareAt = undefined
  }
  // 地面の一区画を描き直す。
  relay(x: number, y: number, side: number, z0: number, z1: number) {
    if (!this.view) return
    if (!this.view.layer) this.sun.relay(x, y, side, z0, z1)
    const bounds = (view: View) => {
      const { k, angle, tilt: down } = view,
        sinB = Math.sin(down),
        cosB = Math.cos(down),
        ca = Math.cos(angle),
        sa = Math.sin(angle),
        cx = x + side / 2,
        cy = y + side / 2,
        w = (side / 2) * (Math.abs(ca) + Math.abs(sa))
      const u = cx * ca - cy * sa,
        v = cx * sa + cy * ca
      return {
        x0: (u - w) * k,
        x1: (u + w) * k,
        y0: ((v - w) * sinB - z1 * cosB) * k,
        y1: ((v + w) * sinB - z0 * cosB) * k,
      }
    }
    const here = bounds(this.view)
    this.touch(here)
    // 新しく届いた地面が映る区画だけを、切り替え先の倍率と向きで選び直す。
    const m = this.making
    if (m) {
      const next = bounds(m.view)
      for (const tile of sheets)
        if (!m.left.includes(tile) && meets(this.area(tile, m.at), next)) m.left.unshift(tile)
    }
    const old = this.bareAt
    if (old) {
      const h = bareSide / 2
      if (meets(here, { x0: old.x - h, y0: old.y - h, x1: old.x + h, y1: old.y + h }))
        this.bareAt = undefined
    }
  }
  private touch(b: Rect, urgent = false) {
    const { at } = this
    const r = {
      urgent,
      x0: Math.max(0, Math.floor(b.x0 - at.x + sheetW / 2) - 1),
      x1: Math.min(sheetW, Math.ceil(b.x1 - at.x + sheetW / 2) + 1),
      y0: Math.max(0, Math.floor(b.y0 - at.y + sheetH / 2) - 1),
      y1: Math.min(sheetH, Math.ceil(b.y1 - at.y + sheetH / 2) + 1),
    }
    if (r.x1 > r.x0 && r.y1 > r.y0) this.dirty.push(r)
  }
  redo() {
    this.view = undefined
    this.making = undefined
    this.dirty.length = 0
    this.sun.ready = false
    this.sky.ready = false
    this.bareAt = undefined
    // 時計が前の世界より手前から始まっても、描き直しを待たせない。
    this.mended = -Infinity
  }
  // 画面をすぐに作り替えたら true。溶かして見せる合図に使う。
  update(want: View, camera: Camera, slant: readonly [number, number], clock: number): boolean {
    const { paint, kit } = this,
      { gl } = kit
    const cast = want.layer === 0
    // 部品は続けて届くので、描き直しは間を置いてまとめる。
    const settle = clock - this.mended > 0.15
    // 動いていた部品が背景へ移るコマは空けない。後から届く部品は従来どおりまとめる。
    const urgent = this.dirty.some((r) => r.urgent)
    // コマの間隔が長い時は、切り替えが遅れないように一度に描く量を増やす。
    const share = Math.min(6, Math.max(2, Math.round((clock - this.clock) * 90))),
      strokes = Math.min(bands, Math.max(1, Math.round((clock - this.clock) * 60)))
    this.clock = clock
    if (settle) this.mended = clock
    if (cast) {
      if (this.sun.update(camera, slant, paint, settle || urgent)) this.stale = true
      if (this.sky.update(camera, [0, 0], paint, settle || urgent)) this.stale = true
    }
    const to = Backdrop.origin({ ...camera, k: want.k, angle: want.angle })
    const whole = { x0: 0, y0: 0, x1: sheetW, y1: sheetH }
    if (!this.view || this.view.layer !== want.layer) {
      this.view = want
      this.at = to
      this.making = undefined
      this.dirty.length = 0
      this.fill(this.now, want, to, whole)
      this.bareAt = undefined
      this.band = bands
      this.stale = false
      return true
    }
    let swapped = false
    if (this.view.key !== want.key) {
      const m = this.making
      const far = m && Math.max(Math.abs(m.at.x - to.x), Math.abs(m.at.y - to.y)) > margin - 8
      if (!m || m.view.key !== want.key || far)
        this.making = { view: want, at: to, left: sheets.slice() }
    } else this.making = undefined
    if (this.making) {
      const m = this.making
      // 新しい背景の影は、切り替えるコマで最新の日影の図から一度だけ描く。
      for (let i = 0; i < share && m.left.length; i++)
        this.fill(2, m.view, m.at, m.left.pop()!, false)
      if (!m.left.length) {
        const old = this.sets[this.now]!
        this.sets[this.now] = this.sets[2]!
        this.sets[2] = old
        this.view = m.view
        this.at = m.at
        this.making = undefined
        this.dirty.length = 0
        this.bareAt = undefined
        this.stale = true
        this.rested = -1
        swapped = true
      }
    }
    const v = this.view,
      here = swapped ? to : Backdrop.origin({ ...camera, k: v.k, angle: v.angle })
    const mx = here.x - this.at.x,
      my = here.y - this.at.y,
      far = Math.max(Math.abs(mx), Math.abs(my))
    if (far > margin * 2) {
      this.at = here
      this.dirty.length = 0
      this.fill(this.now, v, here, whole)
      this.bareAt = undefined
      this.band = bands
      this.stale = false
      return true
    }
    if (far > margin / 2) {
      const from = this.now,
        into = 1 - this.now,
        s = this.sets[into]!
      this.bind(from)
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.frame)
      gl.viewport(0, 0, sheetW, sheetH)
      const { shift, shiftOne } = paint.programs
      gl.useProgram(shift.p)
      gl.uniform2i(shift.at('origin'), mx, -my)
      paint.screen()
      if (!swapped) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.shading)
        gl.useProgram(shiftOne.p)
        gl.uniform2i(shiftOne.at('origin'), mx, -my)
        paint.screen()
      }
      this.now = into
      this.at = here
      if (this.band < bands) this.band = 0
      for (const r of this.dirty) {
        r.x0 -= mx
        r.x1 -= mx
        r.y0 -= my
        r.y1 -= my
      }
      for (const r of strips(mx, my, sheetW, sheetH)) this.fill(into, v, here, r, !swapped)
      // 描き足した所だけが新しい日影になるので、間を置かずに残りもそろえる。
      if (this.stale) this.rested = -1
    }
    let patched = false
    if (this.dirty.length && (settle || urgent)) {
      const list = merge(settle ? this.dirty : this.dirty.filter((r) => r.urgent))
      this.dirty = settle ? [] : this.dirty.filter((r) => !r.urgent)
      // 物が切り替わる範囲だけは描き切る。残りは次のコマへ回す。
      if (urgent) list.sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent))
      let left = sheetW * sheetH * 0.5
      for (const r of list) {
        const c = {
          x0: Math.max(0, r.x0),
          y0: Math.max(0, r.y0),
          x1: Math.min(sheetW, r.x1),
          y1: Math.min(sheetH, r.y1),
        }
        if (c.x1 <= c.x0 || c.y1 <= c.y0) continue
        if (left <= 0 && !r.urgent) this.dirty.push(c)
        else {
          left -= (c.x1 - c.x0) * (c.y1 - c.y0)
          // 日影の図も変わった時は、この後で背景全体の影を一度だけ描く。
          this.fill(this.now, v, this.at, c, !this.stale)
          patched = true
        }
      }
    }
    // 描き直した所だけが新しい日影になると、影が四角く途切れて見える。同じコマで残りもそろえる。
    const uneven = patched && this.stale
    // 塗り終える前に初めへ戻すと、コマの間隔が長い時に、上の帯がいつまでも古い影のまま残る。
    if (this.stale && (uneven || (this.band === bands && clock - this.rested > 0.2))) {
      this.stale = false
      this.rested = clock
      this.band = 0
    }
    // 古い面の帯を描いている途中でも、新しい面を影なしでは見せない。
    if (swapped || uneven) {
      this.shade(this.now, v, this.at)
      this.band = bands
      this.reshade()
    } else if (this.band < bands) {
      // 1コマに画面の一部ずつ塗り直し、引っ掛かりを減らす。
      const tall = sheetH / bands
      gl.enable(gl.SCISSOR_TEST)
      const n = Math.min(strokes, bands - this.band)
      gl.scissor(0, tall * this.band, sheetW, tall * n)
      this.shade(this.now, v, this.at)
      gl.disable(gl.SCISSOR_TEST)
      this.band += n
      // 抜いた所だけ古い日影が残ると、体の周りに明るさの違う輪が見える。形は同じなので、日影だけを塗り直す。
      if (this.band === bands) this.reshade()
    }
    return swapped
  }
  private clipBare() {
    const { gl } = this.kit,
      half = this.bareHalf,
      start = bareSide / 2 - half
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(start, start, 2 * half, 2 * half)
  }
  // 日差しが変わった時も、前に透かして描いた範囲だけ影を更新する。
  private reshade() {
    if (!this.bareAt) return
    this.clipBare()
    this.shadeBare(this.bareAt)
    const { gl } = this.kit
    gl.disable(gl.SCISSOR_TEST)
  }
  // 主人公を隠す物を除いた画像。体の周りの狭い範囲だけを描く。
  uncover(x: number, y: number, cut: Cut, key: string, skip: (it: Item) => boolean, wide: boolean) {
    const { gl } = this.kit,
      v = this.view!
    const old = this.bareAt
    // 1人なら半径2 m。網点と縦の伸びを含む1.4倍に、画像を使い回す移動幅を足す。
    const h = bareSide / 2
    const half = wide ? h : Math.min(h, Math.ceil(2 * v.k * 1.4) + 14)
    if (
      old &&
      this.bareHalf >= half &&
      old.key === key + v.key &&
      Math.max(Math.abs(old.x - x), Math.abs(old.y - y)) < 14
    )
      return
    this.bareAt = { x, y, key: key + v.key }
    this.bareHalf = half
    this.clipBare()
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bare.frame)
    gl.viewport(bareSide / 2 - span, bareSide / 2 - span, 2 * span, 2 * span)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    this.paint.surfaces(v, -x, -y, { x0: x - h, y0: y - h, x1: x + h, y1: y + h }, cut, skip)
    this.dug = scoop(cut)
    this.shadeBare({ x, y })
    gl.disable(gl.SCISSOR_TEST)
  }
  // 抜いた所にも、周りと同じ日向と日陰を付ける。
  private shadeBare({ x, y }: { x: number; y: number }) {
    const { gl } = this.kit,
      v = this.view!,
      { albedo, bearing, depth, shading } = this.bare,
      p = this.paint.programs.shade
    this.kit.bind('albedo', albedo)
    this.kit.bind('bearing', bearing)
    this.kit.bind('depth', depth)
    gl.bindFramebuffer(gl.FRAMEBUFFER, shading)
    gl.viewport(0, 0, bareSide, bareSide)
    this.paint.aim(p, v, -x, -y)
    gl.uniform2f(p.at('extent'), bareSide, bareSide)
    gl.uniform4f(p.at('scoop'), ...this.dug)
    this.light(p, v.layer)
    this.paint.screen()
    gl.uniform4f(p.at('scoop'), 0, 0, 0, 0)
  }
}
export const bareSide = 320
// 手前の地面を掘る面と、掘った底の高さ。物だけを抜く時は掘らない。
function scoop(cut?: Cut) {
  const dig = cut?.mode === 2 && !cut.only ? cut : undefined,
    [x, y, k] = dig?.nearA ?? [0, 0, 0]
  return [-x, -y, -k, dig?.ceil ?? 0] as const
}
const sheets = tiles()
function tiles(): Rect[] {
  const out: Rect[] = [],
    n = 4,
    m = 2
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++)
      out.push({
        x0: (sheetW / n) * i,
        x1: (sheetW / n) * (i + 1),
        y0: (sheetH / m) * j,
        y1: (sheetH / m) * (j + 1),
      })
  return out
}
// 重なる矩形をまとめ、同じ所を何度も描かない。
function merge(list: Rect[]): Rect[] {
  const out: Rect[] = []
  for (const r of list) {
    const c = { ...r }
    for (let i = out.length - 1; i >= 0; i--) {
      const o = out[i]!
      if (o.urgent !== c.urgent || !meets(o, c)) continue
      c.x0 = Math.min(o.x0, c.x0)
      c.y0 = Math.min(o.y0, c.y0)
      c.x1 = Math.max(o.x1, c.x1)
      c.y1 = Math.max(o.y1, c.y1)
      out.splice(i, 1)
    }
    out.push(c)
  }
  return out
}
export { partOf }
