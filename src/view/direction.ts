import { distance, type Land, type Pos, type Prop } from '../game/model'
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
    const heading = bearings[i]
    if (heading === undefined) return { text, turn: undefined }
    const { x, y } = view.project(Math.cos(heading), Math.sin(heading), 0)
    return { text, turn: Math.atan2(y, x) }
  })
}

// 画面の奥行きが縮むので、近接時は0.6 m先も足元と区別する。音と調べる一覧で共用。
export function bearing(from: Pos, to: Pos, angle: number) {
  const { x, y } = projection(angle, 1).project(to.x - from.x, to.y - from.y, 0)
  const d = distance(from, to)
  const threshold = d >= 0.4 ? Math.min(0.4, d * 0.3) : 0.4
  const side = Math.abs(x) < threshold ? '' : x > 0 ? '右' : '左'
  const depth = Math.abs(y) < threshold ? '' : y > 0 ? '手前' : '奥'
  return { heading: side + depth, pan: x / Math.max(1.5, d) }
}

// 06・19A。北が上の紙に、画面の一番奥へ進む入力を写す。
// 四つの視点では、縦横のうち長い成分を先に読むと十六方位で最寄りの名になる。
export function mapHeading(angle: number) {
  const { x, y } = projection(angle, 1).unproject(0, -1, 0)
  const ns = y < 0 ? '北' : '南'
  const ew = x < 0 ? '西' : '東'
  return { turn: Math.atan2(y, x), name: (Math.abs(x) > Math.abs(y) ? ew : ns) + ns + ew }
}
