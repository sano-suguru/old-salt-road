import { Paint } from '../src/view/paint'
import { roadside } from '../src/view/roadside'
import { at } from '../src/world/terrain'
import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { directions, roadPost, trail } from '../src/view/direction'
import { projection } from '../src/view/projection'
import { distance } from '../src/game/model'

test('25　脇道の両端から見る矢印は、方角が同じでもそれぞれの道筋に合う', () => {
  const g = valley518()
  const posts = g.props.filter(roadPost)
  const cuts = g.roads.slice(-8, -1)
  let branches = 0
  let same = 0
  for (const b of posts) {
    const side = trail(g.roads, b)
    if (!side) {
      expect(directions(g.roads, b, 30).filter((row) => row.turn !== undefined)).toHaveLength(2)
      continue
    }
    branches++
    const cut = cuts.find(({ points }) => points.some((p) => distance(p, b) < 3))!
    const t = cut.points.find((p) => p !== side.at)!
    const [from, to, short] = b.name.split('　')
    if ([from, to].some((text) => text!.split('・')[0] === short!.split('の')[0])) same++
    for (const angle of [30, 120, 210, 300]) {
      const list = directions(g.roads, b, angle)
      expect(list.map((row) => row.text).join('　')).toBe(b.name)
      expect(list.filter((row) => row.turn !== undefined)).toHaveLength(3)
      const a = list[0]!.turn!,
        c = list[1]!.turn!,
        d = list[2]!.turn!
      expect(Math.cos(a - c)).toBeCloseTo(-1)
      expect(Math.abs(Math.sin(c - d))).toBeGreaterThan(0.1)
      const vector = projection(angle, 16).project(t.x - side.at.x, t.y - side.at.y, 0)
      expect(d).toBeCloseTo(Math.atan2(vector.y, vector.x))
    }
  }
  expect(branches).toBe(14)
  expect(same).toBe(5)
})

const top = (positions: Float32Array) => Math.max(...positions.filter((_, i) => i % 7 === 2))

test('20　道標の裏で体が隠れるときだけ上の木札を退ける。地面の目印は消さない', () => {
  const g = valley518()
  const post = g.props.find((b) => b.id === 'road-DA-1-sign')!
  const trace = g.props.find((b) => b.id === 'road-DA-1-trace')!
  const p = new Paint()
  for (const angle of [30, 120, 210, 300]) {
    const camera = { x: post.x, y: post.y, angle, k: 16, low: true, alpha: 0 }
    const draw = (target: typeof post, along: number) => {
      p.start(camera, 0)
      const player = at(post.x - along * p.sin, post.y - along * p.cos)
      roadside(p, target, false, g.roads, player)
      return p.data.slice(0, p.count * 28)
    }
    expect(top(draw(post, 0.69))).toBeCloseTo(0.56)
    expect(top(draw(post, -0.69))).toBeGreaterThan(2.4)
    expect(top(draw(post, 2.3))).toBeGreaterThan(2.4)
    const ground = draw(trace, 0.69)
    expect(ground).toEqual(draw(trace, -0.69))
    expect(top(ground)).toBeCloseTo(0.76)
  }
})
