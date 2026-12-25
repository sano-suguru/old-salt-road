import { stride, type Volume, type Volumes } from '../body/core/volume.ts'
import type { Kit } from './gl.ts'

// 人物と敵の断面の置き場。棚がいっぱいになったら空け、描く分だけ詰め直す。
const room = { w: 256, d: 256, h: 128 } as const
class Racks {
  private slabs: { z: number; h: number; rows: { y: number; d: number; x: number }[] }[] = []
  private top = 0
  place(w: number, d: number, h: number) {
    const height = Math.ceil(h / 4) * 4,
      depth = Math.ceil(d / 4) * 4
    if (w > room.w || depth > room.d || height > room.h) throw Error('断面の寸法が大きすぎます')
    const fresh = this.top + height <= room.h
    // 新しい段を作れなくなったら、高さや奥行きの合わない段の空きも使う。
    for (const slack of fresh ? [8] : [8, Infinity])
      for (const slab of this.slabs) {
        if (slab.h < h || slab.h > height + slack) continue
        for (const row of slab.rows)
          if (row.d >= d && row.d <= depth + slack && row.x + w <= room.w) {
            const { x } = row
            row.x += w
            return [x, row.y, slab.z] as const
          }
        const last = slab.rows.at(-1)!,
          y = last.y + last.d
        if (y + depth <= room.d) {
          slab.rows.push({ y, d: depth, x: w })
          return [0, y, slab.z] as const
        }
      }
    if (!fresh) return undefined
    const z = this.top
    this.slabs.push({ z, h: height, rows: [{ y: 0, d: depth, x: w }] })
    this.top += height
    return [0, 0, z] as const
  }
}
export class Crowd {
  private kit: Kit
  private racks = new Racks()
  private epoch = 0
  private seats = new WeakMap<Volume, { epoch: number; at: readonly [number, number, number] }>()
  private vao: WebGLVertexArrayObject
  private buffer: WebGLBuffer
  constructor(kit: Kit, cube: WebGLBuffer) {
    this.kit = kit
    const { gl } = kit
    kit.texture('colors', gl.TEXTURE_3D, gl.RGBA8, room.w, room.d, room.h)
    kit.texture('normals', gl.TEXTURE_3D, gl.RGBA8, room.w, room.d, room.h)
    this.vao = gl.createVertexArray()
    this.buffer = gl.createBuffer()
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, cube)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    for (let i = 0; i < 7; i++) {
      gl.enableVertexAttribArray(i + 1)
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, stride * 4, i * 16)
      gl.vertexAttribDivisor(i + 1, 1)
    }
  }
  private seat(model: Volume) {
    const old = this.seats.get(model)
    if (old?.epoch === this.epoch) return old.at
    const at = this.racks.place(model.w, model.d, model.h)
    if (!at) return undefined
    const { gl } = this.kit
    for (const [slot, data] of [
      [4, model.colors],
      [5, model.normals],
    ] as const) {
      gl.activeTexture(gl.TEXTURE0 + slot)
      gl.texSubImage3D(
        gl.TEXTURE_3D,
        0,
        ...at,
        model.w,
        model.d,
        model.h,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        data,
      )
    }
    this.seats.set(model, { epoch: this.epoch, at })
    return at
  }
  draw(list: Volumes, start = 0, stop = list.count) {
    const { gl } = this.kit
    let from = start
    gl.enable(gl.CULL_FACE)
    while (from < stop) {
      let end = from
      for (; end < stop; end++) {
        const at = this.seat(list.models[end]!)
        if (!at) break
        list.data.set(at, end * stride + 12)
      }
      if (end > from) {
        gl.bindVertexArray(this.vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
        gl.bufferData(
          gl.ARRAY_BUFFER,
          list.data,
          gl.STREAM_DRAW,
          from * stride,
          (end - from) * stride,
        )
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, end - from)
      }
      if (end < stop) {
        this.racks = new Racks()
        this.epoch++
      }
      from = end
    }
    gl.disable(gl.CULL_FACE)
  }
}
