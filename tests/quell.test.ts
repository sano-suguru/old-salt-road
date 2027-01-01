import { expect, it } from 'vitest'
import { Cast, Volumes } from '../src/body/index.ts'
import { foeSubject } from '../src/view/poses.ts'
import { pressure } from '../src/view/shows.ts'
import { bosses, foes, isDead } from '../src/sim/data/foes.ts'
import { keysOf } from '../src/core/keys.ts'
import { quell } from '../src/sim/quell.ts'
import { rate } from '../src/sim/state.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { arena, hunting, mid, put, run } from './sim-arena.ts'

const wind = 18
const beat = (g: ReturnType<typeof arena>, ticks = wind + 1) => {
  run(g, 1, { commands: [{ do: 'quell' }] })
  run(g, ticks)
}
it('手を当てると、近くの死者が4秒だけ止まる。傷つかず、離れた死者は止まらない', () => {
  const g = arena(),
    near = put(g, 'walker', 4, 0, hunting(g)),
    far = put(g, 'walker', 11, 0, hunting(g)),
    full = near.hp
  beat(g)
  const { x } = near,
    out = far.x
  run(g, quell.long - 8)
  expect(Math.abs(near.x - x)).toBeLessThan(0.1)
  expect(near.act).toBeUndefined()
  expect(near.hp).toBe(full)
  expect(out - far.x).toBeGreaterThan(0.4)
  run(g, 60)
  expect(x - near.x).toBeGreaterThan(0.3)
})
it('使うたびに体の変化が進み、最初の夜から誰でも使える', () => {
  const g = arena(),
    { hero } = g.state,
    old = hero.vein
  beat(g)
  expect(hero.vein).toBeCloseTo(old + quell.vein, 0)
  expect(g.state.used.blood).toBe(0)
})
it('止まった死者は、殴られると動き出す', () => {
  const g = arena(),
    f = put(g, 'walker', 3, 0, hunting(g))
  beat(g)
  expect(f.form['quelled']).toBeGreaterThan(g.tick)
  hurtFoe(g, f, { harm: 5, weight: 0.5, how: 'slash', from: Math.PI, by: 'hero', zone: 'body' })
  const { x } = f
  run(g, 70)
  expect(x - f.x).toBeGreaterThan(0.3)
})
it('手を当てる間は無防備で、打たれると鼓動は出ない', () => {
  const g = arena(),
    f = put(g, 'walker', 3, 0, hunting(g)),
    old = g.state.hero.vein
  run(g, 1, { commands: [{ do: 'quell' }] })
  run(g, 4)
  const at = { ...g.state.hero }
  run(g, 3, { mx: 1 })
  expect(Math.hypot(g.state.hero.x - at.x, g.state.hero.y - at.y)).toBeLessThan(0.15)
  delete g.state.hero.act
  run(g, 40)
  expect(f.form['quelled']).toBeUndefined()
  expect(g.state.hero.vein).toBeLessThan(old + 1)
})
it('ボスと生きている者は止まらない', () => {
  for (const kind of keysOf(foes)) {
    if (
      isDead(kind) &&
      foes[kind].size === 'human' &&
      !(bosses as readonly string[]).includes(kind)
    )
      continue
    const g = arena(),
      f = put(g, kind, 4, 0)
    beat(g, wind)
    if ((bosses as readonly string[]).includes(kind) || !isDead(kind))
      expect(f.form['quelled'], kind).toBeUndefined()
  }
})
it('敵自身が出す物音と、主人公が同じ位置で立てた音を区別する', () => {
  const g = arena()
  const f = put(g, 'walker', 2, 0)
  g.sound('slip', f, 6, { by: f.id })
  g.sound('shove', f, 7, { by: 'hero', stuff: 'cloth' })
  expect(g.cues.slice(-2).map((c) => c.source)).toEqual([f.id, undefined])
})
it('心臓を止めた後は、何も返ってこない', () => {
  const g = arena(),
    old = g.state.hero.vein
  g.state.ending = 'stop'
  beat(g, rate)
  expect(g.state.quell).toBeUndefined()
  expect(g.state.hero.vein).toBeLessThanOrEqual(old)
})

it('鼓動で止まった死者にだけ足音と群れの声がなくなり、動き出すときに近い一人の息が戻る', () => {
  const g = arena(),
    near = put(g, 'walker', 4, 0, hunting(g)),
    back = put(g, 'walker', -5, 0, hunting(g)),
    seen = new Map([[near.id, true]]),
    hear = () => pressure(g, seen)
  expect(hear().chased).toBe(1)
  beat(g)
  const end = near.form['quelled']!
  expect(end - g.state.quell!.t).toBe(4 * rate)
  expect(hear()).toEqual({ chased: 0, crowd: 0, quelled: new Set([near.id, back.id]) })
  // 止まる直前の一歩の途中でも、惰性で足音を出さない。
  near.trod = { x: near.x + 1, y: near.y }
  const silent = run(g, end - g.tick - 1).cues
  expect(silent.filter((c) => c.who === 'walker')).toEqual([])
  const opening = run(g, 1).cues
  expect(opening.filter((c) => c.name === 'breath').map((c) => c.source)).toEqual([near.id])
  expect(opening.some((c) => c.name === 'step' && c.source === near.id)).toBe(true)
  expect(hear()).toEqual({ chased: 1, crowd: 1 / 14 })
})
it('火のついた死者や殴られた死者は、他の死者より先に追跡音と動きが戻る', () => {
  const g = arena(),
    hit = put(g, 'walker', 4, 0, hunting(g)),
    lit = put(g, 'walker', 4, 2, hunting(g)),
    still = put(g, 'walker', 4, -2, hunting(g)),
    seen = new Map([hit, lit, still].map((f) => [f.id, true]))
  beat(g)
  lit.burning = 30
  hurtFoe(g, hit, { harm: 4, weight: 0.5, how: 'slash', from: 0, by: 'hero' })
  expect(pressure(g, seen)).toEqual({ chased: 1, crowd: 2 / 14, quelled: new Set([still.id]) })
  for (const f of [hit, lit])
    expect(foeSubject(g, f, { ...f, aloft: 0 }, 1, 0, 1).quell).toBeUndefined()
  expect(g.cues.find((c) => c.name === 'hurt')?.source).toBe(hit.id)
  run(g, 1)
  expect(pressure(g, seen).quelled).toEqual(new Set([still.id]))
  run(g, 30)
  expect(pressure(g, seen).quelled).toEqual(new Set([still.id, lit.id]))
})
it.each(keysOf(foes).filter(isDead))('%s は足を止め、解ける間際だけ手と首が動く', (kind) => {
  const g = arena(),
    f = put(g, kind, 4, 0, { form: { fixed: 1 } }),
    cast = new Cast()
  const draw = () => {
    const s = foeSubject(g, f, { ...f, aloft: 0 }, 1, 0, 1)
    return cast.draw(new Volumes(), s, g.tick / rate)
  }
  draw()
  beat(g)
  const frozen = draw(),
    end = f.form['quelled']!
  run(g, end - g.tick - rate)
  expect(draw()).toEqual(frozen)
  run(g, rate - 4)
  const warning = draw()
  expect(warning.head).not.toEqual(frozen.head)
  expect(warning.hands).not.toEqual(frozen.hands)
  expect(warning.feet).toEqual(frozen.feet)
  expect(warning.chest).toEqual(frozen.chest)
  run(g, 4)
  expect(draw().head).not.toEqual(warning.head)
})
it('背を向けた死者が鼓動へ振り向く間、足の位置も攻撃の判定と同じ角度だけ回る', () => {
  const g = arena(),
    f = put(g, 'walker', 4, 0, { facing: 0, form: { fixed: 1 } }),
    cast = new Cast()
  const foot = () => {
    const s = foeSubject(g, f, { ...f, aloft: 0 }, 1, 0, 1)
    const [x, y] = cast.draw(new Volumes(), s, g.tick / rate).feet[0]
    return Math.atan2(y - f.y, x - f.x) - f.facing
  }
  foot()
  beat(g)
  const start = foot()
  run(g, 78)
  expect(Math.cos(f.facing)).toBeLessThan(-0.9)
  expect(Math.cos(foot() - start)).toBeCloseTo(1, 5)
})
it('水底に潜んだままの溺死者が近くにいても、岸の死者の息が戻る', () => {
  const g = arena({ time: 23, water: (x) => (x > mid.x + 1 ? 1.3 : undefined) }),
    wet = put(g, 'drowned', 4, 0, { facing: 0 }),
    dry = put(g, 'walker', -6, 0, hunting(g))
  beat(g)
  const end = wet.form['quelled']!
  expect(end).toBe(dry.form['quelled'])
  run(g, end - g.tick - 1)
  const { cues } = run(g, 1)
  expect(wet.form['hidden']).toBe(1)
  expect(cues.filter((c) => c.name === 'breath').map((c) => c.source)).toEqual([dry.id])
})
it('昼に動き出す死者が同時にこちらを見つけても、息が重ならない', () => {
  const g = arena(),
    a = put(g, 'walker', 4, 0, { facing: 0, mind: 'work' }),
    b = put(g, 'walker', 5, 1, { facing: 0, mind: 'work' })
  beat(g)
  run(g, a.form['quelled']! - g.tick - 1)
  const { cues } = run(g, 1)
  expect([a.mind, b.mind]).toEqual(['watch', 'watch'])
  expect(cues.filter((c) => c.name === 'breath').map((c) => c.source)).toEqual([a.id])
})
it('夕方の最初の鼓動と重なるときは、両方が解けるまで息を止める', () => {
  const g = arena(),
    f = put(g, 'walker', 4, 0, hunting(g))
  beat(g)
  run(g, 60)
  g.state.beat.first = g.tick
  const stop = run(g, 95)
  expect(stop.cues.some((c) => c.name === 'breath')).toBe(false)
  expect(foeSubject(g, f, { ...f, aloft: 0 }, 1, 0, 1).quell).toBeCloseTo(35 / rate)
  run(g, 34)
  expect(
    run(g, 1)
      .cues.filter((c) => c.name === 'breath')
      .map((c) => c.source),
  ).toEqual([f.id])
})
