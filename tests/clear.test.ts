import { settleSeat } from '../src/sim/foes/spawn.ts'
import { expect, it } from 'vitest'
import { rate } from '../src/sim/state.ts'
import { isDead } from '../src/sim/data/foes.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { run, village } from './sim-arena.ts'

// 昼の死者が襲うのは3 mの内。道には、どの死者からもそれより離れて歩ける幅を残す。
const clear = 3.5,
  // 道の中心から、避けて歩く余地と見なす幅。
  side = 6,
  cell = 0.5
it.each(roads.map((r) => [r.id, r] as const))(
  '%s の道は、昼の死者から3.5 m離れたまま端から端まで歩ける',
  (_, road) => {
    const g = village()
    const line = curved(road.path, 1)
    const seats = g.site.seats.filter(
      (s) =>
        !s.layer &&
        isDead(s.kind) &&
        s.mood !== 'corpse' &&
        s.mood !== 'hidden' &&
        s.mood !== 'asleep' &&
        g.site.shown(s),
    )
    // 門の上の階にいる者は数えない。
    const near = (x: number, y: number, z: number) =>
      seats.some((s) => Math.abs(s.z - z) < 2 && Math.hypot(s.x - x, s.y - y) < clear)
    // 道に沿って横へ並ぶ点を、端から順につないでいく。
    const wide = Math.round(side / cell)
    const all = Array.from({ length: wide * 2 + 1 }, (_v, i) => i - wide)
    let open = new Set<number>(all)
    const shut: string[] = []
    for (let i = 1; i < line.length - 1; i++) {
      const a = line[i - 1]!,
        b = line[i + 1]!,
        p = line[i]!,
        l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        nx = -(b.y - a.y) / l,
        ny = (b.x - a.x) / l
      // 水没した所は、舟で渡る。
      if (g.space.depth({ layer: 0, ...p, z: g.space.ground(0, p.x, p.y) }) > 0.9) {
        open = new Set(all)
        continue
      }
      const good = new Set<number>()
      for (let k = -wide; k <= wide; k++) {
        const x = p.x + nx * k * cell,
          y = p.y + ny * k * cell,
          z = g.space.ground(0, x, y)
        if (
          g.space.free(0, x, y, z, 0.27) &&
          g.space.depth({ layer: 0, x, y, z }) < 0.9 &&
          !near(x, y, z)
        )
          good.add(k)
      }
      // 隣へ1 m進む間に、横へも動ける。
      const next = new Set([...good].filter((k) => [-2, -1, 0, 1, 2].some((o) => open.has(k + o))))
      let grew = true
      while (grew) {
        grew = false
        for (const k of good)
          if (!next.has(k) && (next.has(k - 1) || next.has(k + 1))) {
            next.add(k)
            grew = true
          }
      }
      if (next.size) open = next
      else {
        const by = seats
          .filter((s) => Math.hypot(s.x - p.x, s.y - p.y) < side + clear)
          .map((s) => s.id)
        shut.push(`(${p.x.toFixed(0)}, ${p.y.toFixed(0)}) ${by.join(' ')}`)
        open = good
      }
    }
    expect(shut).toEqual([])
  },
)
it('宿の先の囲いにいる死者は、寄ってきても柵から出ず、離れて見ていれば襲われない', () => {
  const g = village(),
    { hero } = g.state,
    f = () => g.state.foes.find((v) => v.seat?.endsWith('village/pen'))!
  g.state.time = 33
  const seat = g.site.seats.find((s) => s.id.endsWith('village/pen'))!
  Object.assign(hero, {
    x: seat.x - 3.6,
    y: seat.y - 3.6,
    z: g.space.ground(0, seat.x - 3.6, seat.y - 3.6),
  })
  const minds = new Set<string>()
  run(g, 60 * rate, {}, () => {
    if (f()) minds.add(f().mind)
    return false
  })
  expect([...minds]).toEqual(expect.arrayContaining(['watch', 'stalk']))
  expect(Math.abs(f().x - seat.x)).toBeLessThan(2.4)
  expect(Math.abs(f().y - seat.y)).toBeLessThan(2.4)
  expect(hero.hp).toBe(100)
})
it('街で眠る走る死者は、壁に額の届く所に立つ', () => {
  const g = village()
  const f = g.site.seats
    .filter((s) => s.kind === 'runner' && s.mood === 'asleep' && !s.layer && g.site.shown(s))
    .map((s) => settleSeat(g, s))
  expect(f.length).toBeGreaterThan(4)
  const faced = f.filter((v) => {
    const eye = { x: v.x, y: v.y, z: v.z + 1.4 }
    const to = { x: v.x + Math.cos(v.facing), y: v.y + Math.sin(v.facing), z: eye.z }
    return g.space.free(0, v.x, v.y, v.z, 0.26) && g.space.ray(0, eye, to, 'fly') < 0.6
  })
  expect(faced.length).toBeGreaterThan(f.length * 0.7)
})
