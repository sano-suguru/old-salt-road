import { H, W, present } from './view/pixels.ts'
import { palette, samples } from '../data/swatches.json'

const canvas = document.querySelector('canvas')!
const select = document.querySelector('select')!
const status = document.querySelector('p')!
const colors: Record<string, string> = palette
const context = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })

// 仕様書20Cの見本を内部画面に描き、WebGL 2 で転送する。
function showSamples(gl: WebGL2RenderingContext) {
  const frame = gl.createFramebuffer()
  const buffer = gl.createRenderbuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
  gl.bindRenderbuffer(gl.RENDERBUFFER, buffer)
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W, H)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer)
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('画素見本の描画バッファを作成できませんでした')
  }

  function draw() {
    const sample = samples[select.selectedIndex]
    if (!sample) throw new Error('画素見本が選択されていません')
    const [name, rows] = sample
    if (typeof name !== 'string' || !Array.isArray(rows) || !rows[0])
      throw new Error('見本の形式が不正です')
    const size = 16
    const left = (W - rows[0].length * size) / 2
    const top = (H - rows.length * size) / 2
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.clearColor(0.13, 0.14, 0.13, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.SCISSOR_TEST)
    for (const [y, row] of rows.entries()) {
      for (let x = 0; x < row.length; x++) {
        const token = row.charAt(x)
        if (token === '.') continue
        const color = colors[token]
        if (!color) throw new Error(`未定義の色です（${token}）`)
        const rgb = Number.parseInt(color, 16)
        gl.scissor(left + x * size, H - top - (y + 1) * size, size, size)
        gl.clearColor((rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
    }
    present(gl, frame)
    status.textContent = `${name}　／　16 × 16 px　／　WebGL 2`
  }

  for (const [name] of samples) select.add(new Option(String(name)))
  select.addEventListener('change', draw)
  draw()
}

if (context) showSamples(context)
else status.textContent = 'WebGL 2 を利用できません。ブラウザの設定を確認してください。'
