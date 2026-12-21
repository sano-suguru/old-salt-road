import { start } from '../src/game/simulation'
import { stack } from '../src/game/catalog'
import { generate } from '../src/world/land'
import { createScene } from '../src/view/scene'
import { projection } from '../src/view/projection'
import { viewport, W, H } from '../src/view/pixels'

// 画素の読出しは試験ページだけで行う。最終転送の直前に内部描画先を記録する。
export function exposure() {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  document.body.replaceChildren(canvas)
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const draw = createScene(gl)
  const g = start(generate(518), 518, '従士')
  const gate = g.props.find((p) => p.name === '鉄格子')!
  const c = { x: gate.x - 1.3, y: gate.y + 1.4, k: 16, angle: 30, low: false, alpha: 0 }
  Object.assign(g.player, { x: c.x, y: c.y, floor: gate.floor, angle: 0.41 })
  g.player.items = [
    { ...stack('pike', 'spear'), slot: 'hand' },
    { ...stack('torch', 'torch'), slot: 'off', litUntil: g.time + 600 },
  ]
  let source: WebGLFramebuffer | null = null
  const blit = gl.blitFramebuffer.bind(gl)
  gl.blitFramebuffer = (...args) => {
    if (!gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING))
      source = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
    blit(...args)
  }
  function read(width: number, height: number) {
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    return new Uint32Array(pixels.buffer)
  }
  const capture = () => {
    draw(g, c)
    if (!source) throw Error('内部画面を転送していない')
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
    const internal = read(W, H)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
    return internal
  }
  function movement() {
    const lens = projection(c.angle, c.k)
    const origin = lens.project(c.x, c.y, 0)
    const base = { x: c.x, y: c.y }
    const first = capture()
    let wrong = 0,
      shifted = false
    for (let i = 1; i <= 10; i++) {
      const delta = lens.unproject(i / 10, 0, 0)
      c.x = base.x + delta.x
      c.y = base.y + delta.y
      const dx = Math.round(origin.x + i / 10) - Math.round(origin.x)
      if (dx) shifted = true
      const next = capture()
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W - dx; x++) if (first[y * W + x + dx] !== next[y * W + x]) wrong++
    }
    Object.assign(c, base)
    return { shifted, wrong }
  }
  function orbit() {
    let changed = 0
    const views = []
    for (const k of [12, 16, 24]) {
      c.k = k
      let first: Uint32Array | undefined
      for (const angle of [30, 120, 210, 300, 30]) {
        c.angle = angle
        const pixels = capture()
        if (first && angle === 30) {
          for (let i = 0; i < pixels.length; i++) if (pixels[i] !== first[i]) changed++
        } else {
          first ??= pixels
          const view = viewport(canvas.width, canvas.height)!
          const output = read(canvas.width, canvas.height)
          for (let y = 0; y < canvas.height; y++)
            for (let x = 0; x < canvas.width; x++) {
              const original = pixels[Math.floor(y / view.scale) * W + Math.floor(x / view.scale)]!
              if (output[y * canvas.width + x] !== original) throw Error(`拡大時に混色 ${x},${y}`)
            }
          views.push(new Set(pixels).size)
        }
      }
    }
    return { changed, views }
  }
  const drift = movement()
  const turns = orbit()
  return { drift, turns, error: gl.getError() }
}
