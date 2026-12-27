import { expect, it } from 'vitest'
import { leaving } from '../src/view/ashore.ts'
import { Passage } from '../src/view/passage.ts'
import { cast, maroon } from '../src/sim/ashore.ts'
import { classes } from '../src/sim/state.ts'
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
    return spot[0]!
  })
  // 4人は重ならず、舳先から順に並ぶ。
  expect(spots).toEqual(spots.toSorted((a, b) => a - b))
  for (const [i, x] of spots.entries()) if (i) expect(x - spots[i - 1]!).toBeGreaterThan(25)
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
