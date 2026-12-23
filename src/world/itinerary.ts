import design from '../../data/design.json' with { type: 'json' }
import { distance, region, type Land, type Pos } from '../game/model'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { canUnpack } from './wayfarers'
import { barrier, blocked } from './space'
import { checkRidge } from './ridge'
import { line, offset } from './line'
import { at } from './terrain'
import { firstTraveller } from './verge'

// 枝道の両端と痕跡は実際の街道上にあるか。直線距離でなく折れ線に沿って測る。
function mileage(points: Pos[], target: Pos) {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!,
      b = points[i]!,
      d = distance(a, b)
    const along = distance(a, target)
    if (Math.abs(along + distance(target, b) - d) < 1e-7) return total + along
    total += d
  }
  throw new InvalidLayout('道中の目印が街道から外れています')
}

export function checkRoadside(g: Land) {
  const objects = new Map(
    g.props.filter((p) => p.id.startsWith('road-') && p.kind !== 'tree').map((p) => [p.id, p]),
  )
  const cuts = g.roads.slice(-design.roads.length - 1)
  // 開門前にも砦の内外を往来できるか。荷車の幅は開門時に checkPassages で調べる。
  path(g, '城門の迂回路', cuts.at(-1)!.points)
  for (const [i, { ends }] of design.roads.entries()) {
    const id = ends.join('')
    const road = g.roads[i]!.points
    const cut = cuts[i]!.points
    path(g, id + 'の近道', cut)
    const short = distance(cut[0]!, cut[1]!)
    if (short >= mileage(road, cut[1]!) - mileage(road, cut[0]!))
      throw new InvalidLayout('本線より長い近道 ' + id)
    let marked = false
    let last = 0,
      cover = 0
    function checkInterval(m: number) {
      if (m - last < 90 || m - last > 180) throw new InvalidLayout('目印の間隔が範囲外 ' + id)
      if (m - cover > 350) throw new InvalidLayout('身を隠せない区間 ' + id)
      last = m
    }
    for (let n = 1; ; n++) {
      const key = 'road-' + id + '-' + n
      const trace = objects.get(key + '-trace')
      if (!trace) break
      checkInterval(mileage(road, trace))
      if (!g.roads[i]!.cart && n === 4) checkRidge(g, objects, id, at(trace.x + 8, trace.y))
      const post = objects.get(key + '-sign')
      if (!post?.hp || !trace.hp || distance(post, trace) > 3 || barrier(g, trace, post, 'sight'))
        throw new InvalidLayout('街道から道標が見えない ' + key)
      const refuge = objects.get(key + '-cover')
      if (refuge) {
        const hiding = at(refuge.x + (refuge.x - trace.x) / 4, refuge.y + (refuge.y - trace.y) / 4)
        if (!blocked(g, hiding) && barrier(g, trace, hiding, 'sight') === refuge) cover = last
      }
      const midway = objects.get(key + '-cut-trace')
      if (
        midway &&
        (distance(trace, cut[0]!) ||
          Math.abs(mileage(cut, midway) - short / 2) > 1e-6 ||
          short < 180 ||
          short > 360)
      )
        throw new InvalidLayout('近道の痕跡が途切れています ' + key)
      if (midway) marked = true
    }
    checkInterval(mileage(road, road.at(-1)!))
    if (!marked) throw new InvalidLayout('近道の痕跡がない ' + id)
  }
  const traces = [...objects.values()].filter((p) => /^road-[A-F]{2}-\d+-trace$/.test(p.id))
  const roads = g.roads.map((r) => line(r.points))
  const actors = new Map(g.actors.map((a) => [a.id, a]))
  const seen = new Set<string>()
  for (const { id, undead } of design.regions) {
    const boxes = [...objects.values()].filter((b) => b.id.endsWith('-chest') && region(b) === id)
    const count = design.roads.filter((r) => r.ends.includes(id)).length
    if (boxes.length !== count) throw new InvalidLayout('街道の荷がない ' + id)
    let total = 0
    for (const b of boxes) {
      const trace = objects.get(b.id.replace(/chest$/, 'trace'))
      if (!trace || !canUnpack(g, trace, b)) throw new InvalidLayout('街道の荷に届かない ' + b.id)
      const guards = g.actors.filter((a) => a.id.startsWith(id + '-dead') && distance(a, trace) < 7)
      if (!guards.length || guards.length > 3) throw new InvalidLayout('街道の死者の人数 ' + b.id)
      for (const a of guards) {
        if (seen.has(a.id) || region(a) !== id || distance(a, b) < 3 || distance(a, b) > 9)
          throw new InvalidLayout('見張りの位置 ' + a.id)
        path(g, '街道の死者 ' + b.id, [a, trace])
        seen.add(a.id)
        total++
      }
    }
    if (total !== count * 2) throw new InvalidLayout('街道の死者が不足 ' + id)
    // 道沿いに残す全員を、確定後の地形で再検査する。近道上の荷番は上で照合済み。
    for (let n = firstTraveller(undead); n < undead; n++) {
      const key = id + '-dead' + n
      if (seen.has(key)) continue
      const a = actors.get(key)
      const trace = a && traces.find((b) => Math.abs(a.x - b.x) < 11 && distance(b, a) < 11)
      if (!a || !trace || region(a) !== id || roads.some((r) => r.near(a, 1.8)))
        throw new InvalidLayout('街道の死者が道端にいません ' + key)
      const along =
        (a.x - trace.x) * Math.cos(trace.angle!) + (a.y - trace.y) * Math.sin(trace.angle!)
      path(g, '街道の死者 ' + key, [trace, offset(trace, along, 0), a])
    }
  }
}
