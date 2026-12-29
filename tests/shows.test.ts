import { describe, expect, it } from 'vitest'
import { Sight } from '../src/render/sight.ts'
import type { Game } from '../src/sim/game.ts'
import type { Foe } from '../src/sim/state.ts'
import { pressure, shows } from '../src/view/shows.ts'
import { stairs } from '../src/sim/stairs.ts'
import { partOf } from '../src/world/site.ts'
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

// 見えていた者が見えなくなって、0.5秒後に残る濃さ。
const left = (turned: boolean) => {
  const sight = new Sight()
  for (let t = 0; t < 10; t++) sight.fade(1, true, t * 0.1)
  for (let t = 10; t < 15; t++) sight.fade(1, false, t * 0.1, () => turned)
  return sight.fade(1, false, 1.5, () => turned)
}

describe('敵の姿', () => {
  it('見えていた者は、目を離しただけならしばらく残り、壁に隠れればすぐ消える', () => {
    expect(left(true)).toBeGreaterThan(0.5)
    expect(left(false)).toBe(0)
  })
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
it('階段の下では上の階、上では下の階を示し、離れると何も出さない', () => {
  const g = village('knight'),
    { item } = g.site.houses.find((h) => h.name === '向かいの二階家')!,
    f = partOf(item.part).floors!.find((v) => (v.rise ?? 0) > 1.8)!,
    // 段の中心から、上り口の方へ far だけ離れた所。
    from = (far: number, z: number) => {
      const t = f.turn ?? 0,
        u = f.x + Math.cos(t) * far,
        v = f.y + Math.sin(t) * far,
        c = Math.cos(item.turn),
        s = Math.sin(item.turn)
      Object.assign(g.state.hero, {
        x: item.x + u * c - v * s,
        y: item.y + u * s + v * c,
        z: item.z + z,
      })
      return stairs(g)?.up
    }
  expect(from(-f.w / 2 - 0.4, 0.1)).toBe(true)
  expect(from(f.w / 2 + 0.2, f.rise! + 0.1)).toBe(false)
  Object.assign(g.state.hero, { x: 449, y: 252, z: item.z })
  expect(stairs(g)).toBeUndefined()
})

it('背後や壁の向こうで追われても、姿が見えるまで追跡の音や群れの音量は変わらない', () => {
  const g = arena(door(false))
  const behind = put(g, 'walker', -4, 0, { mind: 'chase' })
  const blocked = put(g, 'walker', 4, 0, { mind: 'chase' })
  const mix = () => pressure(g, new Map([behind, blocked].map((f) => [f.id, seen(g, f)])))
  expect(mix()).toEqual({ chased: 0, crowd: 0 })
  g.state.hero.facing = Math.PI
  expect(mix()).toEqual({ chased: 1, crowd: 1 / 14 })
  behind.form['hidden'] = 1
  expect(mix()).toEqual({ chased: 0, crowd: 0 })
  behind.form['hidden'] = 0
  behind.dead = g.tick
  expect(mix()).toEqual({ chased: 0, crowd: 0 })
})
