import { internal, type RecordPair } from './frames'
import swatches from '../data/swatches.json'
import { W, H, present, pointer } from '../src/view/pixels'

// ゲームの最終転送に1画素の格子と色見本を渡す。照合と読出しはこのページに限る。
export function lattice(record?: RecordPair) {
  const canvas = document.createElement('canvas')
  document.body.replaceChildren(canvas)
  canvas.style.width = '847.5px'
  canvas.style.height = '537.25px'
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const paint = Object.values(swatches.palette).map((hex) => Number.parseInt(hex, 16))
  const colors = new Uint8Array(W * H * 4)
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const v =
        (i + j) % 2 ? 0xffffff : paint[(Math.floor(i / 20) + Math.floor(j / 15)) % paint.length]!
      const at = 4 * (j * W + i)
      colors[at] = v >> 16
      colors[at + 1] = v >> 8
      colors[at + 2] = v
      colors[at + 3] = 255
    }
  const tile = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tile)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, colors)
  const fbo = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tile, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  const original = new Uint32Array(colors.buffer)
  const outputs: Record<string, string> = {}
  let count = 0
  for (const [width, height, n] of [
    [640, 360, 1],
    [1280, 720, 2],
    [1366, 768, 2],
    [1367, 769, 2],
    [1920, 1080, 3],
    [2560, 1440, 4],
    [3440, 1440, 4],
    [3840, 2160, 6],
  ] as const) {
    canvas.width = width
    canvas.height = height
    gl.clearColor(1, 0, 1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const v = present(gl, fbo)
    if (!v || v.scale !== n || v.width !== width || v.height !== height)
      throw Error('出力寸法 ' + width)
    const left = Math.floor((width - n * W) / 2)
    const top = Math.floor((height - n * H) / 2)
    const rgba = new Uint8Array(width * height * 4)
    const pixels = new Uint32Array(rgba.buffer)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
    if (gl.getError()) throw Error('読出し失敗 ' + width)
    for (let y = 0; y < height; y++) {
      const j = Math.floor((y - top) / n)
      for (let x = 0; x < width; x++) {
        const i = Math.floor((x - left) / n)
        const pos = (height - 1 - y) * width + x
        if (i < 0 || i >= W || j < 0 || j >= H) {
          if (rgba[pos * 4] || rgba[pos * 4 + 1] || rgba[pos * 4 + 2] || rgba[pos * 4 + 3] !== 255)
            throw Error('余白が残った ' + [width, x, y])
        } else if (pixels[pos] !== original[(H - 1 - j) * W + i])
          throw Error('色が混ざった ' + [width, x, y])
      }
    }
    if (record) record('P01-' + width, gl, internal(gl, fbo))
    const box = canvas.getBoundingClientRect()
    for (const x of [-0.5, 0.5, W * n - 0.5, W * n + 0.5])
      for (const y of [-0.5, 0.5, H * n - 0.5, H * n + 0.5]) {
        const p = pointer(
          v,
          box,
          box.left + (box.width * (left + x)) / width,
          box.top + (box.height * (top + y)) / height,
        )
        if (x < 0 || y < 0 || x > W * n || y > H * n) {
          if (p) throw Error('画面端の誤選択 ' + width)
        } else if (!p || Math.hypot(p.x - x / n, p.y - y / n) > 0.000001)
          throw Error('四隅の入力 ' + width)
      }
    if (width === W || width === 1367) outputs[width] = canvas.toDataURL().split(',')[1]!
    count += width * height
  }
  return { count, outputs }
}
