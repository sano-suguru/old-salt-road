import type { Actor, Game } from '../src/game/model'
import { generate } from '../src/world/land'
import { compose } from '../src/view/scene'
import { mat } from '../src/view/palette'
import { listen } from '../src/view/audio'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { pipeline } from '../src/view/pipeline'
import { marks, warning } from './hazards'
import { album, luma, monitor } from './frames'

// 予告の円や線を描かない標準の設定で、体の動きだけが見分けられるかを測る。
// 同じ場所と時刻に、構えていない個体、構え始めの個体、構えの途中の個体を置いて比べる。
function idle(a: Actor) {
  a.windup = 0
  const c = a.combat!
  delete c.dash
  delete c.special
  if (c.flight) c.flight.phase = a.name === 'ワイバーン' ? 'cruise' : 'perch'
}

export function encounter(id: number) {
  const { g, a, windup } = warning(
    generate(518),
    marks.find(([n]) => n === id)!,
  )
  // 夜の暗さや屋根の陰と切り離し、体の動きそのものを昼の光で比べる。
  g.time = 13 * 3600
  g.weather = '晴れ'
  const before = JSON.stringify(g)
  const elapsed = windup - a.windup!
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const pixels = monitor(gl),
    render = pipeline(gl)
  let bare = false
  const draw = compose((frame) => {
    if (bare)
      for (let i = 0; i < frame.air.count * 28; i += 28)
        if (frame.air.data[i + 3] === mat.beastShadow)
          for (let j = 0; j < 28; j += 7) frame.air.data[i + j + 2] = -100
    render(frame)
  })
  const brush = new Paint()
  const { x, y } = g.player
  const now = g.tick
  // 姿勢は時間で移るため、描く前に構えの経過を同じ個体で追う。
  function rehearse(ticks: number) {
    const world: Game = structuredClone(g)
    const actor = world.actors[0]!
    if (!ticks) idle(actor)
    for (let t = -30; t <= 0; t++) {
      world.tick = now + t
      // 構え始めより前は、待っている姿で置く。
      if (ticks) actor.windup = t < -ticks ? 0 : windup - ticks - t
      brush.start({ x, y, k: 24, angle: 30, alpha: 0, low: true }, world.tick / 30, world)
      figure(brush, world, actor, true)
    }
    return world
  }
  return (k: number, angle: number) => {
    const camera = { x, y, k, angle, alpha: 0, low: true, flash: false, reveal: true }
    const strip = album()
    const show = (ticks: number) => {
      const world = rehearse(ticks)
      draw(world, camera)
      return { world, frame: pixels() }
    }
    const { world, frame: normal } = show(elapsed)
    strip.record(a.id + '-' + k + '-' + angle, gl, normal)
    bare = true
    draw(world, camera)
    const unshaded = pixels()
    bare = false
    const rest = show(0).frame,
      early = show(2).frame
    const differ = (other: Uint32Array) =>
      normal.reduce((n, px, i) => n + Number(Math.abs(luma(other[i]!) - luma(px)) >= 8), 0)
    const caption = listen(g, angle, 0, 0, true)
    if (JSON.stringify(g) !== before) throw Error('比較で世界が変わった')
    return {
      pair: strip.pairs[0]!,
      row: {
        id,
        angle,
        k,
        windup,
        caption,
        pose: differ(rest),
        change: differ(early),
        shadow: differ(unshaded),
      },
    }
  }
}
