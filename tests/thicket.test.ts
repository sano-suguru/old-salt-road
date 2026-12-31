import { describe, expect, it } from 'vitest'
import { lampLimit, rays } from '../src/render/shaders/common.ts'
import { Sight } from '../src/render/sight.ts'
import { arena, mid, wall } from './sim-arena.ts'

// 主人公の視界を遮る、背の高い草と葦。
const look = (part: string, crouch = false, from = 0) => {
  const g = arena({
      lay: (s) => {
        for (let x = 4; x < 8; x += 0.8)
          for (let y = -4; y <= 4; y += 0.8) s.put(part, mid.x + x, mid.y + y)
      },
    }),
    sight = new Sight(),
    eye = { layer: 0, x: mid.x + from, y: mid.y, z: 0 }
  sight.look(g.space, { ...eye, facing: 0, storey: '', crouch }, 1, 18)
  // 東へ away の所に立つ、頭の高さが z の者が草に隠れるか。
  const hidden = (away: number, z: number) =>
    sight.screened(g.space, { layer: 0, x: eye.x + away, y: mid.y, z })
  return { sight, hidden }
}
// 目の高さで東を見通せる距離。
const east = (s: Sight) => s.reach[(lampLimit + 1) * rays * 4 + rays / 2]!
// 主人公と相手の間に柱を置いて、向こうが見えるか。
const past = (hw: number, hd: number) => {
  const g = arena({ lay: (s) => s.wall(wall(3, 0, hw, hd)) }),
    sight = new Sight()
  sight.look(g.space, { layer: 0, ...mid, z: 0, facing: 0, storey: '', crouch: false }, 1, 18)
  return sight.sees({ layer: 0, x: mid.x + 9, y: mid.y, z: 0 }, 0.05)
}

describe('草に遮られる視界', () => {
  it('葦の向こうの人は見えず、手前と、葦より高い者は見える', () => {
    const { hidden, sight } = look('reeds')
    expect(hidden(12, 1.5)).toBe(true)
    expect(hidden(3, 1.5)).toBe(false)
    expect(hidden(12, 4)).toBe(false)
    expect(east(sight)).toBeGreaterThan(4)
    expect(east(sight)).toBeLessThan(8)
  })
  it('立てば高い草を越えて人が見え、低い獣だけが隠れる。しゃがむと犬の頭も人の足元も隠れる', () => {
    const tall = look('tallGrass')
    expect(tall.hidden(10, 1.5)).toBe(false)
    expect(tall.hidden(10, 0.6)).toBe(true)
    expect(east(tall.sight)).toBe(99)
    expect(look('tallGrass', true).hidden(10, 1.1)).toBe(true)
  })
  it('草の中からは、すぐそばだけが見える', () => {
    const { hidden } = look('reeds', false, 5)
    expect(hidden(1.2, 1.5)).toBe(false)
    expect(hidden(3, 1.5)).toBe(true)
  })
  it('草のない所では、何も遮らない', () => {
    const { hidden, sight } = look('fern')
    expect(hidden(12, 0.4)).toBe(false)
    expect(east(sight)).toBe(99)
  })
  it('細い幹や柱は遮らず、太い柱と薄い壁は遮る', () => {
    expect(past(0.3, 0.3)).toBe(true)
    expect(past(0.6, 0.6)).toBe(false)
    expect(past(0.1, 0.4)).toBe(false)
  })
})

it('視界の向きの境にある壁は両側を遮り、目線が壁を越えると見通せる', () => {
  const g = arena(),
    sight = new Sight()
  for (const x of [-4, 4]) for (const y of [-4, 4]) g.site.wall(wall(x, y, 0.7, 0.7, { z1: 1.3 }))
  for (const crouch of [true, false]) {
    sight.look(g.space, { layer: 0, ...mid, z: 0, facing: 0, storey: '', crouch }, 1, 18)
    for (const x of [-4, 4])
      for (const y of [-4, 4])
        for (const offset of [-0.02, 0.02])
          expect(sight.free(Math.atan2(y, x) + offset) < 8).toBe(crouch)
  }
})
