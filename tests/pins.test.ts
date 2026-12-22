import { expect, it } from 'vitest'
import { stack } from '../src/game/catalog'
import { accessible, transfer } from '../src/game/inventory'
import { pos, type Prop } from '../src/game/model'
import { pinned } from '../src/game/pins'
import { door } from '../src/game/simulation'
import { breakPart, projectiles } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { nearby } from '../src/world/space'
import { savedVillage } from './saveFixture'

it('20C　戸の両面に留まる矢と投槍は、読み込み後にも蝶番で回り、回収位置と一致する', () => {
  for (const vertical of [false, true])
    for (const side of [-1, 1])
      for (const item of ['crossbow', 'bow', 'javelin']) {
        const g = savedVillage()
        const player = g.player
        const d: Prop = {
          ...pos(player),
          kind: 'door',
          id: 'gate',
          name: '戸',
          w: vertical ? 0.22 : 1.4,
          h: vertical ? 1.4 : 0.22,
          hp: 40,
          items: [],
        }
        g.props = [d]
        const dx = vertical ? side : 0,
          dy = vertical ? 0 : side
        player.x -= dx
        player.y -= dy
        player.items = [{ ...stack('pack', 'bag'), slot: 'bag' }]
        g.shots = [
          {
            ...pos(player),
            item,
            dx: dx * 0.96,
            dy: dy * 0.96,
            dz: 0.28,
            z: 1.28,
            range: 9,
            ...(item === 'javelin' ? { cargo: stack('test', 'javelin') } : {}),
          },
        ]
        projectiles(g)
        projectiles(g)
        const bag = g.props[1]!
        expect(g.shots.length).toBe(0)
        const closed = pinned(g, bag)!
        expect(closed.x).toBeCloseTo(d.x - 0.11 * dx)
        expect(closed.y).toBeCloseTo(d.y - 0.11 * dy)
        expect(bag.shaft).toBeCloseTo(1.28 + (0.28 * 0.89) / 0.96)
        expect(closed.pitch).toBeCloseTo(Math.asin(0.28))
        const original = pos(bag)
        door(g, d)
        expect(d.open).toBe(true)
        const h = parse(JSON.stringify(g))
        const arrow = h.props[1]!
        const open = pinned(h, arrow)!
        expect(open.angle).toBeCloseTo(closed.angle - Math.PI / 2)
        expect(open.x).toBeCloseTo(d.x + (vertical ? 0.7 : -0.7) - dy * 0.0675)
        expect(open.y).toBeCloseTo(d.y - 0.7 + dx * 0.0675)
        expect(nearby(h, open, 0.01)).toContain(arrow)
        door(h, h.props[0]!)
        expect(arrow.x).toBeCloseTo(original.x)
        expect(arrow.y).toBeCloseTo(original.y)
        expect(accessible(h, arrow)).toBe(true)
        transfer(h, arrow.items[0]!.id, arrow)
        expect(h.props).toHaveLength(1)
        expect(h.player.items).toHaveLength(2)
      }
})

it('20C　木壁の破損で軸は足元へ落ち、同じ矢を一度だけ回収できる', () => {
  const g = savedVillage()
  const wall: Prop = {
    ...pos(g.player),
    x: g.player.x + 1,
    kind: 'wall',
    id: 'wall',
    name: '木壁',
    w: 0.22,
    h: 1,
    hp: 60,
    items: [],
  }
  g.props = [wall]
  g.shots = [{ ...pos(g.player), dx: 1, dy: 0, item: 'bow', range: 18 }]
  projectiles(g)
  const bag = g.props[1]!
  expect(bag.pin?.face).toBe(wall.id)
  breakPart(g, wall, 60)
  expect(bag.shaft).toBeCloseTo(0.13)
  expect(bag.pin).toBeUndefined()
  expect(bag.items).toHaveLength(1)
})
