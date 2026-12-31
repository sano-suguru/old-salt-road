import type { Survey } from '../world/survey.ts'
import { cells, plot, sunk } from '../world/turf.ts'
import type { Box } from '../world/land.ts'
import type { Kit, Program } from './gl.ts'
import type { Quarry } from './quarry.ts'
import { mapScale, ringMetres } from './shaders/common.ts'

// 主人公の周り64 mの地面。8 mの区画ごとに計算を頼み、着いた区画から描き直す。
type Plot = { data: Uint8Array; tall: number }
const across = ringMetres / plot
const kept = 260
// 区画の手前、中、先のどれに当たるか。
const ranges = [
  [-1, 0],
  [0, plot],
  [plot, plot + 2],
] as const
export class Ground {
  private kit: Kit
  private quarry: Quarry
  private survey: Survey | undefined
  private seats: string[] = Array.from({ length: across * across }, () => '')
  private tall = new Float32Array(across * across)
  private cache = new Map<string, Plot>()
  private asked = new Set<string>()
  // これから移る先。今の周りを頼み終えてから、余った分で頼む。
  private soon: { layer: number; x: number; y: number; r: number }[] = []
  // まだ頼んでいない区画の数。
  private left = 0
  // 計算し直した回数。区画の名前に入れて、古い答えと取り違えないようにする。
  private turns = new Map<string, number>()
  private queue: string[] = []
  private vao: WebGLVertexArrayObject
  private count: number
  layer = 0
  private at = { x: 0, y: 0 }
  private base = new Float32Array(plot * plot * 2)
  // 高さの下限と上限。描く範囲を決めるのに使う。
  private span = new Float32Array(across * across * 2)
  private epoch = 0
  onplot: (x: number, y: number, z0: number, z1: number) => void = () => {}
  constructor(kit: Kit, quarry: Quarry) {
    this.kit = kit
    this.quarry = quarry
    const { gl } = kit,
      wide = ringMetres * 24
    kit.plane('turf', gl.RGBA8, wide, wide)
    kit.plane('base', gl.RG32F, ringMetres, ringMetres)
    this.vao = gl.createVertexArray()
    gl.bindVertexArray(this.vao)
    const v: number[] = []
    for (let j = 0; j < plot; j++)
      for (let i = 0; i < plot; i++)
        v.push(i, j, i + 1, j, i, j + 1, i, j + 1, i + 1, j, i + 1, j + 1)
    this.count = v.length / 2
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  }
  world(survey: Survey) {
    this.survey = survey
    this.seats.fill('')
    this.refresh()
  }
  // 水位や地形が変わった所だけを計算し直す。新しい区画が着くまでは、前の区画を描き続ける。
  refresh(touches?: (layer: number, box: Box) => boolean) {
    if (!touches) {
      this.epoch++
      this.turns.clear()
      this.cache.clear()
      this.asked.clear()
      this.queue.length = 0
      this.soon.length = 0
      return
    }
    for (const k of new Set([...this.cache.keys(), ...this.asked, ...this.seats])) {
      if (!k) continue
      const [, l, i, j] = k.split('/').map(Number),
        x = i! * plot,
        y = j! * plot
      if (k !== this.name(l!, i!, j!) || !touches(l!, [x - 1, y - 1, x + plot + 1, y + plot + 1]))
        continue
      this.cache.delete(k)
      this.asked.delete(k)
      const id = `${l}/${i}/${j}`
      this.turns.set(id, (this.turns.get(id) ?? 0) + 1)
    }
  }
  private name(layer: number, i: number, j: number) {
    const id = `${layer}/${i}/${j}`
    return `${this.epoch}:${this.turns.get(id) ?? 0}/${id}`
  }
  get waiting() {
    return this.asked.size + this.queue.length + this.left
  }
  // 区画の境目をまたぐ位置によって、待つべき区画の総数も変わる。
  progress(x: number, y: number, r: number) {
    let left = 0,
      all = 0
    for (let i = Math.floor((x - r) / plot); i <= Math.floor((x + r) / plot); i++)
      for (let j = Math.floor((y - r) / plot); j <= Math.floor((y + r) / plot); j++) {
        all++
        if (
          this.seats[(i & (across - 1)) + (j & (across - 1)) * across] !==
          this.name(this.layer, i, j)
        )
          left++
      }
    return { left, all }
  }
  foresee(layer: number, x: number, y: number, r: number, urgent = false) {
    // 行き先が決まった時だけ、次の描画を待たずに画面内の区画をまとめて頼む。
    if (urgent) {
      this.ask(layer, x, y, r, true)
      return
    }
    if (this.soon.some((p) => p.layer === layer && Math.hypot(p.x - x, p.y - y) < 1)) return
    this.soon.push({ layer, x, y, r })
  }
  private ask(layer: number, x: number, y: number, r: number, urgent = false) {
    const list: [number, number, number][] = []
    for (let i = Math.floor((x - r) / plot); i <= Math.floor((x + r) / plot); i++)
      for (let j = Math.floor((y - r) / plot); j <= Math.floor((y + r) / plot); j++)
        // まだ何も描いていない所を、描き直す所より先に頼む。
        list.push([
          Math.hypot((i + 0.5) * plot - x, (j + 0.5) * plot - y) +
            (this.drawn(layer, i, j) ? 99 : 0),
          i,
          j,
        ])
    list.sort((a, b) => a[0] - b[0])
    let left = 0
    for (const [, i, j] of list) {
      const k = this.name(layer, i, j)
      if (this.cache.has(k)) {
        this.show(k, layer, i, j)
        continue
      }
      if (this.asked.has(k)) continue
      if (!urgent && !this.quarry.room) {
        left++
        continue
      }
      this.asked.add(k)
      this.quarry.turf(layer, i * plot, j * plot, (d) => {
        this.asked.delete(k)
        if (k !== this.name(layer, i, j)) return
        this.cache.set(k, { data: d.data, tall: d.tall })
        if (this.cache.size > kept) this.cache.delete(this.cache.keys().next().value!)
        this.show(k, layer, i, j)
      })
    }
    return left
  }
  // 新旧を問わず、その区画の絵が出ているか。
  private drawn(layer: number, i: number, j: number) {
    const k = this.seats[(i & (across - 1)) + (j & (across - 1)) * across]!
    return k.endsWith(`/${layer}/${i}/${j}`)
  }
  // 環から外れた区画か。先に頼んだ遠い行き先は、手元に置くだけで描く列に入れない。
  private far(i: number, j: number) {
    const { x, y } = this.at
    return (
      Math.abs((i + 0.5) * plot - x) > ringMetres / 2 ||
      Math.abs((j + 0.5) * plot - y) > ringMetres / 2
    )
  }
  private show(k: string, layer: number, i: number, j: number) {
    if (layer !== this.layer || this.far(i, j)) return
    const at = (i & (across - 1)) + (j & (across - 1)) * across
    if (this.seats[at] === k || this.queue.includes(k)) return
    this.queue.push(k)
  }
  update(layer: number, x: number, y: number, budget: number) {
    // 遠くへ移った直後は画面が暗いので、着いた区画を一度に置く。
    const jumped = layer !== this.layer || Math.hypot(x - this.at.x, y - this.at.y) > ringMetres / 2
    this.at = { x, y }
    if (jumped) {
      this.layer = layer
      this.queue.length = 0
      budget = 64
    }
    const r = ringMetres / 2 - plot / 2
    this.left = this.ask(layer, x, y, r)
    if (!this.left) this.soon = this.soon.filter((p) => this.ask(p.layer, p.x, p.y, p.r) > 0)
    // 環から外れた区画を外す。残すと、隣の新しい区画が端の高さを書けない。
    this.seats.forEach((k, at) => {
      if (!k) return
      const [, l, i, j] = k.split('/').map(Number)
      if (l !== layer || this.far(i!, j!)) this.seats[at] = ''
    })
    for (let n = 0; n < budget && this.queue.length; n++) {
      const k = this.queue.shift()!,
        [, l, a, b] = k.split('/').map(Number),
        p = this.cache.get(k)
      if (!p || l !== layer) continue
      const i = a!,
        j = b!
      // 環から外れた区画は、置く前に捨てる。
      if (this.far(i, j)) continue
      this.place(k, layer, i, j, p)
    }
  }
  private place(k: string, layer: number, i: number, j: number, p: Plot) {
    const { gl } = this.kit,
      u = i & (across - 1),
      v = j & (across - 1),
      at = u + v * across
    gl.activeTexture(gl.TEXTURE0 + 1)
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      u * cells,
      v * cells,
      cells,
      cells,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      p.data,
    )
    const s = this.survey!,
      { base } = this
    const cave = s.caves[layer - 1]
    let lo = 1e9,
      hi = -1e9
    gl.activeTexture(gl.TEXTURE0 + 2)
    // 隣の区画と共有する端と、傾きの計算に使う1 m外側も書く。環の反対側にある遠い区画の値は上書きしない。
    const free = (a: number, b: number) => {
      const old = this.seats[((i + a) & (across - 1)) + ((j + b) & (across - 1)) * across]!
      return !old || old.slice(old.indexOf('/')) === `/${layer}/${i + a}/${j + b}`
    }
    // 区画の境で分ければ、環の端をまたがず、書いてよい範囲だけを長方形で送れる。
    for (const [dy, [y0, y1]] of ranges.entries())
      for (const [dx, [x0, x1]] of ranges.entries()) {
        let n = 0
        for (let b = y0; b < y1; b++)
          for (let a = x0; a < x1; a++) {
            const x = i * plot + a,
              y = j * plot + b
            base[n] = cave ? cave.height(x, y) : s.land.height(x, y)
            base[n + 1] = cave ? cave.water(x, y, s.land.levels) : s.land.water(x, y)
            if (Math.min(a, b) >= 0 && Math.max(a, b) <= plot) {
              lo = Math.min(lo, base[n]!)
              hi = Math.max(hi, base[n]!, base[n + 1]!)
            }
            n += 2
          }
        if ((dx === 1 && dy === 1) || free(dx - 1, dy - 1))
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            (i * plot + x0) & (ringMetres - 1),
            (j * plot + y0) & (ringMetres - 1),
            x1 - x0,
            y1 - y0,
            gl.RG,
            gl.FLOAT,
            base,
          )
      }
    this.tall[at] = p.tall
    this.span[at * 2] = lo
    this.span[at * 2 + 1] = hi + p.tall
    this.seats[at] = k
    // 描く網はいちばん高い壁に合わせて持ち上がる。後から届いた区画も、その高さまで描き直す。
    this.onplot(
      i * plot,
      j * plot,
      lo,
      hi + this.seats.reduce((m, o, n) => (o ? Math.max(m, this.tall[n]!) : m), 0),
    )
  }
  private each(f: (x: number, y: number, at: number) => void) {
    this.seats.forEach((k, at) => {
      if (!k) return
      const [, l, i, j] = k.split('/').map(Number)
      if (l === this.layer) f(i! * plot, j! * plot, at)
    })
  }
  cast(
    p: Program,
    slant: readonly [number, number],
    area: { x0: number; y0: number; x1: number; y1: number },
  ) {
    const { gl } = this.kit
    gl.bindVertexArray(this.vao)
    this.each((x, y, at) => {
      const low = this.span[at * 2]!,
        high = this.span[at * 2 + 1]!
      const out = (from: number, way: number, a: number, b: number) =>
        (from + plot - Math.min(way * low, way * high)) * mapScale < a ||
        (from - Math.max(way * low, way * high)) * mapScale > b
      if (out(x, slant[0], area.x0, area.x1) || out(y, slant[1], area.y0, area.y1)) return
      gl.uniform3f(p.at('plot'), x, y, 0)
      gl.drawArrays(gl.TRIANGLES, 0, this.count)
    })
  }
  draw(
    p: Program,
    v: { k: number; angle: number; tilt: number },
    area: { x0: number; y0: number; x1: number; y1: number },
  ) {
    const { gl } = this.kit,
      ca = Math.cos(v.angle),
      sa = Math.sin(v.angle),
      sinB = Math.sin(v.tilt),
      cosB = Math.cos(v.tilt),
      w = (plot / 2) * (Math.abs(ca) + Math.abs(sa))
    const list: [number, number][] = []
    let tall = 0
    const within = (x: number, y: number, z0: number, z1: number) => {
      const cx = x + plot / 2,
        cy = y + plot / 2,
        u = cx * ca - cy * sa,
        q = cx * sa + cy * ca
      return (
        (u + w) * v.k >= area.x0 &&
        (u - w) * v.k <= area.x1 &&
        ((q + w) * sinB - z0 * cosB) * v.k >= area.y0 &&
        ((q - w) * sinB - z1 * cosB) * v.k <= area.y1
      )
    }
    this.each((x, y, at) => {
      if (within(x, y, this.span[at * 2]!, this.span[at * 2 + 1]!))
        tall = Math.max(tall, this.tall[at]!)
    })
    // 網はどの区画もいちばん高い壁に合わせて持ち上げるので、間引く時も同じ高さで調べる。
    this.each((x, y, at) => {
      if (within(x, y, this.span[at * 2]!, this.span[at * 2 + 1]! - this.tall[at]! + tall))
        list.push([x, y])
    })
    gl.bindVertexArray(this.vao)
    gl.uniform1i(p.at('limit'), Math.ceil((tall / 0.7) * 24 * 1.5) + 30)
    for (const [x, y] of list) {
      gl.uniform3f(p.at('plot'), x, y, Math.max(tall, sunk + 0.04))
      gl.drawArrays(gl.TRIANGLES, 0, this.count)
    }
  }
}
