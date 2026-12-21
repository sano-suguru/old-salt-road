import { expect, it } from 'vitest'
import { crossings, water } from '../src/world/terrain'
import { Paint } from '../src/view/paint'
import { span, shore, quay } from '../src/view/bank'

it('石橋と林の橋は川が蛇行しても道の中心を通せる', () => {
  for (const b of crossings) {
    for (let t = 0; t < 3; t++) {
      expect(water(b.x, b.y, t)).toBe('bridge')
      for (const side of [-1, 1]) expect(water(b.x + (side * b.w) / 2, b.y, t)).toBeUndefined()
    }
    const p = new Paint()
    span(p, b)
    expect(p.count).toBeGreaterThan(10)
  }
})
it('葦を間引いても桟橋の接岸面には生やさない', () => {
  const p = new Paint()
  for (const x of [1554, 2540]) {
    for (const low of [true, false]) shore(p, x + 0.5, 1614.5, 1, low)
    expect(p.count).toBe(0)
    quay(p, x, 1613.5)
    expect(p.count).toBeGreaterThan(30)
    p.count = 0
  }
})
