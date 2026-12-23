import { expect, test } from 'vitest'
import { start } from './journey'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { prop, prune } from '../src/view/props'
import { compose } from '../src/view/scene'
import { cosB, sinB } from '../src/view/projection'
import { valley518 } from './valleyFixture'

test('楡の脇で構える相手と自分を枝が横切らず、枝先が左右に残る', () => {
  const g = start(valley518(), 518, '従士')
  const b = g.props.find((t) => t.kind === 'tree' && t.x === 517.5 && t.y === 1498)!
  const p = new Paint()
  const sides = new Set<number>()
  for (const angle of [30, 120, 210, 300]) {
    const c = { x: b.x, y: b.y, angle, k: 24, alpha: 0, low: false }
    p.start(c, 0)
    const at = (u: number, v: number) => ({
      x: b.x + p.cos * u - p.sin * v,
      y: b.y - p.sin * u - p.cos * v,
      floor: 0,
    })
    expect(prune(p, at(0, -0.9), b)).toBe(true)
    expect(prune(p, at(0, -2.2), b)).toBe(false)
    expect(prune(p, at(-2.95, 3), b)).toBe(true)
    expect(prune(p, at(0, 10), b)).toBe(false)
    const other = at(1.31, 2.1)
    Object.assign(g.player, at(-0.9, 2.2))
    let old = 0,
      masked = 0
    for (const signal of [false, true]) {
      p.start(c, 0)
      prop(p, g, b, undefined, false, true, undefined, signal ? [other] : [])
      const d = p.data
      for (let i = 0; i < p.count * 28; i += 28) {
        // 判定のある根元と幹は残す。人の腰より上に張り出した枝だけを見る。
        if (Math.min(d[i + 2]!, d[i + 16]!) < 1) continue
        const x = d[i]! - other.x,
          y = d[i + 1]! - other.y
        const u = x * p.cos - y * p.sin
        const right = (d[i + 7]! - other.x) * p.cos - (d[i + 8]! - other.y) * p.sin
        const high = d[i + 2]! * cosB - (x * p.sin + y * p.cos) * sinB
        const low = d[i + 16]! * cosB - (x * p.sin + y * p.cos) * sinB
        if (u < 0.72 && right > -0.72 && high > 0.17 && low < 2.05) {
          if (signal) masked++
          else old++
        }
        if (signal && right - u > 0.1) sides.add(Math.sign((u + right) / 2 + 1.31))
      }
    }
    expect(old).toBeGreaterThan(0)
    expect(masked).toBe(0)
  }
  expect(sides).toEqual(new Set([-1, 1]))
})

test('家や主人公の向きが変わっても楡を描き直さず、枝葉の形を保つ', () => {
  const g = start(valley518(), 518, '従士')
  const c = { x: 511.52, y: 1500.31, k: 24, angle: 120, alpha: 0, low: false }
  let builds = 0
  let leaves: number[] = []
  const draw = compose(({ background }) => {
    if (!background) return
    builds++
    const { data, count } = background.batch
    for (let i = 0; i < count * 28; i += 28)
      if (data[i + 3] === mat.leaf || data[i + 3] === mat.fringe) leaves.push(data[i]!)
  })
  for (const dx of [0, 0.15, 0]) {
    Object.assign(g.player, { x: c.x + dx, y: c.y, angle: dx })
    draw(g, c)
  }
  expect(builds).toBe(1)
  expect(leaves.filter((x) => Math.abs(x - 517.5) < 3).length).toBeGreaterThan(8)
  leaves = []
})
