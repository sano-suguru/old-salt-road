import { expect, test } from 'vitest'
import { stackOf } from '../src/sim/bag.ts'
import { batter, doorState } from '../src/sim/doors.ts'
import type { Input } from '../src/sim/input.ts'
import { arena, mid, put, run } from './sim-arena.ts'

const shut = (far = 0.9) => {
  const g = arena({
    lay: (s) => {
      s.door('a', mid.x + far, mid.y, 0, { lock: 'nokey' })
    },
  })
  run(g, 1)
  return { g, d: g.site.doors[0]! }
}
const says = (news: { kind: string }[]) =>
  news.flatMap((n) => (n.kind === 'say' && 'text' in n ? [String(n.text)] : []))
// 押しては離す。
const again = (o: Partial<Input>, every: number) => {
  let t = 0
  return () => (t++ % every === 0 ? { aim: 0, ...o } : { aim: 0 })
}

test('閉じた戸は蹴っても破れ、破れるまでの進み具合が順に伝わる', () => {
  const { g, d } = shut()
  const { news } = run(g, 30 * 60, again({ shove: true }, 60), () => doorState(g, d).hp <= 0)
  expect(doorState(g, d).hp).toBe(0)
  expect(says(news).filter((t) => t.startsWith('戸板'))).toEqual([
    '戸板がきしんだ。叩き続ければ破れる',
    '戸板が割れ始めた。もう少しで破れる',
    '戸板が破れた',
  ])
})
test('敵を押し返す時は、後ろの戸を叩かない', () => {
  const { g, d } = shut()
  put(g, 'walker', 0.6, 0)
  run(g, 12, again({ shove: true }, 60))
  expect(doorState(g, d).hp).toBe(d.hard)
})
test('矢では戸が破れず、そのことが伝わる', () => {
  const { g, d } = shut(4)
  g.state.hero.right = stackOf('bow', 1)
  g.state.hero.bag = [stackOf('arrow', 5)]
  run(g, 27, { draw: true, aimed: true, aim: 0 })
  const { news } = run(g, 60, { aimed: true, aim: 0 })
  expect(says(news)).toContain('矢は刺さるだけで、戸は破れない')
  expect(doorState(g, d).hp).toBe(d.hard)
})
test('敵が戸を叩いた時は、言葉では伝えない', () => {
  const { g, d } = shut()
  g.news.length = 0
  batter(g, d, 1000, 'foe')
  expect(says(g.news)).toEqual([])
})
