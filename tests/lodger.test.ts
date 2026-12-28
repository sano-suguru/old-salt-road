import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { rate } from '../src/sim/state.ts'
import { shows } from '../src/view/shows.ts'
import { Sight } from '../src/render/sight.ts'
import { arena, mid, run } from './sim-arena.ts'

// 天井に潜む者。埃で居場所が分かり、腕を空振りさせると落とせることを確かめる。
const lay = (x = -1.2) => {
  const g = arena({ lay: (s) => s.house('cityB', '家', mid.x, mid.y, {}) }),
    r = g.site.houses[0]!.rooms.find((o) => o.name === '下宿人の部屋')!,
    h = g.state.hero
  Object.assign(h, { x: r.cx + 0.5, y: r.cy, z: r.z })
  settleSeat(g, {
    id: 's',
    kind: 'lodger',
    layer: 0,
    x: r.cx + 0.5 + x,
    y: r.cy,
    z: r.z,
    turn: 0,
    mood: 'ceiling',
  })
  const f = g.state.foes.at(-1)!
  g.active.push(f)
  return { g, f, h, r }
}
const seen = ({ g, f, h }: ReturnType<typeof lay>) => {
  const eye = { ...h, facing: Math.PI },
    sight = new Sight()
  sight.look(g.space, { ...eye, storey: '', crouch: false }, 1, 18)
  return shows(g, sight, f, { ...f, aloft: f.aloft ?? 0 }, eye, 2.1)
}
describe('間借り人', () => {
  it('姿は見えず、埃を落としながら真上へ寄る。灯りを持てば姿が見える', () => {
    const s = lay()
    const log = run(s.g, 12)
    expect(seen(s)).toBe(false)
    expect(
      run(s.g, 30)
        .cues.concat(log.cues)
        .some((c) => c.stuff === 'ceiling'),
    ).toBe(true)
    s.h.left = { id: 'torch', n: 1, wear: 1 }
    run(s.g, 2)
    expect(seen(s)).toBe(true)
  })
  it('予告の後に首を掴み、振りほどける。一度では倒れない', () => {
    const { g, f, h } = lay(-0.3)
    let warned = 0
    const log = run(g, 6 * rate, {}, () => {
      if (!warned && f.act) warned = g.tick
      return !!h.held
    })
    expect(h.held?.by).toBe(f.id)
    expect(g.tick - warned).toBeGreaterThan(30)
    expect(log.cues.some((c) => c.name === 'hush')).toBe(true)
    run(g, 60, (t) => ({ shove: t % 6 === 0 }))
    expect(h.held).toBeUndefined()
    expect(h.hp).toBeGreaterThan(70)
  })
  it('横へ離れると腕は空を切り、垂れた腕を斬ると落ちて弱る', () => {
    const { g, f, h } = lay(-0.3)
    run(g, 4 * rate, {}, () => !!f.act && f.act.t > 21)
    const from = { x: h.x, y: h.y }
    run(g, 24, () => ({ my: dist(h, from) < 0.9 ? 1 : 0, run: true }))
    expect(h.held).toBeUndefined()
    expect(h.hp).toBe(100)
    expect(f.form['low']).toBeGreaterThan(1)
    const hp = f.hp,
      aim = Math.atan2(f.y - h.y, f.x - h.x)
    run(
      g,
      40,
      (t) => ({ attack: t < 2, aim, aimed: true }),
      () => f.hp < hp,
    )
    expect(f.hp).toBeLessThan(hp)
    run(g, 30, {}, () => !f.aloft)
    expect(f.aloft).toBeFalsy()
    expect(f.stagger).toBeGreaterThan(20)
  })
  it('頭の上にいる間は刃が届かず、落ちた後は壁を登って天井へ戻る', () => {
    const { g, f, h } = lay(-1.5)
    h.crouch = true
    run(g, 20, (t) => ({ crouch: true, attack: t < 2, aim: Math.PI, aimed: true }))
    expect(f.hp).toBe(46)
    hurtFoe(g, f, { harm: 5, how: 'pierce', weight: 5, from: 0, by: 'hero' })
    run(g, 40, { crouch: true }, () => !f.aloft)
    expect(f.aloft).toBeFalsy()
    Object.assign(h, { x: h.x + 0.9 })
    run(g, 14 * rate, { crouch: true }, () => f.form['up'] === 1)
    expect(f.form['up']).toBe(1)
    expect(f.aloft).toBeGreaterThan(1.8)
  })
})
