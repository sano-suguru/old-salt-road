import { expect, test } from 'vitest'
import { kit } from '../src/game/catalog'
import { projectiles, strike } from '../src/game/strikes'
import { pick } from '../src/view/aim'
import { projection } from '../src/view/projection'
import { pointer, screen, viewport } from '../src/view/pixels'
import { savedVillage } from './saveFixture'

test('V01 四方位と三倍率で、同じ柱の両脇から同じ死者に矢が届く。中央は柱に刺さる', () => {
  const view = viewport(2040, 1200)!
  const box = { left: 0, top: 0, width: 1360, height: 800 }
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24])
      for (const side of [-1, 0, 1]) {
        const g = savedVillage(),
          p = g.player,
          a = g.actors[0]!
        p.items = kit('弓兵')
        p.job = '弓兵'
        Object.assign(g.props[0]!, { kind: 'post', x: p.x + 4, y: p.y, w: 0.3, h: 0.3 })
        Object.assign(a, { x: p.x + 8, y: p.y + side * 0.7, hp: 100 })
        // 視点を少し先へ寄せた画面。表示された物理画素の中心をクリック。
        const pr = projection(angle, k),
          cx = p.x + 2.25,
          cy = p.y + 0.3
        const center = pr.project(cx, cy, 0),
          point = pr.project(a.x - cx, a.y - cy, 0)
        const x = view.x + view.scale * screen(point.x, center.x, 320)
        const y = view.y + view.scale * screen(point.y, center.y, 180)
        const mouse = pointer(view, box, (Math.floor(x) + 0.5) / 1.5, (Math.floor(y) + 0.5) / 1.5)!
        const aim = pick(g, pr, cx, cy, mouse, true)
        for (g.tick = 1; g.tick <= 18; g.tick++)
          strike(g, { guard: true, push: false, attack: g.tick === 18, aim })
        expect(g.shots).toHaveLength(1)
        const arrow = g.shots[0]!
        const across = (4 * arrow.dy) / arrow.dx
        if (side) expect(side * across).toBeGreaterThan(0.15)
        else expect(Math.abs(across)).toBeLessThan(0.15)
        for (let i = 0; i < 18; i++) projectiles(g)
        expect(a.hp).toBe(side ? 58 : 100)
        expect(g.props.filter((b) => b.shaft !== undefined)).toHaveLength(side ? 0 : 1)
      }
})
