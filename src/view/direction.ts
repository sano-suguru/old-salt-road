import { distance, type Land, type Prop } from '../game/model'
import { projection } from './projection'

export function roadPost(b: Prop) {
  return b.kind === 'sign' && b.id.startsWith('road-') && b.id.endsWith('-sign')
}

// 01B。主道と脇道はどちらも「北」と刻まれることがある。
// 道標の位置から直線を引くと枝道の向きがずれるので、保存された道の両端で測る。
export function trail(roads: Land['roads'], post: Prop) {
  for (const { cart, points } of roads) {
    if (cart || points.length !== 2) continue
    const a = points[0]!,
      b = points[1]!
    if (distance(post, a) <= 3) return { at: a, angle: Math.atan2(b.y - a.y, b.x - a.x) }
    if (distance(post, b) <= 3) return { at: b, angle: Math.atan2(a.y - b.y, a.x - b.x) }
  }
  return undefined
}

export function directions(roads: Land['roads'], post: Prop, angle: number) {
  const main = post.angle ?? 0
  const bearings = [main + Math.PI, main, trail(roads, post)?.angle]
  const view = projection(angle, 1)
  return post.name.split('　').map((text, i) => {
    const bearing = bearings[i]
    if (bearing === undefined) return { text, turn: undefined }
    const { x, y } = view.project(Math.cos(bearing), Math.sin(bearing), 0)
    return { text, turn: Math.atan2(y, x) }
  })
}
