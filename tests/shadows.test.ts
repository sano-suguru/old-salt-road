import { expect, it, vi } from 'vitest'
import { Paint } from '../src/view/paint'
import { mat, palette, size } from '../src/view/palette'
import { figure } from '../src/view/figures'
import { savedVillage } from './saveFixture'

it('P04 足影と倒れた人の血痕は全方位・全倍率で輪郭の中心を通る。血痕設定も守る', () => {
  const g = savedVillage()
  const body = g.actors[0]!
  body.x += 0.061
  body.y += 0.033
  body.angle = 0.7
  const p = new Paint(),
    quads = vi.spyOn(p, 'quad')
  const colors = palette()
  const draw = (dead: boolean, blood = true) => {
    quads.mockClear()
    figure(p, g, dead ? g.actors[0]! : g.player, blood)
    return quads.mock.calls.filter((v) => v[10] === mat.leaf)
  }
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      p.start({ ...g.player, angle, k, low: false, alpha: 0 }, 0)
      for (const dead of [true, false]) {
        const layers = draw(dead)
        expect(layers).toHaveLength(dead ? 2 : 1)
        for (const quad of layers) {
          const [, , , , , , , , , , layer = 0, u = 1, v = 1] = quad
          const alphaAt = (x: number, y: number) =>
            colors[
              4 * (Math.floor(size * x * u) + size * (Math.floor(size * y * v) + layer * size)) + 3
            ]
          expect(alphaAt(0.5, 0.5)).toBe(255)
          expect(alphaAt(0.02, 0.02)).toBe(0)
          expect(alphaAt(0.98, 0.98)).toBe(0)
        }
        if (dead) {
          // 19C。足元の影だけが丸められる。血は設定に従い、倍率や回転で移動しない。
          const blood = layers[1]!
          expect(blood[9]).toBe(0x6a2a1f)
          expect(blood[0] + (blood[3] + blood[6]) / 2).toBeCloseTo(body.x, 10)
          expect(blood[1] + (blood[4] + blood[7]) / 2).toBeCloseTo(body.y, 10)
          expect(draw(true, false)).toEqual([layers[0]])
        }
      }
      expect(draw(false, false)).toHaveLength(1)
    }
})
