import { expect, test } from 'vitest'
import { projection } from '../src/view/projection'
import { pick } from '../src/view/aim'
import { height } from '../src/world/elevation'
import { screen } from '../src/view/pixels'
import { invalidate } from '../src/world/space'
import { savedVillage } from './saveFixture'

function steps() {
  const g = savedVillage()
  const b = g.props[0]!
  Object.assign(b, { x: 512, y: 1511, w: 1.4, h: 1.4, kind: 'stairs', id: 'E-cellar-0' })
  return { g, b }
}

function aim(
  g: ReturnType<typeof savedVillage>,
  angle: number,
  k: number,
  x: number,
  y: number,
  z: number,
) {
  const pr = projection(angle, k)
  const cx = g.player.x + 0.27,
    cy = g.player.y - 0.31
  const eye = pr.project(cx, cy, height(cx, cy))
  const point = pr.project(x - cx, y - cy, z)
  const cursor = { x: screen(point.x, eye.x, 320), y: screen(point.y, eye.y, 180) }
  const dir = pr.unproject(0, 0, 1)
  return {
    chosen: pick(g, pr, cx, cy, cursor, 'surface'),
    ground: pick(g, pr, cx, cy, cursor, 'floor'),
    sky: pick(g, pr, cx, cy, cursor, 'air'),
    dx: dir.x * z,
    dy: dir.y * z,
  }
}

test.each([30, 120, 210, 300])(
  '方位%i°。階段5段は上面へ戻し、矢だけは射手の床面を保つ',
  (angle) => {
    const { g, b } = steps()
    for (const k of [12, 16, 24])
      for (let j = 0; j < 5; j++) {
        const x = b.x,
          y = b.y - 0.602 + 0.28 * j
        const { chosen, ground, sky, dx, dy } = aim(g, angle, k, x, y, 0.165 + 0.089 * j)
        expect(chosen.x).toBeCloseTo(x, 8)
        expect(chosen.y).toBeCloseTo(y, 8)
        expect(chosen.z).toBeUndefined()
        expect(chosen.floor).toBe(0)
        expect(ground.x).toBeCloseTo(x - dx, 8)
        expect(ground.y).toBeCloseTo(y - dy, 8)
        expect(sky).toEqual(ground)
      }
  },
)

test('坂の途中の階段でも、足元の地面との標高差を含めて段の上面を指す', () => {
  const { g, b } = steps()
  g.props = [b]
  let lean = 0
  // 城塞の斜面。段の足元は水平で、視線の着く地面だけが傾いている。
  for (const [x, y] of [
    [1470, 409],
    [1487, 409],
  ] as const) {
    Object.assign(b, { x, y })
    invalidate(g)
    Object.assign(g.player, { x: x + 3, y: y + 3 })
    lean = Math.max(lean, Math.abs(height(x, y + 1) - height(x, y - 1)))
    for (const angle of [30, 120, 210, 300])
      for (let j = 0; j < 5; j++) {
        const row = y - 0.602 + 0.28 * j
        const z = 0.165 + 0.089 * j + height(x, row) - height(g.player.x + 0.27, g.player.y - 0.31)
        const { chosen, ground } = aim(g, angle, 16, x, row, z)
        expect(Math.hypot(chosen.x - x, chosen.y - row), [x, y, angle, j].join()).toBeLessThan(0.05)
        expect(Math.hypot(ground.x - x, ground.y - row)).toBeGreaterThan(0.1)
      }
  }
  expect(lean).toBeGreaterThan(0.1)
})

test('重なる二段では最高段を選び、段の側面を指したときは裏の地面を選ばない', () => {
  const { g, b } = steps()
  const pr = projection(30, 16)
  const lowY = b.y + 0.238 + 0.105
  const d = pr.unproject(0, 0, 0.089)
  const at = aim(g, 30, 16, b.x, lowY, 0.432).chosen
  expect(at.y).toBeCloseTo(lowY + d.y)
  expect(at.x).toBeCloseTo(b.x + d.x)
  const side = b.y + 0.518 + (1.4 * 0.177) / 2
  const edge = aim(g, 30, 16, b.x, side, 0.33).chosen
  expect(edge.x).toBeCloseTo(b.x)
  expect(edge.y).toBeCloseTo(side)
  b.hp = 0
  const after = aim(g, 30, 16, b.x, side, 0.33)
  expect(after.chosen).toEqual(after.ground)
})

test('地上と地下に同じXYの階段があっても表示中の階で止まる', () => {
  const { g, b } = steps()
  g.props.push({ ...b, id: 'F-cellar-3', floor: -1 })
  for (const floor of [0, -1]) {
    g.player.floor = floor
    const chosen = aim(g, 120, 24, b.x, b.y + 0.518, floor ? 0.547 : 0.521).chosen
    expect(chosen.floor).toBe(floor)
    expect(chosen.x).toBeCloseTo(b.x)
    expect(chosen.y).toBeCloseTo(b.y + 0.518)
  }
})

test('石橋、上流の橋、林の丸木橋は橋面を指し、橋下の階段へ吸着しない', () => {
  const { g, b } = steps()
  for (const [x, y, z] of [
    [561, 1510, 0.006],
    [439, 490, 0.006],
    [440, 467.4795, 0.176],
  ] as const) {
    g.props = [{ ...b, x, y, floor: -1 }]
    Object.assign(g.player, { x: x + 2, y: y + 2 })
    for (const angle of [30, 120, 210, 300]) {
      const { chosen } = aim(g, angle, 16, x, y, z)
      expect(chosen.floor).toBe(0)
      expect(chosen.x).toBeCloseTo(x, 8)
      expect(chosen.y).toBeCloseTo(y, 8)
    }
  }
})

test('家の床と敷いた板は同じ格子点の0 m面より手前で選ぶ', () => {
  const { g, b } = steps()
  b.kind = 'floor'
  g.houses = [{ id: 'farm', name: '農家', x: b.x, y: b.y, w: 6, h: 6, floor: 0 }]
  for (const x of [b.x, b.x + 1]) {
    const y = b.y + 0.02
    const { chosen, ground } = aim(g, 30, 16, x, y, x === b.x ? 0.08 : 0.075)
    expect(chosen.y).toBeCloseTo(y, 8)
    expect(Math.floor(chosen.y)).not.toBe(Math.floor(ground.y))
  }
})

test('ケーラーの森の二本の搬出板は途中の傾斜も裾も指せる。間の土と弓は元の高さ', () => {
  const { g, b } = steps()
  b.id = 'A-cellar-6'
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      for (const s of [-1, 1]) {
        const x = b.x + s * 0.46
        for (const run of [0.5, 1.28, 2.61]) {
          const y = b.y + 0.62 + run
          const { chosen, ground, dx, dy } = aim(g, angle, k, x, y, 0.46 - 0.16 * run)
          expect(chosen.x).toBeCloseTo(x, 8)
          expect(chosen.y).toBeCloseTo(y, 8)
          expect(ground.x).toBeCloseTo(x - dx, 8)
          expect(ground.y).toBeCloseTo(y - dy, 8)
        }
      }
      const gap = aim(g, angle, k, b.x, b.y + 3.18, 0)
      expect(gap.chosen).toEqual(gap.ground)
      const tie = aim(g, angle, k, b.x, b.y + 1.91, 0.227)
      expect(tie.chosen.x).toBeCloseTo(b.x, 8)
      expect(tie.chosen.y).toBeCloseTo(b.y + 1.91, 8)
    }
  b.hp = 0
  const gone = aim(g, 30, 24, b.x + 0.46, b.y + 1.9, 0.2552)
  expect(gone.chosen).toEqual(gone.ground)
})
