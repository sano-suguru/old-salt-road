import { describe, expect, it } from 'vitest'
import { Sight } from '../src/render/sight.ts'
import type { Game } from '../src/sim/game.ts'
import type { Foe } from '../src/sim/state.ts'
import { shows } from '../src/view/shows.ts'
import { arena, at, dummy, mid, put, run, village, wall, type Arena } from './sim-arena.ts'

// 敵の姿を画面に出すか。向いた側の約120度に入り、間を遮る物がない時だけ見せる。
const wide = (120 * Math.PI) / 180
const seen = (g: Game, f: Foe, eye = { ...at(g), facing: g.state.hero.facing }) => {
  const sight = new Sight()
  sight.look(g.space, { ...eye, storey: '', crouch: false }, 1, 18)
  return shows(g, sight, f, { ...f, aloft: f.aloft ?? 0 }, eye, wide)
}
const facing = (o: Arena, x: number, y = 0, kind = 'walker') => {
  const g = arena(o)
  g.state.hero.facing = 0
  return seen(g, put(g, kind, x, y, dummy()))
}
const door = (open: boolean): Arena => ({
  lay: (s) => {
    s.wall(wall(2, -4, 0.15, 3))
    s.wall(wall(2, 4, 0.15, 3))
    s.door('a', mid.x + 2, mid.y, 0, { open, w: 2 })
  },
})

const block = (o: Parameters<typeof wall>[4]) => (s: Parameters<NonNullable<Arena['lay']>>[0]) =>
  s.wall(wall(2.5, 0, 0.3, 2, o))

describe('敵の姿', () => {
  it('前にいれば見え、真横と背後では見えない。触れるほど近ければ背後でも見える', () => {
    expect(facing({}, 5)).toBe(true)
    expect(facing({}, 3, 4)).toBe(true)
    expect(facing({}, 0, 5)).toBe(false)
    expect(facing({}, -5)).toBe(false)
    expect(facing({}, -1.1)).toBe(true)
    expect(facing({}, -2.1)).toBe(true)
  })
  it('背後の者も、襲いかかる動きに入ると見える', () => {
    const g = arena()
    g.state.hero.facing = 0
    const f = put(g, 'walker', -2.4, 0, dummy())
    f.mind = 'chase'
    expect(seen(g, f)).toBe(false)
    f.act = { name: 'swing', t: 0, beat: [10, 4, 10], struck: [] }
    expect(seen(g, f)).toBe(true)
  })
  it('壁と背の高い家具の向こうは見えず、腰までの台の向こうは見える', () => {
    expect(facing({ lay: block({}) }, 5)).toBe(false)
    expect(facing({ lay: block({ z1: 2.1, stuff: 'wood' }) }, 5)).toBe(false)
    expect(facing({ lay: block({ z1: 0.9, look: false, stuff: 'wood' }) }, 5)).toBe(true)
  })
  it('閉じた戸の向こうは見えず、開いた戸の向こうは見える', () => {
    expect(facing(door(false), 5)).toBe(false)
    expect(facing(door(true), 5)).toBe(true)
  })
  it('倒れた者は、向いていない側でも見える', () => {
    const g = arena()
    g.state.hero.facing = 0
    expect(seen(g, put(g, 'walker', -5, 0, { ...dummy(), hp: 0, dead: 1 }))).toBe(true)
  })
  it('同じ家の違う階と、建物の外から見た上の階にいる者は見えない', () => {
    const g = village(),
      house = g.site.houses.find((h) => h.name === '薬屋')!
    const [low] = house.rooms,
      high = house.rooms.find((r) => r.z > low!.z + 1.2)!
    const p = { layer: 0, x: high.cx, y: high.cy }
    run(g, 1)
    const f = put(g, 'walker', 0, 0, dummy())
    Object.assign(f, p, { z: high.z })
    const under = g.site.room({ ...p, z: low!.z + 0.2 })
    expect(under?.house).toBe(house)
    expect(seen(g, f, { ...p, x: p.x - 0.4, z: low!.z, facing: 0 })).toBe(false)
    expect(seen(g, f, { ...p, x: p.x - 0.4, z: high.z, facing: 0 })).toBe(true)
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4,
        x = p.x + Math.cos(a) * 12,
        y = p.y + Math.sin(a) * 12
      const eye = { layer: 0, x, y, z: g.space.ground(0, x, y), facing: a + Math.PI }
      if (!g.site.room({ ...eye, z: eye.z + 0.2 })) expect(seen(g, f, eye), `${k}`).toBe(false)
    }
  })
})
