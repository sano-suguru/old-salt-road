import { W, H, viewport } from '../src/view/pixels'

// テスト用のPNGではWebGLのピクセルを上下反転し、左上を原点にする。
// 絵を再描画せず、同じ転送の読出し元と出力を対にして残す。
export type Pair = { name: string; inner: string; outer: string; width: number; height: number }
export type RecordPair = (name: string, gl: WebGL2RenderingContext, pixels: Uint32Array) => void
export function readPixels(gl: WebGL2RenderingContext, w: number, h: number) {
  const bytes = new Uint8Array(w * h * 4)
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
  if (gl.getError()) throw Error('画素を読み出せない')
  return new Uint32Array(bytes.buffer)
}
export function internal(gl: WebGL2RenderingContext, source: WebGLFramebuffer) {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
  try {
    return readPixels(gl, W, H)
  } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
  }
}
export function monitor(gl: WebGL2RenderingContext) {
  let source: WebGLFramebuffer | null = null
  const blit = gl.blitFramebuffer.bind(gl)
  gl.blitFramebuffer = (...args) => {
    if (!gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING))
      source = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    blit(...args)
  }
  return () => {
    if (!source) throw Error('内部画面を転送していない')
    return internal(gl, source)
  }
}
export function album() {
  const pairs: Pair[] = []
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  function png(pixels: Uint32Array, width: number, height: number) {
    canvas.width = width
    canvas.height = height
    const image = ctx.createImageData(width, height)
    const output = new Uint32Array(image.data.buffer)
    for (let y = 0; y < height; y++)
      output.set(pixels.subarray(y * width, (y + 1) * width), (height - 1 - y) * width)
    ctx.putImageData(image, 0, 0)
    return canvas.toDataURL().split(',')[1]!
  }
  const record: RecordPair = (name, gl, pixels) => {
    const width = gl.drawingBufferWidth,
      height = gl.drawingBufferHeight
    const v = viewport(width, height)
    if (!v || pairs.some((p) => p.name === name)) throw Error(name)
    const output = readPixels(gl, width, height)
    for (let y = 0; y < v.h; y++)
      for (let x = 0; x < v.w; x++)
        if (
          output[(y + v.glY) * width + x + v.x] !==
          pixels[Math.floor(y / v.scale) * W + Math.floor(x / v.scale)]
        )
          throw Error('画素が違う ' + [name, x, y])
    pairs.push({ name, width, height, inner: png(pixels, W, H), outer: png(output, width, height) })
  }
  return { pairs, record }
}

// RGBA8の明るさを0〜255で比較する。
export const luma = (v: number) =>
  ((v & 255) * 54 + ((v >>> 8) & 255) * 183 + ((v >>> 16) & 255) * 19) / 256
// 色ごとの差のうち最も大きいもの。
export const apart = (a: number, b: number) =>
  Math.max(...[0, 8, 16].map((n) => Math.abs(((a >> n) & 255) - ((b >> n) & 255))))
