// 指定した場所の場面だけを見比べるための開発用入口。配布版と検収には使わない。
import { generate } from '../src/world/land'
import { blocked } from '../src/world/space'
import { createScene } from '../src/view/scene'
import { start } from '../src/game/simulation'
import { W, H } from '../src/view/pixels'
import type { Visit } from './visit'

export function shoot(visit: Visit) {
  const { seed, job, hour, weather, low } = visit
  const g = start(generate(seed), seed, job)
  g.weather = weather
  g.time = hour * 3600
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
  if (!gl) throw Error('WebGL 2 が使えない')
  const draw = createScene(gl)
  const photos = []
  for (const { id, dx, dy } of visit.targets) {
    const origin =
      id === 'start'
        ? g.spawn
        : (g.props.find((b) => b.id === id) ?? g.actors.find((a) => a.id === id))
    if (!origin) throw Error('対象がない ' + id)
    const x = origin.x + dx,
      y = origin.y + dy,
      floor = origin.floor
    if (blocked(g, { x, y, floor }))
      throw Error('指定位置に立てない ' + id + '　@東,南で位置を変えてください')
    Object.assign(g.player, { x, y, floor })
    for (const angle of visit.angles) {
      for (const k of visit.scales) {
        draw(g, { x, y, angle, k, alpha: 0, low })
        const png = canvas.toDataURL().split(',')[1]!
        if (!png || gl.isContextLost() || gl.getError()) throw Error('描画失敗 ' + id)
        photos.push({ id, x, y, floor, k, angle, png })
      }
    }
  }
  return photos
}
