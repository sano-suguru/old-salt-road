import { height as ground } from '../src/world/elevation'
import { type RecordPair, monitor, readPixels } from './frames'
import { start } from '../src/game/simulation'
import { sound } from '../src/game/model'
import { tread } from '../src/game/tread'
import { actions } from '../src/game/life'
import { covered } from '../src/world/rain'
import { stack } from '../src/game/catalog'
import { generate } from '../src/world/land'
import { createScene } from '../src/view/scene'
import { projection } from '../src/view/projection'
import { viewport, W, H } from '../src/view/pixels'

const apart = (a: number, b: number) =>
  Math.max(...[0, 8, 16].map((n) => Math.abs(((a >> n) & 255) - ((b >> n) & 255))))

// 画素の読出しは試験ページだけで行う。最終転送の直前に内部描画先を記録する。
export function exposure(record?: RecordPair) {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  document.body.replaceChildren(canvas)
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const draw = createScene(gl)
  const g = start(generate(518), 518, '従士')
  const gate = g.props.find((p) => p.name === '鉄格子')!
  const c = {
    x: gate.x - 1.3,
    y: gate.y + 1.4,
    k: 24,
    angle: 30,
    low: false,
    alpha: 0,
    reveal: true,
  }
  Object.assign(g.player, { x: c.x, y: c.y, floor: gate.floor, angle: 0.41 })
  g.player.items = [
    { ...stack('pike', 'spear'), slot: 'hand' },
    { ...stack('torch', 'torch'), slot: 'off', litUntil: g.time + 600 },
  ]
  const internal = monitor(gl)
  const capture = (name: string) => {
    draw(g, c)
    const result = internal()
    record?.(name, gl, result)
    return result
  }
  function movement() {
    const lens = projection(c.angle, c.k)
    const origin = lens.project(c.x, c.y, 0)
    const base = { x: c.x, y: c.y }
    const first = capture('P03-00')
    let wrong = 0,
      shifted = false
    for (let i = 1; i <= 10; i++) {
      const delta = lens.unproject(i / 10, -i / 10, 0)
      c.x = base.x + delta.x
      c.y = base.y + delta.y
      const dx = Math.round(origin.x + i / 10) - Math.round(origin.x)
      const dy = Math.round(origin.y) - Math.round(origin.y - i / 10)
      if (dx && dy) shifted = true
      const next = capture('P03-' + String(i).padStart(2, '0'))
      for (let y = 0; y < H - dy; y++)
        for (let x = 0; x < W - dx; x++)
          // 周辺減光は画面に付くので、色の一段（255の40分の1）までの差は許す。
          if (apart(first[(y + dy) * W + x + dx]!, next[y * W + x]!) > 7) wrong++
    }
    Object.assign(c, base)
    return { shifted, wrong }
  }
  function orbit() {
    let changed = 0
    const views = []
    for (const k of [20, 24, 32]) {
      c.k = k
      let first: Uint32Array | undefined
      for (const angle of [30, 120, 210, 300, 30]) {
        c.angle = angle
        const pixels = capture('P04-' + k + '-' + angle + (first && angle === 30 ? '-return' : ''))
        if (first && angle === 30) {
          for (let i = 0; i < pixels.length; i++) if (pixels[i] !== first[i]) changed++
        } else {
          first ??= pixels
          const view = viewport(canvas.width, canvas.height)!
          const output = readPixels(gl, canvas.width, canvas.height)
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
  // 同じ時刻・同じカメラで、落水音や足音の有無だけを変えた差分を採る。
  g.weather = '雨'
  g.tick = 90
  const spout = g.props.find((b) => b.name === '教会の雨樋')!
  const arcade = g.props.find((b) => b.id === 'D-cloister')!
  Object.assign(c, { x: 591.5, y: 1505, k: 24, angle: 30 })
  Object.assign(g.player, { x: spout.x, y: spout.y + 1.26, floor: 0 })
  function differenceAt(before: Uint32Array, after: Uint32Array, x: number, y: number) {
    const lens = projection(c.angle, c.k)
    const center = lens.project(c.x, c.y, ground(c.x, c.y)),
      point = lens.project(x, y, ground(x, y) + 0.075)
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
    const after = capture('P05-spill-' + Number(open))
    g.noises = []
    spills.push(differenceAt(capture('P05-control-' + Number(open)), after, hit.x, hit.y))
  }
  function footprint(y: number) {
    g.noises = []
    const before = capture('P05-before-' + y)
    const at = { x: 588, y, floor: 0 }
    const noise = sound(g, at, '足音', 4)
    noise.tick -= 9
    tread(g, noise, { ...at, y: y + 1 })
    return differenceAt(before, capture('P05-tread-' + y), 588, y)
  }
  const mud = footprint(1510)
  const stone = footprint(1507.6)
  g.noises = []
  Object.assign(g.player, { x: arcade.x - 1, y: arcade.y })
  g.tick = 7
  // 施療棟の屋根に隠れない側から見る。
  c.angle = 210
  if (!covered(g, arcade)) throw Error('屋根の切取で雨漏り')
  const intact = capture('P05-roof')
  arcade.hp = 0
  if (covered(g, arcade)) throw Error('壊れた回廊が雨を止める')
  const leak = differenceAt(intact, capture('P05-broken'), arcade.x, arcade.y)
  const rain = canvas.toDataURL().split(',')[1]!
  return { drift, turns, spills, mud, stone, leak, spear, rain, error: gl.getError() }
}
