import { cell } from '../art/bake.ts'
import type { Kit } from './gl.ts'
import type { PartData, Quarry } from './quarry.ts'

// 部品の断面の置き場。3次元テクスチャを16画素の升に分け、使わなくなった部品から空ける。
const room = { w: 512, d: 512, h: 320 } as const
const page = 16
const columns = room.w / page,
  lines = room.d / page
export const group = 48
export type Model = {
  name: string
  origin: readonly [number, number, number]
  count: number
  vao: WebGLVertexArrayObject
  buffer: WebGLBuffer
  // まとめて見えるかを調べる塊の並びと、その範囲（m）。
  bounds: Float32Array
  lo: [number, number, number]
  hi: [number, number, number]
  seats: number[]
  used: number
}
type Loading = {
  d: PartData
  seats: number[]
  at: number
  offset: number
  order: number[]
  offsets: Uint32Array
}
export class Atlas {
  private kit: Kit
  private quarry: Quarry
  private free: number[] = []
  // 大きさの級ごとに、空きのある升と使用中の印を持つ。
  private open = new Map<number, number[]>()
  private marks = new Map<number, { kind: number; mask: number }>()
  readonly models = new Map<string, Model>()
  private loading: Loading[] = []
  private asked = new Set<string>()
  private readonly stale = new Set<string>()
  // 主人公から、その部品を使ういちばん近い物までの距離。入りきらない時は遠い物を諦める。
  private near = new Map<string, number>()
  private skipped = new Set<string>()
  private cube: WebGLBuffer
  clock = 0
  // 置き終えた部品の名前。背景の描き直しに使う。
  fresh: string[] = []
  constructor(kit: Kit, quarry: Quarry, cube: WebGLBuffer) {
    this.kit = kit
    this.quarry = quarry
    this.cube = cube
    const { gl } = kit
    kit.texture('bricks', gl.TEXTURE_3D, gl.RG8, room.w, room.d, room.h)
    for (let i = columns * lines * (room.h / page) - 1; i >= 0; i--) this.free.push(i)
  }
  get full() {
    return 1 - this.free.length / (columns * lines * (room.h / page))
  }
  private seat(w: number, d: number, h: number): number | undefined {
    const kind = (w > 8 ? 1 : 0) | (d > 8 ? 2 : 0) | (h > 8 ? 4 : 0)
    if (kind === 7) {
      const p = this.free.pop()
      if (p !== undefined) this.marks.set(p, { kind, mask: 1 })
      return p === undefined ? undefined : p * 8
    }
    let list = this.open.get(kind)
    if (!list) this.open.set(kind, (list = []))
    if (!list.length) {
      const p = this.free.pop()
      if (p === undefined) return undefined
      this.marks.set(p, { kind, mask: 0 })
      list.push(p)
    }
    const p = list.at(-1)!,
      m = this.marks.get(p)!
    for (let s = 0; s < 8; s++) {
      // 大きい向きには、半分に分けた後ろ側の席がない。
      if (s & kind || m.mask & (1 << s)) continue
      m.mask |= 1 << s
      let more = false
      for (let t = s + 1; t < 8; t++) if (!(t & kind) && !(m.mask & (1 << t))) more = true
      for (let t = 0; t < s; t++) if (!(t & kind) && !(m.mask & (1 << t))) more = true
      if (!more) list.pop()
      return p * 8 + s
    }
    list.pop()
    return this.seat(w, d, h)
  }
  private leave(seat: number) {
    const p = seat >> 3,
      m = this.marks.get(p)!
    const whole = m.mask
    m.mask &= ~(1 << (seat & 7))
    if (!m.mask) {
      this.marks.delete(p)
      this.free.push(p)
      const list = this.open.get(m.kind)
      const i = list?.indexOf(p) ?? -1
      if (i >= 0) list!.splice(i, 1)
    } else if (m.kind !== 7) {
      const list = this.open.get(m.kind)!
      if (!list.includes(p) && whole) list.push(p)
    }
  }
  static place(seat: number): [number, number, number] {
    const p = seat >> 3
    return [
      (p % columns) * page + (seat & 1 ? 8 : 0),
      (Math.floor(p / columns) % lines) * page + (seat & 2 ? 8 : 0),
      Math.floor(p / (columns * lines)) * page + (seat & 4 ? 8 : 0),
    ]
  }
  // 周りの物を選び直した時に、部品ごとの近さを受け取る。
  survey(near: Map<string, number>) {
    this.near = near
    this.skipped.clear()
    // 前の場所の部品は、使った直後でも空けられるようにする。残すと、移った先の建物が入らない。
    // 今も見えている物は、次のコマで使用中に戻る。
    for (const m of this.models.values()) if (!near.has(m.name)) m.used = -1e6
  }
  // 階を移ったら前の階の転送を打ち切る。移動先でも使う部品は途中から続ける。
  changeLayer() {
    for (const name of this.asked) if (!this.models.has(name)) this.stale.add(name)
  }
  // 使う部品を頼む。置き終えていれば返す。
  want(name: string): Model | undefined {
    const m = this.models.get(name)
    if (m) {
      m.used = this.clock
      return m
    }
    this.stale.delete(name)
    if (!this.asked.has(name) && !this.skipped.has(name))
      if (
        this.quarry.part(name, (d) => {
          if (this.stale.delete(name)) {
            this.asked.delete(name)
            return
          }
          const n = d.table.length / 6
          // 近い塊どうしを並べ、まとめて見えるかを調べられるようにする。
          const key = (i: number) => {
            const x = d.table[i * 6]! >> 6,
              y = d.table[i * 6 + 1]! >> 6,
              z = d.table[i * 6 + 2]! >> 6
            let k = 0
            for (let b = 0; b < 6; b++)
              k |= (((x >> b) & 1) | (((y >> b) & 1) << 1) | (((z >> b) & 1) << 2)) << (b * 3)
            return k
          }
          const keys = Array.from({ length: n }, (_, i) => key(i)),
            offsets = new Uint32Array(n)
          for (let i = 0, o = 0; i < n; i++) {
            offsets[i] = o
            o += d.table[i * 6 + 3]! * d.table[i * 6 + 4]! * d.table[i * 6 + 5]! * 2
          }
          this.loading.push({
            d,
            seats: [],
            at: 0,
            offset: 0,
            offsets,
            order: Array.from({ length: n }, (_, i) => i).toSorted((a, b) => keys[a]! - keys[b]!),
          })
        })
      )
        this.asked.add(name)
    return undefined
  }
  waiting(name: string) {
    return !this.models.has(name) && !this.skipped.has(name)
  }
  get busy() {
    return this.asked.size
  }
  // 1コマに送る量を限り、画面を止めない。
  feed(budget: number) {
    const { gl } = this.kit
    if (!this.loading.length) return
    this.kit.gl.activeTexture(gl.TEXTURE0 + 3)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    while (budget > 0 && this.loading.length) {
      const job = this.loading[0]!
      if (this.stale.size && this.stale.delete(job.d.name)) {
        this.loading.shift()
        for (const s of job.seats) this.leave(s)
        this.asked.delete(job.d.name)
        continue
      }
      const { table, data } = job.d,
        i = job.order[job.at]!
      const w = table[i * 6 + 3]!,
        d = table[i * 6 + 4]!,
        h = table[i * 6 + 5]!
      let seat = this.seat(w, d, h)
      while (seat === undefined && this.evict(job.d.name)) seat = this.seat(w, d, h)
      if (seat === undefined) {
        this.loading.shift()
        for (const s of job.seats) this.leave(s)
        this.asked.delete(job.d.name)
        this.skipped.add(job.d.name)
        continue
      }
      gl.texSubImage3D(
        gl.TEXTURE_3D,
        0,
        ...Atlas.place(seat),
        w,
        d,
        h,
        gl.RG,
        gl.UNSIGNED_BYTE,
        data,
        job.offsets[i],
      )
      job.seats.push(seat)
      budget -= 1 + (w * d * h) / 4096
      if (++job.at === job.order.length) {
        this.loading.shift()
        this.finish(job)
      }
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  }
  // 今は使わない物を先に、次に頼まれた物より遠い物を空ける。
  private evict(by: string) {
    let old: Model | undefined,
      worst = (this.near.get(by) ?? 1e6) + 4
    for (const m of this.models.values()) {
      const far =
        m.used < this.clock - 90 ? 1e6 + this.clock - m.used : (this.near.get(m.name) ?? 0)
      if (far > worst) {
        worst = far
        old = m
      }
    }
    if (!old) return false
    this.drop(old)
    if (worst < 1e6) this.skipped.add(old.name)
    return true
  }
  private drop(m: Model) {
    const { gl } = this.kit
    for (const s of m.seats) this.leave(s)
    gl.deleteBuffer(m.buffer)
    gl.deleteVertexArray(m.vao)
    this.models.delete(m.name)
    this.asked.delete(m.name)
  }
  private finish(job: Loading) {
    const { gl } = this.kit,
      { table, name, origin } = job.d,
      n = job.order.length
    const rows = new Uint16Array(n * 9),
      bounds = new Float32Array(Math.ceil(n / group) * 6)
    const lo: [number, number, number] = [1e9, 1e9, 1e9],
      hi: [number, number, number] = [-1e9, -1e9, -1e9]
    for (let g = 0; g < bounds.length; g += 6) bounds.set([1e9, 1e9, 1e9, -1e9, -1e9, -1e9], g)
    job.order.forEach((i, k) => {
      const at = i * 6,
        g = Math.floor(k / group) * 6
      rows.set(table.subarray(at, at + 6), k * 9)
      rows.set(Atlas.place(job.seats[k]!), k * 9 + 6)
      for (let j = 0; j < 3; j++) {
        const a = origin[j]! + table[at + j]! * cell,
          b = a + table[at + 3 + j]! * cell
        bounds[g + j] = Math.min(bounds[g + j]!, a)
        bounds[g + 3 + j] = Math.max(bounds[g + 3 + j]!, b)
        lo[j] = Math.min(lo[j]!, a)
        hi[j] = Math.max(hi[j]!, b)
      }
    })
    const vao = gl.createVertexArray(),
      buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cube)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, rows, gl.STATIC_DRAW)
    for (let i = 1; i < 4; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribDivisor(i, 1)
    }
    this.models.set(name, {
      name,
      origin,
      count: n,
      vao,
      buffer,
      bounds,
      lo,
      hi,
      seats: job.seats,
      used: this.clock,
    })
    this.fresh.push(name)
  }
}
