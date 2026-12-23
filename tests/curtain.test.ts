import { shadeWing } from '../src/view/canopy'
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

test('高い棟を退けた部分で翼の影を浮かせず、屋根が戻れば同じ高さで受ける', () => {
  const p = new Paint(),
    over = new Paint()
  const house = valley518().houses.find((h) => h.id === 'E-h17')!
  const cut = new Set<string>()
  p.cover = { homes: [house], visible: [], cut, player: house, over }
  function shadow() {
    p.count = over.count = 0
    shadeWing(p, house.x, house.y, 0.02, 1.5, 2.4, 0, 0)
    expect(p.count).toBe(0)
    return over.count
  }
  const n = shadow()
  expect(n).toBeGreaterThan(0)
  cut.add('crown/' + house.id)
  expect(shadow()).toBe(0)
  cut.clear()
  expect(shadow()).toBe(n)
})
