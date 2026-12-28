import { describe, expect, it } from 'vitest'
import { stackOf } from '../src/sim/bag.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { span } from '../src/sim/foes/sense.ts'
import { itemOf } from '../src/sim/data/items.ts'
import type { Game } from '../src/sim/game.ts'
import type { Input } from '../src/sim/input.ts'
import { classes, rate, type ClassId, type Foe } from '../src/sim/state.ts'
import { arena, go, hunting, put, run, wall, type Arena } from './sim-arena.ts'

// 昼の死者の、気づいてから襲うまでの段階と、背後からの一撃。
const noon = 36,
  night = 47
const apart = (g: Game, f: Foe) => Math.hypot(f.x - g.state.hero.x, f.y - g.state.hero.y)
const aim = (g: Game, f: Foe, o: Partial<Input> = {}) => ({
  aim: Math.atan2(f.y - g.state.hero.y, f.x - g.state.hero.x),
  aimed: true,
  far: apart(g, f),
  ...o,
})
// 暮らしの続きをしている死者。向きは turn で決める。
function worker(g: Game, kind: string, x: number, y: number, turn: number, o: Partial<Foe> = {}) {
  const f = put(g, kind, x, y, { routine: 'hoe', ...o })
  f.facing = turn
  f.home.turn = turn
  return f
}
const facing = (g: Game, kind: string, x: number) => worker(g, kind, x, 0, Math.PI)

const pond: Arena = { height: () => -2, water: () => 0 }
const stage = (o: Arena, crouch: boolean) => {
  const g = arena({ time: noon, ...o }),
    f = facing(g, 'walker', 8.5)
  run(g, 3 * rate, { crouch })
  return f.mind
}
// しゃがんで真後ろから歩いて近づき、一度だけ打つ。
const sneak = (cls: ClassId, kind: string, time: number, arm?: string) => {
  const g = arena({ time, cls }),
    { hero } = g.state
  hero.x -= 5
  if (arm !== undefined) {
    if (arm) hero.right = stackOf(arm, 1, time)
    else delete hero.right
  }
  const f = put(g, kind, 5, 0, { form: { fixed: 1 } })
  f.facing = 0
  f.home.turn = 0
  run(
    g,
    20 * rate,
    () => aim(g, f, { crouch: true, mx: 1 }),
    () => apart(g, f) < 1.15,
  )
  expect(['notice', 'chase'], `${cls} ${kind} ${time}`).not.toContain(f.mind)
  const near = put(g, 'walker', 6, 0, { form: { fixed: 1 } })
  near.facing = 0
  // 弓は、引いて放つ。
  const bow = !!hero.right && !!itemOf(hero.right.id).weapon?.shot
  const log = run(
    g,
    3 * rate,
    (t) => aim(g, f, { crouch: true, ...(bow ? { draw: t < rate } : { attack: t < 2 }) }),
    () => f.dead !== undefined,
  )
  return { g, f, near, log }
}
const hit = (o: { crouch: boolean; turn: number; mind?: Foe['mind'] }) => {
  const g = arena({ time: noon }),
    f = put(g, 'armored', 1.1, 0, { form: { fixed: 1 } })
  f.facing = o.turn
  if (o.mind) f.mind = o.mind
  run(g, 2 * rate, (t) => aim(g, f, { crouch: o.crouch, attack: t < 2 }))
  return f.dead
}
const drowned = (time: number) => {
  const g = arena({ time, ...pond }),
    f = put(g, 'drowned', 14, 0)
  run(g, 4 * rate)
  return f
}
const wait = (x: number) => {
  const g = arena({ time: noon }),
    f = facing(g, 'walker', x)
  run(g, 12 * rate, {}, () => f.mind === 'stalk')
  expect(f.mind).toBe('stalk')
  return g.tick / rate
}
const gap = (time: number) => {
  const g = arena({ time }),
    f = put(g, 'walker', 6, 0, hunting(g))
  run(g, 5 * rate, go(Math.PI))
  return apart(g, f)
}
const lay: Arena['lay'] = (s) => s.wall(wall(8, 0, 0.2, 6))

describe('昼の死者', () => {
  it('11 m先では仕事を続け、9 mで手を止めて首だけで追う', () => {
    const far = arena({ time: noon }),
      a = facing(far, 'walker', 12)
    run(far, 90)
    expect(a.mind).toBe('work')
    const g = arena({ time: noon }),
      f = worker(g, 'walker', 9, 0, Math.PI - 0.8)
    run(g, 2 * rate)
    expect(f.mind).toBe('watch')
    expect(f.facing).toBeCloseTo(Math.PI - 0.8, 1)
    expect(apart(g, f)).toBeGreaterThan(8.8)
  })
  it('見られ続けると数秒で寄ってくる。6 mより近ければ、もっと早い', () => {
    const [near, far] = [wait(5), wait(8.5)]
    expect(near).toBeLessThan(2.5)
    expect(far).toBeGreaterThan(3.5)
    expect(far).toBeLessThan(8)
  })
  it('立ち止まっていると、3 mまで寄ってから襲う', () => {
    const g = arena({ time: noon }),
      f = facing(g, 'walker', 8)
    run(g, 40 * rate, {}, () => f.mind === 'notice')
    expect(f.mind).toBe('notice')
    expect(apart(g, f)).toBeLessThan(span.strike)
    expect(apart(g, f)).toBeGreaterThan(1.8)
  })
  it('追われても、歩いて離れれば諦めて仕事へ戻る', () => {
    const g = arena({ time: noon }),
      f = facing(g, 'walker', 2.6),
      { hero } = g.state
    run(g, 5 * rate, {}, () => f.mind === 'chase')
    expect(f.mind).toBe('chase')
    run(g, 30 * rate, go(Math.PI), () => f.mind !== 'chase')
    expect(f.mind).not.toBe('chase')
    expect(hero.hp).toBe(100)
    run(g, 60 * rate, {}, () => f.mind === 'work')
    expect(f.mind).toBe('work')
  })
  it('夜は、歩いて離れても同じ間に諦めない', () => {
    const g = arena({ time: night }),
      f = put(g, 'walker', 2.6, 0, hunting(g))
    run(g, 12 * rate, go(Math.PI))
    expect(f.mind).toBe('chase')
    expect(apart(g, f)).toBeLessThan(12)
  })
  it('夜は、昼より速く追ってくる', () => {
    expect(gap(noon) - gap(night)).toBeGreaterThan(2)
  })
  it('背中側は、歩いて通っても気づかれない', () => {
    const g = arena({ time: noon }),
      f = worker(g, 'walker', 4, 3.2, Math.PI / 2)
    run(g, 4 * rate, go(0))
    expect(f.mind).toBe('work')
  })
  it('物陰と、しゃがんだ姿には気づきにくい', () => {
    expect(stage({}, false)).toBe('watch')
    expect(stage({}, true)).toBe('work')
    expect(stage({ lay: (s) => s.wall(wall(4, 0, 0.1, 4)) }, false)).toBe('work')
  })
  it('近くを走ると、背を向けていても音を調べに来る', () => {
    const g = arena({ time: noon }),
      f = worker(g, 'walker', 6, 3, Math.PI / 2)
    run(g, 4 * rate, go(0, { run: true }), () => f.mind !== 'work')
    expect(['wary', 'watch', 'stalk']).toContain(f.mind)
  })
})

describe('昼の走る死者', () => {
  it('壁に額を付けて立ち、横を歩いても起きない', () => {
    const g = arena({ time: noon, lay }),
      f = put(g, 'runner', 6, 0)
    run(g, 6 * rate)
    expect(f.mind).toBe('rest')
    expect(Math.cos(f.facing)).toBeGreaterThan(0.95)
    expect(f.x - g.state.hero.x).toBeGreaterThan(7)
    // 壁沿いに、2.5 m離れて歩く。
    Object.assign(g.state.hero, { x: f.x - 2.5, y: f.y - 6 })
    run(g, 5 * rate, go(Math.PI / 2))
    expect(f.mind).toBe('rest')
  })
  it('近くで走ると起きて、走って追う', () => {
    const g = arena({ time: noon, lay }),
      f = put(g, 'runner', 6, 0)
    run(g, 6 * rate)
    Object.assign(g.state.hero, { x: f.x - 3, y: f.y - 5 })
    run(g, 3 * rate, go(Math.PI / 2, { run: true }), () => f.mind === 'chase')
    expect(f.mind).toBe('chase')
    run(g, rate, go(Math.PI, { run: true }))
    expect(f.running).toBe(true)
  })
  it('日が落ちると、壁を離れて歩き回る', () => {
    const g = arena({ time: noon, lay }),
      f = put(g, 'runner', 6, 0)
    run(g, 6 * rate)
    g.state.time = night
    Object.assign(g.state.hero, { x: f.x - 30 })
    run(g, 2 * rate)
    expect(f.mind).toBe('wander')
  })
})

describe('昼の鎧の死者', () => {
  it('寄らずに槍だけを向け、間合いに入ると突く。離れれば追わない', () => {
    const g = arena({ time: noon }),
      f = facing(g, 'armored', 5.5),
      { x } = f
    run(g, 4 * rate)
    expect(f.mind).toBe('stalk')
    expect(f.guard).toBe(true)
    expect(f.x).toBeCloseTo(x, 1)
    run(g, 6 * rate, go(0), () => !!f.act)
    expect(f.act?.name).toBeDefined()
    run(g, 30 * rate, go(Math.PI), () => f.mind === 'work')
    expect(f.mind).toBe('work')
    expect(Math.abs(f.x - x)).toBeLessThan(1)
  })
})

describe('昼の溺死者', () => {
  it('水面から目だけを出して待ち、夜は沈んで見えない', () => {
    const day = drowned(noon)
    expect(day.form['hidden']).toBe(0)
    const top = day.z + foeOf('drowned').tall
    expect(top).toBeGreaterThan(0)
    expect(top).toBeLessThan(0.35)
    expect(drowned(night).form['hidden']).toBe(1)
  })
})

describe('背後からの一撃', () => {
  it.each(classes.flatMap((c) => [noon, night].map((t) => [c, t] as const)))(
    '%sは、%s時に、しゃがんで背後へ付いて一撃で倒せる',
    (cls, time) => {
      const { f, near } = sneak(cls, 'walker', time)
      expect(f.dead).toBeDefined()
      expect(['notice', 'chase', 'wary']).not.toContain(near.mind)
    },
  )
  it('鎧の死者も、素手でも倒せる', () => {
    expect(sneak('hunter', 'armored', noon).f.dead).toBeDefined()
    expect(sneak('robber', 'walker', noon, '').f.dead).toBeDefined()
  })
  it('立ったまま、正面から、気づかれた後では、一撃にならない', () => {
    expect(hit({ crouch: true, turn: 0 })).toBeDefined()
    expect(hit({ crouch: false, turn: 0 })).toBeUndefined()
    expect(hit({ crouch: true, turn: Math.PI })).toBeUndefined()
    expect(hit({ crouch: true, turn: 0, mind: 'stalk' })).toBeUndefined()
  })
})
