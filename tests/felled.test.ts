import { expect, it } from 'vitest'
import { landmark } from '../src/view/landmarks'
import { Paint } from '../src/view/paint'
import { stride } from '../src/view/volume'
import { biome } from '../src/world/biome'
import { height } from '../src/world/elevation'
import { generate } from '../src/world/land'

const land = generate(518)

it('切り株の原は、立木より切り株が多い', () => {
  const field = land.props.filter((b) => !b.floor && biome(b.x, b.y) === 'stumps')
  const stumps = field.filter((b) => b.name === '切り株').length
  const trees = field.filter((b) => b.kind === 'tree').length
  expect(stumps).toBeGreaterThan(40)
  expect(stumps).toBeGreaterThan(trees * 2)
})

it('切り株は、起伏のある土地でも地面の高さに立つ', () => {
  const b = land.props.find((v) => v.name === '切り株' && height(v.x, v.y) > 3)!
  const p = new Paint()
  const base = (hills: boolean) => {
    p.start({ x: b.x, y: b.y, k: 32, angle: 30, alpha: 0, low: false }, 0)
    p.hills = hills
    landmark(p, b, false)
    expect(p.volumes.count).toBe(1)
    return p.volumes.data.slice(0, stride)
  }
  const flat = base(false),
    raised = base(true)
  // 行列の三行目の平行移動だけが、標高の分だけ上がる。
  expect(raised[11]! - flat[11]!).toBeCloseTo(height(b.x, b.y), 3)
  expect(raised.map((v, i) => (i === 11 ? 0 : v))).toEqual(flat.map((v, i) => (i === 11 ? 0 : v)))
})
