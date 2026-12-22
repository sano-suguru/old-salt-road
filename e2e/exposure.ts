import { start } from '../src/game/simulation'
import { actions } from '../src/game/life'
import { covered } from '../src/world/rain'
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
      const delta = lens.unproject(i / 10, -i / 10, 0)
      c.x = base.x + delta.x
      c.y = base.y + delta.y
      const dx = Math.round(origin.x + i / 10) - Math.round(origin.x)
      const dy = Math.round(origin.y) - Math.round(origin.y - i / 10)
      if (dx && dy) shifted = true
      const next = capture()
      for (let y = 0; y < H - dy; y++)
        for (let x = 0; x < W - dx; x++)
          if (first[(y + dy) * W + x + dx] !== next[y * W + x]) wrong++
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
  const spear = canvas.toDataURL().split(',')[1]!
  // P05 同じ時刻・同じカメラで、落水音や足音の有無だけを変えた差分を採る。
  g.weather = '雨'
  g.tick = 90
  const spout = g.props.find((b) => b.name === '教会の雨樋')!
  const arcade = g.props.find((b) => b.id === 'D-cloister')!
  Object.assign(c, { x: 591.5, y: 1505, k: 24, angle: 30 })
  Object.assign(g.player, { x: spout.x, y: spout.y + 1.26, floor: 0 })
  function differenceAt(before: Uint32Array, after: Uint32Array, x: number, y: number) {
    const lens = projection(c.angle, c.k)
    const center = lens.project(c.x, c.y, 0),
      point = lens.project(x, y, 0.075)
    const left = 320 + Math.round(point.x) - Math.round(center.x)
    const bottom = 179 - Math.round(point.y) + Math.round(center.y)
    let count = 0
    for (let i = bottom - 9; i <= bottom + 9; i++)
      for (let j = left - 12; j <= left + 12; j++)
        if (before[i * W + j] !== after[i * W + j]) count++
    return count
  }
  const spills = []
  for (const open of [true, false]) {
    g.noises = []
    actions(g, spout)[0]!.start()
    const hit = g.noises.find((n) => n.name === '落水')
    if (!hit || hit.x !== spout.x + (open ? 3 : 0) || hit.y !== spout.y)
      throw Error('樋の音源が違う')
    g.tick += 7
    const after = capture()
    g.noises = []
    spills.push(differenceAt(capture(), after, hit.x, hit.y))
  }
  function tread(y: number) {
    g.noises = []
    const before = capture()
    g.noises = [{ x: 588, y, floor: 0, name: '足音', radius: 4, tick: g.tick - 9 }]
    return differenceAt(before, capture(), 588, y)
  }
  const mud = tread(1510)
  const stone = tread(1507.6)
  g.noises = []
  Object.assign(g.player, { x: arcade.x - 1, y: arcade.y })
  g.tick = 7
  if (!covered(g, arcade)) throw Error('屋根の切取で雨漏り')
  const intact = capture()
  arcade.hp = 0
  if (covered(g, arcade)) throw Error('壊れた回廊が雨を止める')
  const leak = differenceAt(intact, capture(), arcade.x, arcade.y)
  const rain = canvas.toDataURL().split(',')[1]!
  return { drift, turns, spills, mud, stone, leak, spear, rain, error: gl.getError() }
}
