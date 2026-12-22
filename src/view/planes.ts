import { layers as bodyLayers } from './slices'
import { size, mat } from './palette'

// 20。地形の配列の後ろを使う。小物用の層は等寸で、使う矩形だけを転送する。
// 画素のない部分は上面も影も捨てる。側面は露出した矩形を別にまとめる。
export const base = Object.keys(mat).length
// 最初の配列だけに共通素材を置き、追加分では家具のための8層だけを確保する。
export const capacity = (limit: number) => Math.min(base + 8, limit)
// タイトルと復旧時にも確認する。まだ材質や描画先は作らない。
export function depthLimit(gl: WebGL2RenderingContext) {
  const layers = capacity(gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS))
  const side = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  return layers >= Math.max(base + 1, bodyLayers) && side >= Math.max(size, 1024) ? layers : 0
}

export type Plane = {
  z: number
  w: number
  h: number
  // 一層内の位置、寸法、素材と色。木目の始点は従来の矩形とそろえる。
  parts: { x: number; y: number; w: number; h: number; color: number; material: number }[]
}

export function bake(plane: Plane, tiles: Uint8Array) {
  const pixels = new Uint8ClampedArray(4 * plane.w * plane.h)
  for (const part of plane.parts) {
    const { color, material } = part
    for (let y = 0; y < part.h; y++)
      for (let x = 0; x < part.w; x++) {
        const i = 4 * ((part.y + y) * plane.w + part.x + x)
        const j = 4 * (material * size * size + y * size + x)
        pixels[i] = ((color >> 16) * tiles[j]!) / 255
        pixels[i + 1] = (((color >> 8) & 255) * tiles[j + 1]!) / 255
        pixels[i + 2] = ((color & 255) * tiles[j + 2]!) / 255
        pixels[i + 3] = 255
      }
  }
  return pixels
}

// 一つの視点につき、同じ断面を描く位置と回転だけ蓄える。
const stride = 12
export class Planes {
  images: Plane[] = []
  data = new Float32Array(128 * stride)
  count = 0
  held = 0
  put(image: Plane, x: number, y: number, z: number, a: number, b: number, w: number, h: number) {
    if (this.count * stride >= this.data.length) {
      const next = new Float32Array(this.data.length * 2)
      next.set(this.data)
      this.data = next
    }
    const v = this.data
    let i = this.count * stride
    this.images[this.count++] = image
    // 層番号は転送先の配列で決まる。
    i++
    v[i++] = 0xffffff
    v[i++] = image.w / size
    v[i++] = image.h / size
    v[i++] = x
    v[i++] = y
    v[i++] = z
    v[i++] = 0
    v[i++] = w * a
    v[i++] = w * b
    v[i++] = -h * b
    v[i] = h * a
  }
}

// 小さな断面をそのまま一層ずつ確保すると128×128の大半が透明になる。
// 同じ大きさの枠を層に並べて、柄の端には隣の断面が来ないようにする。
export class Shelves {
  private next = 0
  private bins = new Map<number, { page: number; layer: number; index: number }>()
  private readonly limit: number
  constructor(limit: number) {
    this.limit = limit
  }
  place(w: number, h: number) {
    const side = Math.max(w, h)
    if (side > size) throw Error('断面の寸法が大きすぎます')
    const span = side <= 30 ? 32 : side <= 62 ? 64 : size
    const row = size / span
    let bin = this.bins.get(span)
    if (!bin || bin.index === row * row) {
      const room = this.limit - base
      const page = Math.floor(this.next / room)
      bin = { page, layer: (page === 0 ? base : 0) + (this.next % room), index: 0 }
      this.next++
      this.bins.set(span, bin)
    }
    const slot = bin.index++
    return {
      page: bin.page,
      layer: bin.layer,
      x: (slot % row) * span,
      y: Math.floor(slot / row) * span,
    }
  }
}
type Entry = ReturnType<Shelves['place']>

const group = (texture: WebGLTexture) => ({
  texture,
  data: new Float32Array(128 * stride),
  count: 0,
})

export function preparePlanes(
  gl: WebGL2RenderingContext,
  sun: WebGLProgram,
  lit: WebGLProgram,
  tiles: Uint8Array,
  first: WebGLTexture,
  allocate: () => WebGLTexture,
  limit: number,
) {
  const locations = new Map(
    [sun, lit].map((program) => [program, gl.getUniformLocation(program, 'spacing')]),
  )
  const bank = [group(first)]
  const slots = new WeakMap<Plane, Entry>()
  const shelves = new Shelves(limit)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i + 1)
    gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 4 * stride, 16 * i)
    gl.vertexAttribDivisor(i + 1, 1)
  }
  // 荷樽が並んでも、同じ寸法・同じ色の画像を確保するのは一度だけ。
  return (program: WebGLProgram, list: Planes | undefined, start = 0, end = list?.count ?? 0) => {
    if (!list || start >= end) return
    gl.activeTexture(gl.TEXTURE0)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.uniform1i(locations.get(program)!, -1)
    for (let i = start; i < end; i++) {
      const image = list.images[i]!
      let slot = slots.get(image)
      if (!slot) {
        slot = shelves.place(image.w, image.h)
        if (!bank[slot.page]) bank.push(group(allocate()))
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, bank[slot.page]!.texture)
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          slot.x,
          slot.y,
          slot.layer,
          image.w,
          image.h,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          bake(image, tiles),
        )
        slots.set(image, slot)
      }
      const page = bank[slot.page]!
      const to = page.count++ * stride
      if (to >= page.data.length) {
        const next = new Float32Array(page.data.length * 2)
        next.set(page.data)
        page.data = next
      }
      const data = page.data
      for (let j = 1; j < stride; j++) data[to + j] = list.data[i * stride + j]!
      // 追加配列の0番と地面の0番を区別する。断面の材質番号は base + 実際の層。
      data[to] = base + slot.layer
      data[to + 7] = slot.x + size * slot.y
    }
    // 複数の配列を交互に参照する街路でも、配列ごとに一度だけ描く。
    for (const page of bank) {
      if (!page.count) continue
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, page.texture)
      gl.bufferData(gl.ARRAY_BUFFER, page.data, gl.STREAM_DRAW, 0, page.count * stride)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, page.count)
      page.count = 0
    }
    if (bank.length > 1) gl.bindTexture(gl.TEXTURE_2D_ARRAY, first)
    gl.uniform1i(locations.get(program)!, 0)
  }
}
