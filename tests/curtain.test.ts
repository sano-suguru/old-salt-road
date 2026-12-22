import { expect, test } from 'vitest'
import { Paint } from '../src/view/paint'
import { foundations } from '../src/view/curtain'
import { roadside } from '../src/view/roadside'
import { valley518 } from './valleyFixture'

test('西門で高さがある石は元の障害物内に限り、退避口や荷車の轍に被せない', () => {
  const p = new Paint()
  const walls = valley518().props.filter((b) => b.id.startsWith('road-DE-refuge-'))
  expect(walls).toHaveLength(4)
  for (const low of [true, false]) {
    p.count = 0
    foundations(p, 1530, 70, low)
    expect(p.count).toBeGreaterThan(0)
    let top = -Infinity
    for (let i = 2; i < p.count * 28; i += 7) top = Math.max(top, p.data[i]!)
    expect(top).toBeLessThan(-0.034)
  }
  for (const cut of [true, false]) {
    for (const b of walls) {
      p.count = 0
      expect(roadside(p, b, cut)).toBe(true)
      let overhang = -Infinity,
        peak = -Infinity
      for (let i = 0; i < p.count * 28; i += 7) {
        overhang = Math.max(
          overhang,
          Math.abs(p.data[i]! - b.x) - b.w / 2,
          Math.abs(p.data[i + 1]! - b.y) - b.h / 2,
        )
        peak = Math.max(peak, p.data[i + 2]!)
      }
      expect(overhang).toBeLessThan(0.0001)
      if (cut) expect(peak).toBeLessThan(0.6)
      else expect(peak).toBeGreaterThan(1)
    }
  }
})
