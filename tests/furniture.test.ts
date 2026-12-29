import { describe, expect, it } from 'vitest'
import { connected, fromMain, gridOf } from '../src/world/lay/room.ts'
import { Space } from '../src/world/space.ts'
import { villageSite } from './village.ts'

const site = villageSite(),
  space = new Space(site)
describe('家具を置いた後の通り道', () => {
  it('同じ広さの空きは先に見つけた方を選び、届く距離ちょうどの所も含める', () => {
    const room = { x: 0.9, y: 0.6, w: 1.8, d: 1.2 },
      grid = gridOf(room, 0.12),
      near = fromMain(grid, [{ ...room, w: 0.1 }]),
      right = { x: 1.26, y: 0.06, w: 0, d: 0 },
      edge = { ...right, x: 1.04 }
    expect(near(right, 0)).toBe(false)
    expect(near(edge, 0.5)).toBe(true)
    expect(near(edge, 0.5 - 1e-10)).toBe(false)
    expect(fromMain(grid, [room])(right, 2)).toBe(false)
    expect(fromMain(grid, [])(right, 0)).toBe(true)
  })

  it('壁際を除いた空きが16升なら置けて、1升を塞ぐと面積が足りない', () => {
    const grid = gridOf({ x: 0.6, y: 0.6, w: 1.2, d: 1.2 }, 0.15, 0.25)
    expect(connected(grid, [])).toBe(true)
    expect(connected(grid, [{ x: 0.075, y: 0.075, w: 0.04, d: 0.04 }])).toBe(false)
    expect(connected(grid, [])).toBe(true)
  })
})

describe('低い家具', () => {
  it.each(['bed', 'cot', 'bench', 'coffin', 'sacks'])(
    '%s は、人は避けて歩き、巨人は跨ぐ',
    (part) => {
      const all = site.items.filter((i) => i.part === part && !i.layer && !i.when)
      expect(all.length).toBeGreaterThan(0)
      for (const i of all) {
        expect(space.free(0, i.x, i.y, i.z, 0.3)).toBe(false)
        const p = { layer: 0, x: i.x, y: i.y, z: i.z }
        space.push(p, 2, 2, (b) => b.item !== i.id)
        expect([p.x, p.y]).toEqual([i.x, i.y])
      }
    },
  )
})
