import { expect, it, vi } from 'vitest'
import { Cast, type Subject } from '../src/body/index.ts'
import { leaving } from '../src/view/ashore.ts'
import { Passage, rite } from '../src/view/passage.ts'
import { cast, maroon } from '../src/sim/ashore.ts'
import { classes, type ClassId } from '../src/sim/state.ts'
import { arena, run } from './sim-arena.ts'

const calm = { bright: 1, flash: 1, plain: false }
it('選んだ人へ、1秒以内に明かりが向く', () => {
  const g = arena(),
    passage = new Passage({ ready: () => true }),
    at = { layer: 0, x: 34, y: 330, z: 0 }
  let now = 0
  const spots = classes.map((c) => {
    passage.choose(c, now)
    let spot: readonly number[] = []
    const seen: number[] = []
    for (let i = 0; i < 60; i++) {
      now += 1 / 30
      spot = passage.frame('classes', g.site, g.space, at, now, 1 / 30, calm).offing!.spot!
      seen.push(spot[0]!)
    }
    expect(Math.abs(seen[29]! - seen[59]!), c).toBeLessThan(4)
    return spot
  })
  // 4人の明かりは重ならず、誰が話しているか見分けられる。
  for (const [i, a] of spots.entries())
    for (const b of spots.slice(i + 1))
      expect(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)).toBeGreaterThan(90)
})
it('降ろした後の舟は、選ばなかった3人を乗せて離れ、やがて見えなくなる', () => {
  const g = arena({ cls: 'hunter' })
  maroon(g)
  const x = () => leaving(g, 0, 0)?.riders.find((r) => r.kind === 'skiff')?.x
  const first = leaving(g, 0, 0)!
  expect(first.riders.map((r) => r.kind).toSorted()).toEqual([
    'escort',
    'headsman',
    'knight',
    'robber',
    'skiff',
  ])
  run(g, cast.leave)
  expect(x()).toBeCloseTo(first.riders[0]!.x)
  run(g, 300)
  expect(x()!).toBeLessThan(first.riders[0]!.x - 3)
  run(g, cast.gone)
  expect(leaving(g, 0, 0)).toBeUndefined()
})
it.each(classes)('%s を選ぶと、舟の4人が順に椀を飲み干し、選んだ人が最後に飲む', (chosen) => {
  const g = arena(),
    asked = new Map<string, Subject>(),
    passage = new Passage({ ready: (s) => !!asked.set(s.id, s) }),
    draw = vi.spyOn(Cast.prototype, 'draw'),
    at = { layer: 0, x: 34, y: 330, z: 0 }
  const show = (t: number) => passage.frame('classes', g.site, g.space, at, t, 1 / 30, calm)
  passage.choose(chosen, 0)
  for (let t = 0; t < 2; t += 1 / 30) show(t)
  for (const c of classes) expect(asked.get(`passage/${c}`)!.vein, c).toBeUndefined()
  passage.give(2)
  const drunk = new Map<ClassId, number>(),
    near = new Map<ClassId, number>()
  for (let t = 0; t < rite.throb; t += 1 / 30) {
    draw.mockClear()
    show(2 + t)
    for (const [i, [, s]] of draw.mock.calls.entries()) {
      const c = classes.find((v) => s.id === `passage/${v}`),
        made = draw.mock.results[i]!
      if (!c || made.type !== 'return') continue
      const { head, hands } = made.value
      if (s.vein && !drunk.has(c)) drunk.set(c, t)
      for (const h of hands) {
        const far = Math.hypot(h[0] - head[0], h[1] - head[1], h[2] - head[2])
        near.set(c, Math.min(near.get(c) ?? 9, far))
      }
    }
  }
  draw.mockRestore()
  // 全員が、血が脈を打つ前に飲み終える。椀を持つ手は口まで届いている。
  expect([...drunk.keys()].toSorted()).toEqual(classes.toSorted())
  expect([...drunk.keys()].at(-1)).toBe(chosen)
  expect(new Set(drunk.values()).size).toBe(classes.length)
  for (const c of classes) expect(near.get(c), c).toBeLessThan(0.32)
})
