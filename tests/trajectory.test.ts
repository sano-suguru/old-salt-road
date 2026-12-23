import { expect, test } from 'vitest'
import { traceShot } from '../src/game/airspace'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { kit } from '../src/game/catalog'
import { projectiles, strike } from '../src/game/strikes'
import { pick } from '../src/view/aim'
import { projection } from '../src/view/projection'
import { pointer, screen, viewport } from '../src/view/pixels'
import { extent, parts } from './parts'
import { savedVillage } from './saveFixture'

const inner = (n: number) => 1 - 1 / Math.round(n * 16)

test('四方位と三倍率で、同じ柱の両脇から同じ死者に矢が届く。中央は柱に刺さる', () => {
  const view = viewport(2040, 1200)!
  const box = { left: 0, top: 0, width: 1360, height: 800 }
  for (const angle of [30, 120, 210, 300])
    for (const k of [20, 24, 32])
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
        const aim = pick(g, pr, cx, cy, mouse, 'air')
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

test('支柱の幅と上端を描画と照合し、上端の直上だけ射線が抜ける', () => {
  const paint = new Paint()
  for (const [name, width, height] of [
    ['支柱', 0.18, 2.59],
    ['坑口の支柱', 0.55, 2.59],
    ['軒柱', 0.4, 3.25],
  ] as const) {
    const g = savedVillage(),
      p = g.player,
      post = g.props[0]!
    Object.assign(post, { kind: 'post', name, x: p.x + 4, w: width, h: width })
    const end = { x: p.x + 8, y: p.y, floor: p.floor }
    expect(traceShot(g, p, end, height - 0.001, height - 0.001).face).toBe(post)
    expect(traceShot(g, p, end, height + 0.001, height + 0.001).face).toBeUndefined()
    paint.start({ x: p.x, y: p.y, k: 24, angle: 30, alpha: 0, low: false }, 0)
    prop(paint, g, post, undefined, false)
    // 断面の外側の面で比べる。画素の中心より半画素だけ外にある。
    const [part] = parts(paint.volumes)
    const { low, high } = extent(part!)
    expect(low[2]).toBeGreaterThan(0)
    expect(high[2] + low[2]).toBeCloseTo(height, 2)
    expect((high[0] - low[0]) / width).toBeCloseTo(inner(width), 1)
    expect((high[1] - low[1]) / width).toBeCloseTo(inner(width), 1)
  }
})

test('空を狙うときだけ小屋の支柱を越え、大きな軒柱には止まる', () => {
  const g = savedVillage(),
    p = g.player,
    post = g.props[0]!
  p.items = kit('弓兵')
  Object.assign(post, { kind: 'post', name: '支柱', x: p.x + 4, w: 0.18, h: 0.18 })
  const pr = projection(30, 16),
    eye = pr.project(p.x, p.y, 0)
  const a = g.actors[0]!
  Object.assign(a, { x: p.x + 8, y: p.y, z: 4, hp: 62, name: 'ガーゴイル' })
  const point = pr.project(8, 0, 5)
  const cursor = { x: screen(point.x, eye.x, 320), y: screen(point.y, eye.y, 180) }
  const aim = () => pick(g, pr, p.x, p.y, cursor, 'air')
  expect(aim().z).toBe(5)
  post.name = '軒柱'
  expect(aim().z).toBeUndefined()
  expect(traceShot(g, p, a, 1, 1).face).toBe(post)
})
