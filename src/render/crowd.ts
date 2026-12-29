import { stride, type Volume, type Volumes } from '../body/core/volume.ts'
import { least } from '../core/math.ts'
import type { Kit } from './gl.ts'

// 人物と敵の断面の置き場。いっぱいになったら空け、描く分だけ詰め直す。
export const room = { w: 256, d: 256, h: 128 } as const
type Box = { x: number; y: number; z: number; w: number; d: number; h: number }
class Racks {
  private free: Box[] = [{ x: 0, y: 0, z: 0, ...room }]
  // 収まる中でいちばん小さい空きに置き、残りを上、奥、横の3つの空きに分ける。
  place(w: number, d: number, h: number) {
    if (w > room.w || d > room.d || h > room.h) throw Error('断面の寸法が大きすぎます')
    const box = least(
      this.free.filter((b) => b.w >= w && b.d >= d && b.h >= h),
      (b) => b.w * b.d * b.h,
    )
    if (!box) return undefined
    const { x, y, z } = box
    this.free.splice(
      this.free.indexOf(box),
      1,
      ...[
        { ...box, z: z + h, h: box.h - h },
        { ...box, y: y + d, d: box.d - d, h },
        { ...box, x: x + w, w: box.w - w, d, h },
      ].filter((b) => b.w > 3 && b.d > 3 && b.h > 3),
    )
    return [x, y, z] as const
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
    if (at) this.load(model, at)
    return at
  }
  // 1コマ分を背の高い順に詰める。来た順に詰めると空きが細切れになり、毎コマ空けて送り直すことになる。
  private pack(list: Volumes) {
    const racks = new Racks(),
      models = [...new Set(list.models.slice(0, list.count))].toSorted(
        (a, b) => b.h - a.h || b.d - a.d,
      ),
      spots = models.map((m) => racks.place(m.w, m.d, m.h))
    if (!spots.every((at) => at !== undefined)) return false
    this.racks = racks
    this.epoch++
    for (const [i, m] of models.entries()) this.load(m, spots[i]!)
    return true
  }
  private load(model: Volume, at: readonly [number, number, number]) {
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
      if (end < stop && !this.pack(list)) {
        this.racks = new Racks()
        this.epoch++
      }
      from = end
    }
    gl.disable(gl.CULL_FACE)
  }
}
