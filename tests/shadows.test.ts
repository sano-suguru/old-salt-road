import { expect, it, vi } from 'vitest'
import { Paint } from '../src/view/paint'
import { mat, palette, size } from '../src/view/palette'
import { figure } from '../src/view/figures'
import { savedVillage } from './saveFixture'

const across = (q: Parameters<Paint['quad']>) => Math.hypot(q[3], q[4])

it('倒れた人の血だまりは全方位・全倍率で輪郭の中心を通る。血痕の設定と、広がる時間を守る', () => {
  const g = savedVillage()
  const body = g.actors[0]!
  body.x += 0.061
  body.y += 0.033
  body.angle = 0.7
  body.diedAt = g.time - 24 * 60
  const p = new Paint(),
    quads = vi.spyOn(p, 'quad')
  const colors = palette()
  const draw = (blood = true) => {
    quads.mockClear()
    figure(p, g, body, blood)
    return quads.mock.calls.filter((v) => v[10] === mat.blood)
  }
  const alpha = (x: number, y: number) =>
    colors[4 * (Math.floor(size * x) + size * (Math.floor(size * y) + mat.blood * size)) + 3]!
  expect(alpha(0.5, 0.5)).toBeGreaterThan(200)
  for (const at of [0.02, 0.98]) expect(alpha(at, at)).toBe(0)
  for (const angle of [30, 120, 210, 300])
    for (const k of [20, 24, 32]) {
      p.start({ ...g.player, angle, k, low: false, alpha: 0 }, 0)
      const [pool, extra] = draw()
      expect(extra).toBeUndefined()
      // 画素への丸めは1画素以内。
      expect(Math.abs(pool![0] + (pool![3] + pool![6]) / 2 - body.x)).toBeLessThan(1 / k)
      expect(Math.abs(pool![1] + (pool![4] + pool![7]) / 2 - body.y)).toBeLessThan(1.5 / k)
      expect(draw(false)).toHaveLength(0)
    }
  const full = across(draw()[0]!)
  body.diedAt = g.time - 24 * 2
  const fresh = across(draw()[0]!)
  expect(fresh).toBeLessThan(full * 0.8)
  // 倒れる前には、まだ血だまりがない。
  body.diedAt = g.time - 24 * 0.1
  expect(draw()).toHaveLength(0)
  figure(p, g, g.player, true)
  expect(quads.mock.calls.filter((v) => v[10] === mat.blood)).toHaveLength(0)
})
