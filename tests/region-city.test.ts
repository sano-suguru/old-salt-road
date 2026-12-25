import { describe, expect, it } from 'vitest'
import { along, tower } from '../src/sim/bosses/belfry.ts'
import { offers, perform } from '../src/sim/offers.ts'
import { rate, type Foe } from '../src/sim/state.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { crushes, inner, roost, round } from '../src/world/regions/city/belfry.ts'
import { unreached } from './world-walk.ts'
import { bagAt, carry, copy, reload, run, village } from './sim-arena.ts'

const town = (time: number) => {
  const g = village()
  g.state.time = time
  g.state.beat.next = 1e6
  const at = (x: number, y: number, layer = 0) => {
    Object.assign(g.state.hero, { layer, x, y, vx: 0, vy: 0, hp: 100 })
    g.state.hero.z = g.space.stand(layer, x, y, g.space.ground(layer, x, y) + 0.3)
  }
  return { g, at }
}
type Town = ReturnType<typeof town>['g']
const bell = (g: Town): Foe => tower(g)!
const belfryLayer = (g: Town) => g.site.survey.caves.findIndex((c) => c.plan.id === inner.id) + 1
// 鐘楼が動く間、主人公を傷つけずに見ている。
const watch = (g: Town, seconds: number, until?: () => boolean) =>
  run(
    g,
    Math.round(seconds * rate),
    () => {
      g.state.hero.hp = 100
      return {}
    },
    until,
  )

describe('ローデンの都の道', () => {
  it(
    '家が何軒踏み抜かれ、鐘楼が立っていても座っていても、どこへでも行ける',
    { timeout: 200_000 },
    () => {
      const { g } = town(36)
      const all = crushes.map((c) => c.flag)
      for (const flags of [
        ['belfrySits', 'heartOpen'],
        [all[0]!, 'belfrySits'],
        [all[0]!, all[1]!, 'belfrySits', 'bellDown'],
        [...all, 'belfrySits', 'husbandRest', 'heartOpen'],
      ])
        expect(unreached(g.site, flags, 'city'), flags.join()).toEqual([])
    },
  )
  it('大聖堂の床の裂け目と採取局の縦穴は、4本の楔を打った後にだけ通れる', () => {
    const { g } = town(36)
    const open = () =>
      g.site.passages.filter((p) => /city\/(gate|shaft)$/.test(p.id) && g.site.shown(p))
    expect(open()).toHaveLength(0)
    g.set('heartOpen')
    expect(open()).toHaveLength(2)
  })
})
// 踏み下ろす直前に横へ離れた時の、残りの体力。
const strike = (away: number) => {
  const { g, at } = town(44)
  at(995, 366)
  run(g, 40)
  const f = bell(g)
  Object.assign(f, { x: 992, y: 366, facing: 0, mind: 'chase', aware: 1, target: 'hero' })
  f.form['awake'] = 1
  f.act = { name: 'stomp', t: 0, beat: [30, 5, 34], struck: [], aim: 0 }
  run(g, 25)
  at(995, 366 + away)
  g.state.hero.hp = 100
  run(g, 12)
  return g.state.hero.hp
}
describe('歩く鐘楼', () => {
  it('昼は広場に座り、日が落ちると数秒かけて立ち上がって道を歩き出す', () => {
    const { g, at } = town(42.6)
    at(1000, 372)
    run(g, 40)
    const f = bell(g)
    watch(g, 3)
    expect([f.form['awake'], g.flag('belfrySits')]).toEqual([0, 1])
    g.state.time = 43.02
    watch(g, 3)
    expect(f.form['awake']).toBeGreaterThan(0)
    expect(f.form['awake']).toBeLessThan(1)
    expect(g.flag('belfrySits')).toBe(0)
    watch(g, 22)
    expect(Math.hypot(f.x - roost.x, f.y - roost.y)).toBeGreaterThan(3)
  })
  it('夜の間に道の端まで歩き、一晩に一軒だけを踏み抜いて、朝には広場へ戻って座る', () => {
    const { g, at } = town(43.1)
    // 道から離れた北の壁ぎわで見ている。
    const stay = () => at(966, 334)
    stay()
    run(g, 40)
    const f = bell(g),
      far = new Set<number>()
    let most = 0
    watch(g, 95, () => {
      stay()
      round.forEach((p, i) => {
        if (Math.hypot(p.x - f.x, p.y - f.y) < 1.2) far.add(i)
      })
      // どの道からも大きく外れない。
      most = Math.max(most, Math.min(...round.map((p) => Math.hypot(p.x - f.x, p.y - f.y))))
      return false
    })
    expect(far.size).toBe(round.length)
    expect(most).toBeLessThan(8)
    expect(crushes.map((c) => g.flag(c.flag))).toEqual([1, 0, 0])
    g.state.time = 53.7
    Object.assign(f, { x: round[3]!.x, y: round[3]!.y })
    f.form['leg'] = 2
    watch(g, 40, () => {
      stay()
      return g.flag('belfrySits') === 1
    })
    expect(g.flag('belfrySits')).toBe(1)
    expect(Math.hypot(f.x - roost.x, f.y - roost.y)).toBeLessThan(0.8)
  })
  it('鐘は、広い範囲の眠る死者を起こす', () => {
    const { g, at } = town(36)
    at(960, 360)
    run(g, 40)
    const f = bell(g),
      end = round.at(-1)!
    Object.assign(f, { x: end.x, y: end.y })
    f.form['awake'] = 1
    const near = g.active.filter((o) => o.mind === 'rest' && Math.hypot(o.x - f.x, o.y - f.y) < 40)
    expect(near.length).toBeGreaterThan(2)
    f.act = { name: 'toll', t: 0, beat: [30, 12, 48], struck: [] }
    const { cues } = watch(g, 1.5)
    expect(cues.some((c) => c.name === 'bell')).toBe(true)
    expect(near.filter((o) => o.mind === 'rest')).toHaveLength(0)
  })
  it('家の軒下に人がいる夜は、足を下ろさない', () => {
    const { g, at } = town(44)
    const c = crushes[0]
    at(c.x + 1, c.y - 6)
    run(g, 40)
    const f = bell(g)
    Object.assign(f, { x: c.foot.x, y: c.foot.y, cool: { stomp: 1e9, sweep: 1e9, toll: 1e9 } })
    Object.assign(f.form, { awake: 1, errand: 1, leg: c.at, step: 1 })
    g.state.hero.crouch = true
    watch(g, 12, () => {
      at(c.x + 1, c.y - 6)
      f.form['errand'] ??= 1
      return !!f.form['spared']
    })
    expect(f.form['spared']).toBeDefined()
    expect(g.flag(c.flag)).toBe(0)
  })
  it('近づくと足で踏まれるが、横へ離れれば当たらない', () => {
    expect(strike(0)).toBeLessThan(60)
    expect(strike(6)).toBe(100)
  })
  it('刃物では削りきれず、中へ上って綱を切ると鐘が落ちて止まる', () => {
    const { g, at } = town(36)
    at(1000, 372)
    run(g, 40)
    const f = bell(g),
      full = f.hp
    for (let i = 0; i < 20; i++)
      hurtFoe(g, f, { harm: 40, how: 'slash', weight: 0, from: 0, by: 'hero' })
    expect(f.dead).toBeUndefined()
    expect(f.hp).toBeGreaterThan(full * 0.6)
    at(1024, 365.6, belfryLayer(g))
    run(g, 3)
    const cut = () => offers(g).find((o) => o.target.endsWith('/cut'))
    carry(g)
    delete g.state.hero.right
    expect(cut()?.why).toBeTruthy()
    carry(g, 'knife')
    expect(bagAt(g, 'knife')).toBe(0)
    perform(g, cut()!.act, cut()!.target)
    watch(g, 8, () => !!g.flag('bellDown'))
    expect(g.flag('bellDown')).toBe(1)
    // 次の夜になっても、広場から動かない。
    g.state.time = 44
    at(1000, 372)
    watch(g, 12)
    expect(f.form['bell']).toBe(0)
    expect(Math.hypot(f.x - roost.x, f.y - roost.y)).toBeLessThan(1)
  })
  it('中にいる間に歩き出しても、揺れる戸口から塔のそばへ飛び降りられる', () => {
    const { g, at } = town(46)
    at(1012, 384.6, belfryLayer(g))
    at(1012, 384.6, belfryLayer(g))
    g.set('belfrySits', 1)
    g.state.foes = g.state.foes.filter((f) => f.kind !== 'belfry')
    const { hero } = g.state
    at(1000, 372)
    run(g, 40)
    at(1012, 384.6, belfryLayer(g))
    watch(g, 4)
    expect(g.flag('belfrySits')).toBe(0)
    const leap = offers(g).find((o) => o.target.endsWith('/leap'))!
    perform(g, leap.act, leap.target)
    run(g, 3 * rate, {}, () => hero.layer === 0)
    const f = bell(g)
    expect(hero.layer).toBe(0)
    expect(Math.hypot(hero.x - f.x, hero.y - f.y)).toBeLessThan(7)
    expect(g.space.free(0, hero.x, hero.y, hero.z, 0.28)).toBe(true)
  })
  it('遠くにいる間の位置は時刻だけで決まり、道の上を続けて動く', () => {
    let last = along(0)
    for (let s = 1; s < 400; s++) {
      const p = along(s)
      expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(1.05)
      last = p
    }
  })
  it('保存して読み込んでも、踏み抜いた家と落とした鐘が残る', () => {
    const { g, at } = town(44)
    at(1000, 372)
    run(g, 40)
    g.set('crush1')
    g.set('bellDown')
    const next = reload(g)
    run(next, 2)
    expect([next.flag('crush1'), next.flag('bellDown')]).toEqual([1, 1])
    expect(copy(next.state).foes.filter((f) => f.kind === 'belfry')).toHaveLength(1)
  })
})
describe('都の住人', () => {
  it('ベルタの夫は、鎖の長さより先へは出てこない', () => {
    const { g, at } = town(36)
    const s = g.site.seats.find((o) => o.id === 'foe/city/husband')!
    at(s.x + 3, s.y)
    run(g, 40)
    const f = g.state.foes.find((o) => o.seat === s.id)!
    Object.assign(f, {
      mind: 'chase',
      aware: 1,
      target: 'hero',
      seen: { layer: 0, x: s.x + 3, y: s.y, z: s.z, t: g.tick },
    })
    let most = 0
    watch(g, 6, () => {
      most = Math.max(most, Math.hypot(f.x - f.home.x, f.y - f.home.y))
      return false
    })
    expect(most).toBeGreaterThan(0.3)
    expect(most).toBeLessThan(1.7)
  })
})
