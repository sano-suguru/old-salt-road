import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { leash } from '../src/sim/foes/lamplighter.ts'
import { lamp } from '../src/world/lay/lamp.ts'
import { arena, mid, put, run, wall, type Arena } from './sim-arena.ts'
import { villageSite } from './village.ts'

// 灯りにつながれた敵。届く範囲と、管を断つ二つの方法を確かめる。
const lay = (o: { x?: number; at?: number; wall?: boolean } & Arena = {}) => {
  const g = arena({
      ...o,
      lay: (s) => {
        lamp(s, 'gone', mid.x, mid.y, 0)
        if (o.wall) s.wall(wall(5, 0, 0.4, 3))
      },
    }),
    h = g.state.hero
  h.x = mid.x + (o.x ?? 6)
  settleSeat(g, {
    id: 's',
    kind: 'lamplighter',
    layer: 0,
    x: mid.x + (o.at ?? 2),
    y: mid.y,
    z: h.z,
    turn: 0,
    lamp: 'gone',
    fed: { x: mid.x, y: mid.y },
  })
  const f = g.state.foes.at(-1)!
  g.active.push(f)
  return { g, f, h, post: { x: mid.x, y: mid.y } }
}
const flash = (hidden: boolean) => {
  const { g, f, h } = lay({ x: 7, ...(hidden && { wall: true }) })
  const o = put(g, 'walker', 16)
  Object.assign(f, { mind: 'chase', aware: 1, target: 'hero', facing: 0 })
  f.act = { name: 'glare', t: 30, beat: [44, 8, 26], struck: [], aim: 0 }
  const breath = h.breath
  run(g, 16)
  return { called: o.target === 'hero', lost: breath - h.breath }
}
describe('点灯夫', () => {
  it('管の届く所までしか追わない', () => {
    const { g, f, h, post } = lay({ x: 12 })
    Object.assign(f, { mind: 'chase', aware: 1, target: 'hero', seen: { ...h, t: g.tick } })
    let far = 0
    run(g, 200, {}, () => ((far = Math.max(far, dist(f, post))), false))
    expect(far).toBeGreaterThan(leash - 1.5)
    expect(far).toBeLessThan(leash + 0.6)
    expect(h.hp).toBe(100)
  })
  it('つながっている間は傷がふさがり、灯りの袋を切られると血が抜けて倒れる', () => {
    const { g, f, h } = lay({ x: 20 })
    f.hp = 90
    run(g, 90)
    expect(f.hp).toBeGreaterThan(96)
    g.state.flags['gone'] = 1
    run(g, 3)
    expect(f.form['cut']).toBe(1)
    expect(f.stagger).toBeGreaterThan(40)
    run(g, 1000, {}, () => f.dead !== undefined)
    expect(f.dead).toBeDefined()
    expect(h.hp).toBe(100)
  })
  it('たるんだ管を斬ると、体に触れなくても弱る', () => {
    const { g, f, h, post } = lay({ at: 6 })
    // 灯りと点灯夫の間に立ち、垂れた管を斬る。
    Object.assign(h, { x: post.x + 2.6, y: post.y + 0.8, right: { id: 'sword', n: 1, wear: 1 } })
    Object.assign(f, { stagger: 60 })
    run(
      g,
      40,
      (t) => ({ attack: t < 2, aim: -Math.PI / 2, aimed: true }),
      () => !!f.form['cut'],
    )
    expect(f.form['cut']).toBe(1)
  })
  it('管を斬られた後も、気づかれずにそばへ立つ相手を、気配で殴る', () => {
    const { g, f, h } = lay({ at: 3, x: 1.6 })
    Object.assign(f, { facing: 0, mind: 'wary', aware: 0 })
    g.state.flags['gone'] = 1
    run(g, 300, { crouch: true }, () => h.hp < 100)
    expect(f.form['cut']).toBe(1)
    expect(h.hp).toBeLessThan(100)
  })
  it('血が抜ける速さは、殴り続けていても変わらない', () => {
    const { g, f, h } = lay({ at: 3, x: 1.6 })
    Object.assign(f, { facing: 0, mind: 'wary', aware: 0 })
    g.state.flags['gone'] = 1
    run(g, 3)
    const from = f.hp
    let struck = 0
    run(g, 450, () => {
      if (f.act) struck++
      h.hp = 100
      return { crouch: true }
    })
    expect(struck).toBeGreaterThan(60)
    expect(from - f.hp).toBeGreaterThan(40)
  })
  it('掲げた光は死者を呼び寄せ、物陰には届かない', () => {
    expect(flash(false)).toMatchObject({ called: true })
    expect(flash(false).lost).toBeGreaterThan(5)
    expect(flash(true)).toEqual({ called: false, lost: 0 })
  })
  it('都と城塞への道の、袋の残る灯りにだけいる', () => {
    const s = villageSite(),
      list = s.seats.filter((v) => v.kind === 'lamplighter')
    expect(list.length).toBeGreaterThanOrEqual(3)
    for (const v of list) {
      expect(v.when).toBe(`!${v.lamp}`)
      // 壁に付いた灯りの裏は、家の中になる。
      expect(s.room({ layer: 0, x: v.x, y: v.y, z: v.z + 0.3 }), v.id).toBeUndefined()
      expect(
        s.posts.some((p) => p.use === 'act' && Object.keys(p.data?.sets ?? {}).includes(v.lamp!)),
      ).toBe(true)
    }
  })
})
