import { expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { foeOf, foes, type Blow, type FoeKind } from '../src/sim/data/foes.ts'
import { start } from '../src/sim/foes/blow.ts'
import type { Input } from '../src/sim/input.ts'
import type { ClassId } from '../src/sim/state.ts'
import { arena, hunting, put, run } from './sim-arena.ts'

// 人が動きを見てから手を動かすまでの、およその遅れ（0.3秒）。
const lag = 9
type Plan = (t: number) => Partial<Input>
const ways = Array.from({ length: 8 }, (_, n) => ({
  mx: Math.cos((n * Math.PI) / 4),
  my: Math.sin((n * Math.PI) / 4),
}))
const plans: Plan[] = [
  ...ways.map(
    (w): Plan =>
      (t) =>
        t ? {} : { ...w, dodge: true },
  ),
  ...ways.map((w): Plan => () => ({ ...w, run: true })),
  ...ways.map((w): Plan => (t) => ({ ...w, run: true, dodge: t === 0 })),
  () => ({ guard: true, aimed: true, aim: 0 }),
  (t) => ({ shove: t === 0, aimed: true, aim: 0 }),
]
// 敵が振りかぶるのを見てから plan の通りに動き、傷つくか掴まれたら true。
function caught(cls: ClassId, kind: FoeKind, b: Blow, gap: number, plan?: Plan) {
  const g = arena({ cls }),
    { hero } = g.state,
    f = put(g, kind, foeOf(kind).r + 0.32 + gap, 0, hunting(g))
  for (const o of foeOf(kind).blows) f.cool[o.name] = 1e9
  start(g, f, b)
  let held = false
  run(
    g,
    b.beat[0] + b.beat[1] + 3,
    (t) => (plan && t >= lag ? plan(t - lag) : {}),
    () => (held ||= !!hero.held),
  )
  return held || hero.hp < 99.5
}

it('敵のどの攻撃にも、振りかぶるのを見てからで間に合う手がある', { timeout: 120_000 }, () => {
  const unfair: string[] = []
  let seen = 0
  for (const kind of keysOf(foes))
    for (const b of foeOf(kind).blows) {
      if ((!b.harm && !b.grip) || b.reach <= 0) continue
      const near = Math.max(b.near ?? 0, 0.05),
        far = b.from ?? b.reach * 0.92
      for (const cls of ['knight', 'headsman', 'hunter', 'robber'] as const)
        for (const part of [0.4, 0.95]) {
          const gap = near + (far - near) * part
          if (!caught(cls, kind, b, gap)) continue
          seen++
          if (plans.every((p) => caught(cls, kind, b, gap, p)))
            unfair.push(`${kind} ${b.name} ${cls} ${gap.toFixed(1)}m`)
        }
    }
  expect(seen).toBeGreaterThan(300)
  expect(unfair).toEqual([])
})
