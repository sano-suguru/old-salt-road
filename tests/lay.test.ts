import { expect, it } from 'vitest'
import { lay, lieOf, room } from '../src/sim/lay.ts'
import { mark } from '../src/sim/body.ts'
import { arena, put, run, village, wall } from './sim-arena.ts'

it('壁際で倒れた死者は、頭も足も壁の手前に収まる', () => {
  for (const from of [0, 1.2, 2.4, 3.6, 4.8]) {
    const g = arena({ lay: (s) => s.wall(wall(6, 0, 0.1, 4)) })
    const f = put(g, 'walker', 5.6, 0, { facing: 0.3, dead: g.tick, fell: from })
    const x = f.x
    run(g, 40)
    expect(room(g, f, lieOf(f), 0.95), `${from}`).toBeCloseTo(0.95)
    expect(room(g, f, lieOf(f) + Math.PI, 0.95), `${from}`).toBeCloseTo(0.95)
    expect(x - f.x).toBeLessThan(1)
  }
})
it('壁際の血の跡は、壁の向こうへはみ出さない', () => {
  const g = arena({ lay: (s) => s.wall(wall(6, 0, 0.1, 4)) }),
    h = g.state.hero
  for (let i = 0; i < 20; i++) {
    mark(g, 'foe', { ...h, x: h.x + 5.6 }, 0.5)
    expect(g.state.marks.at(-1)!.x + 0.5).toBeLessThan(h.x + 5.9)
  }
})
it('島のどの家でも、壁際で倒れた体が壁を突き抜けない', () => {
  const g = village()
  let tried = 0
  const through: string[] = []
  for (const h of g.site.houses)
    for (const [i, r] of h.rooms.entries())
      for (let k = 0; k < 8; k++) {
        // 部屋の真ん中から壁まで寄った所で、壁を向いて倒れる。
        const way = (k * Math.PI) / 4 + 0.2
        const b = { layer: h.item.layer, x: r.cx, y: r.cy, z: r.z, facing: way, fell: way + k }
        b.z = g.space.stand(b.layer, b.x, b.y, b.z, 0.6)
        if (!g.space.free(b.layer, b.x, b.y, b.z, 0.3)) continue
        const s = Math.max(0, room(g, b, way, 6) - 0.34)
        b.x += Math.cos(way) * s
        b.y += Math.sin(way) * s
        // 段の上では、床の高さが変わる方へずらさない。
        const flat = [0, 1, 2, 3].every((q) => {
          const x = b.x - Math.cos(way) * 0.9 * q * 0.33,
            y = b.y - Math.sin(way) * 0.9 * q * 0.33
          return Math.abs(g.space.stand(b.layer, x, y, b.z, 0.4) - b.z) < 0.06
        })
        if (!flat || !g.space.free(b.layer, b.x, b.y, b.z, 0.24)) continue
        tried++
        for (let t = 0; t < 24; t++) lay(g, b, 0.08)
        const lie = lieOf(b),
          ahead = room(g, b, lie, 0.95),
          behind = room(g, b, lie + Math.PI, 0.95)
        // 瓦礫の間のように、両側とも体の長さに足りない所は、どこへ寄せても収まらない。
        if (Math.abs(ahead - behind) < 0.2 || Math.max(ahead, behind) < 0.9) continue
        // 逃がす先が階段の口や段なら、そこで止まるのが正しい。
        const off = ahead > behind ? 0.1 : -0.1
        const z = g.space.stand(
          b.layer,
          b.x + Math.cos(lie) * off,
          b.y + Math.sin(lie) * off,
          b.z,
          0.4,
        )
        if (Math.abs(z - b.z) <= 0.12) through.push(`${h.name} ${i} ${k} ${ahead} ${behind}`)
      }
  expect(tried).toBeGreaterThan(400)
  expect(through).toEqual([])
})
