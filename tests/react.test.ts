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

// 当たる攻撃を、敵、職業、近い間合いと遠い間合いごとに並べる。
const spots = (classes: readonly ClassId[]) =>
  keysOf(foes).flatMap((kind) =>
    foeOf(kind)
      .blows.filter((b) => (b.harm || b.grip) && b.reach > 0)
      .flatMap((b) =>
        classes.flatMap((cls) =>
          [0.4, 0.95].map((part) => {
            const near = Math.max(b.near ?? 0, 0.05),
              gap = near + ((b.from ?? b.reach * 0.92) - near) * part
            return { cls, kind, b, gap, name: `${kind} ${b.name} ${cls} ${gap.toFixed(1)}m` }
          }),
        ),
      ),
  )

it('敵のどの攻撃にも、振りかぶるのを見てからで間に合う手がある', { timeout: 120_000 }, () => {
  const real = spots(['knight', 'headsman', 'hunter', 'robber']).filter((o) =>
    caught(o.cls, o.kind, o.b, o.gap),
  )
  expect(real.length).toBeGreaterThan(300)
  const unfair = real.filter((o) => plans.every((p) => caught(o.cls, o.kind, o.b, o.gap, p)))
  expect(unfair.map((o) => o.name)).toEqual([])
})

// 攻撃を見るたびに plan か next で逃れ、back 後に斬りかかる。傷つく前に刃が届いたら true。
// next があれば、敵が攻撃を終えて体勢を戻す間だけ斬りかかる。
function answers(o: ReturnType<typeof spots>[number], plan: Plan, back: number, next?: Plan) {
  const g = arena({ cls: o.cls }),
    { hero } = g.state,
    { r } = foeOf(o.kind),
    f = put(g, o.kind, r + 0.32 + o.gap, 0, hunting(g)),
    { hp } = f
  // 腸の蛇が攻撃するのは、地上に出ている間だけ。
  if (o.kind === 'bowel') f.form['deep'] = 0
  start(g, f, o.b)
  let hurt = false,
    seen = f.act,
    since = 0
  run(
    g,
    150,
    (t) => {
      if (f.act && f.act !== seen) [seen, since] = [f.act, t]
      const late = t - since - lag
      if (t < lag) return {}
      if (late >= 0 && late < back) return ((since && next) || plan)(late)
      const aim = Math.atan2(f.y - hero.y, f.x - hero.x)
      if (next && !(f.act && f.act.t >= f.act.beat[0] + f.act.beat[1])) return { aimed: true, aim }
      return Math.hypot(f.x - hero.x, f.y - hero.y) - r > 1.3
        ? { mx: Math.cos(aim), my: Math.sin(aim), run: true, aimed: true, aim }
        : { aimed: true, aim, attack: t % 3 === 0 }
    },
    () => (hurt ||= hero.hp < 99.5 || !!hero.held) || f.hp < hp,
  )
  return !hurt && f.hp < hp
}
it('敵の攻撃を見て逃れ続ければ、5秒以内に、傷を負わずに斬り返せる', { timeout: 240_000 }, () => {
  const waits = [10, 17, 28],
    shut = spots(['knight', 'headsman', 'robber']).filter(
      (o) =>
        !waits.some((w) => plans.some((p) => answers(o, p, w))) &&
        !waits.some((w) => plans.some((p) => plans.some((q) => answers(o, p, w, q)))),
    )
  expect(shut.map((o) => o.name)).toEqual([])
})
