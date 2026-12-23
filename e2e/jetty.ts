import { start, step } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { addProp } from '../src/world/space'
import { FrameClock } from '../src/view/motion'
import { createScene } from '../src/view/scene'
import { monitor, type RecordPair } from './frames'

// 桟橋に篝火を置く。5秒の区切りに休止を挟み、再開直後に同一画素を要求する。
export function jetty(record: RecordPair) {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
  const draw = createScene(gl)
  const read = monitor(gl)
  const land = generate(518)
  const reference = new Map<string, Uint32Array>()
  for (const fps of [30, 60, 120]) {
    const g = start(structuredClone(land), 518, '従士')
    const boat = g.props.find((b) => b.kind === 'boat')!
    const fire = g.props.find((b) => b.kind === 'torch')!
    Object.assign(g.player, { x: boat.x, y: boat.y - 1.5 })
    addProp(g, { ...fire, x: boat.x - 1.25, y: boat.y - 1.5, id: 'jetty-fire', floor: 0 })
    const clock = new FrameClock()
    const c = { x: boat.x, y: boat.y, k: 24, angle: 30, alpha: 0, reveal: true, low: false }
    let base = 0
    clock.reset(base)
    function sample(label: string, key = label) {
      draw(g, { ...c, alpha: clock.alpha })
      const now = read()
      const prior = reference.get(key)
      if (!prior) reference.set(key, now)
      else if (!now.every((v, i) => prior[i] === v)) throw Error('時刻がずれた ' + [fps, label])
      record('P06-' + fps + '-' + label, gl, now)
    }
    for (let i = 1; i <= fps * 10; i++) {
      const at = (i * 1000) / fps
      for (let n = clock.advance(base + at); n > 0; n--)
        step(g, { x: 0, y: 0, guard: false, attack: false, push: false, aim: boat, run: false })
      if (i === fps * 5) {
        sample('pause')
        base += 60_000
        clock.reset(base + at)
        sample('resume', 'pause')
      }
      if (i === fps * 5 + fps / 2) sample('later')
    }
    sample('end')
    if (clock.dropped || g.tick !== 300) throw Error('更新数 ' + [fps, g.tick])
  }
  if (reference.get('pause')!.every((v, i) => reference.get('later')![i] === v))
    throw Error('再開後も停止している')
}
