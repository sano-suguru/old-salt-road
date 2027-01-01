import { beforeEach, describe, expect, it } from 'vitest'
import type { Thing } from '../src/render/stage.ts'
import { recentProgress } from '../src/sim/cause.ts'
import { blaze } from '../src/sim/shots.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { open } from '../src/sim/stores.ts'
import { objects } from '../src/view/objects.ts'
import { begun, done, ends, strikes, type Fall } from '../src/world/fall.ts'
import { falls } from '../src/world/regions/falls.ts'
import { Router } from '../src/world/route.ts'
import { partOf, type Pos } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import { carry, forked, order, put, run, village } from './sim-arena.ts'
import { offers } from '../src/sim/offers.ts'
import { stroll, unreached } from './world-walk.ts'

// 施設が崩れる所。知らせがあること、逃げられること、崩れた後に道が増えることを確かめる。
const by = (id: string) => falls.find((f) => f.id === id)!
// 倒れる向きに沿って u、左右に v の所。
const spot = (g: Game, f: Fall, u: number, v = 0): Pos => {
  const x = f.x + Math.cos(f.turn) * u - Math.sin(f.turn) * v,
    y = f.y + Math.sin(f.turn) * u + Math.cos(f.turn) * v
  return { layer: 0, x, y, z: g.space.stand(0, x, y, g.space.ground(0, x, y)) }
}
let g: Game
beforeEach(() => {
  g = village()
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  g.state.foes = []
  g.active = []
  g.state.time = 36
  g.state.night.day = 99
  g.state.beat.next = 1e6
}, 120000)
const stand = (p: Pos) => Object.assign(g.state.hero, p, { vx: 0, vy: 0, hp: 100, wounds: [] })
// 下敷きになる範囲の中の、立てる所。
const middle = (f: Fall) => f.hit.from + (f.hit.to - f.hit.from) * 0.36
// 崩れ終わるまで進める。
const wait = (f: Fall) => run(g, ends(f) + 5, {}, () => !!g.flag(done(f)))

describe.each(falls.map((f) => [f.id, f] as const))('%s', (_, f) => {
  it('印が立つと崩れ始め、2秒以上きしんで傾いてから倒れ、元に戻らない', () => {
    stand(spot(g, f, 2, f.hit.half + 4))
    run(g, 30)
    expect(g.flag(begun(f))).toBe(0)
    g.set(f.when[0]!, 1)
    const log = run(g, 2, {})
    expect(g.flag(begun(f))).toBeGreaterThan(0)
    expect(log.said).toContain(f.warned)
    const lean = () => {
      const out: Thing[] = []
      objects(g, out, () => true, 0, 0)
      return Math.abs(out.find((t) => t.part === f.pieces[0]!.part)!.tilt!)
    }
    const early = lean(),
      more = run(g, 2 * rate)
    expect(g.flag(done(f))).toBe(0)
    expect(lean()).toBeGreaterThan(early)
    expect(lean()).toBeLessThan(0.12)
    expect(more.cues.filter((c) => ['creak', 'crack'].includes(c.name)).length).toBeGreaterThan(3)
    expect(more.news.some((n) => n.kind === 'shake')).toBe(true)
    const last = wait(f)
    const snap = last.cues.find((c) => c.name === 'tendon' && c.stuff === 'rope')
    expect(snap?.t).toBe(g.flag(begun(f)) + Math.round(f.warn * rate))
    const landed = g.flag(begun(f)) + strikes(f)
    expect(g.tick).toBe(g.flag(begun(f)) + ends(f))
    const hits = last.cues.filter((c) => c.name === 'collapse' && c.t === landed)
    expect(hits.map((c) => c.stuff)).toEqual(['wood', 'rubble', 'rubble'])
    expect(hits[1]?.x).not.toBe(hits[2]?.x)
    expect(recentProgress(g)).toBe(f.opened)
    expect(last.said).toContain(f.told)
    expect(g.state.hero.hp).toBe(100)
    run(g, 5 * rate)
    expect([g.flag(begun(f)) > 0, g.flag(done(f))]).toEqual([true, 1])
    expect(
      f.rest.every((part) => g.site.items.some((o) => o.part === part && g.site.shown(o))),
    ).toBe(true)
  })
  it('遠くにいる間は始まらず、来た時に始まる', () => {
    stand(spot(g, f, 0, f.near + 2))
    g.set(f.when[0]!, 1)
    run(g, 3 * rate)
    expect(g.flag(begun(f))).toBe(0)
    stand(spot(g, f, 2, f.hit.half + 4))
    run(g, 2)
    expect(g.flag(begun(f))).toBeGreaterThan(0)
  })
  it('真下にいても、傾き始めてから走れば逃げられる', () => {
    for (const side of [-1, 1]) {
      g.set(f.when[0]!, 1)
      g.set(begun(f), 0)
      g.set(done(f), 0)
      stand(spot(g, f, middle(f)))
      run(g, 2)
      // 気づくまでの半秒を引いても、残りの時間で範囲の外へ出られる。
      run(g, Math.round(rate / 2))
      const way = f.turn + (side * Math.PI) / 2
      run(g, ends(f), { mx: Math.cos(way), my: Math.sin(way), run: true }, () => !!g.flag(done(f)))
      expect(g.state.hero.hp, `${side}`).toBe(100)
    }
  })
  it('逃げなければ重い傷を負うが、傷のない体なら死なず、残骸に埋まらない', () => {
    stand(spot(g, f, middle(f)))
    g.set(f.when[0]!, 1)
    run(g, 2)
    wait(f)
    const h = g.state.hero
    expect(h.hp).toBeLessThan(80)
    expect(h.dead).toBeUndefined()
    run(g, 10)
    expect(g.space.free(0, h.x, h.y, h.z, 0.24)).toBe(true)
  })
  it('下敷きになって命を落とした時は、その後に開いた道を知らせない', () => {
    stand(spot(g, f, middle(f)))
    g.state.hero.hp = 1
    g.set(f.when[0]!)
    wait(f)
    expect(g.state.hero.dead).toBeDefined()
    expect(g.flag(done(f))).toBe(1)
    expect(recentProgress(g)).toBeUndefined()
  })
  it('敵も下敷きになる', () => {
    stand(spot(g, f, 2, f.hit.half + 6))
    const p = spot(g, f, middle(f)),
      foe = put(g, 'walker', p.x - g.state.hero.x, p.y - g.state.hero.y, { mind: 'work' })
    g.set(f.when[0]!, 1)
    run(g, 2)
    run(
      g,
      ends(f) + 5,
      () => {
        Object.assign(foe, { x: p.x, y: p.y, z: p.z })
        return {}
      },
      () => !!g.flag(done(f)),
    )
    expect(foe.dead).toBeDefined()
  })
  it('傾いている途中で保存しても、同じように崩れる', () => {
    stand(spot(g, f, 2, f.hit.half + 5))
    g.set(f.when[0]!, 1)
    run(g, rate)
    const [again, whole] = forked(g, ends(f))
    expect(whole!.flags[done(f)]).toBe(1)
    expect(again).toEqual(whole)
  })
  it('動く部品も、残る部品も実在する', () => {
    for (const part of [...f.rest, ...f.pieces.map((p) => p.part), ...f.shards.map(([p]) => p)])
      expect(() => partOf(part), part).not.toThrow()
  })
})
describe('古戦場の攻城塔', () => {
  const f = by('siege')
  it('倒れる前も後も根元の荷を調べられ、取った物は戻らない', () => {
    const id = 'store/field/tower'
    const cargo = () => offers(g).find((o) => o.target === id)
    stand(spot(g, f, -2.4, -2.2))
    expect(cargo()?.text).toBe('攻城塔の荷を調べる')
    const items = open(g, id)!
    expect(items.pop()).toBeDefined()
    const left = [...items]
    g.set('towerCut', 1)
    wait(f)
    expect(g.flag(done(f))).toBe(1)
    expect(cargo()?.text).toBe('攻城塔の荷を調べる')
    expect(open(g, id)).toEqual(left)
  })
  it('根元の綱を切ると崩れる。斧か鋸が要る', () => {
    const post = g.site.posts.find((p) => p.id.endsWith('field/towerCore'))!
    stand({ ...post, x: post.x - 0.3 })
    const deed = () => offers(g).find((o) => o.target === post.id)
    expect(deed()?.why).toBeDefined()
    carry(g, 'hatchet')
    expect(deed()?.why).toBeUndefined()
    order(g, { do: 'use', act: 'deed', target: post.id })
    run(g, 10 * rate, {}, () => !!g.flag(begun(f)))
    expect(g.flag(begun(f))).toBeGreaterThan(0)
    // 切った所は倒れる向きの反対側なので、その場にいても当たらない。
    wait(f)
    expect(g.state.hero.hp).toBe(100)
    expect(deed()).toBeUndefined()
  })
  it('坑道の落ちた天井をつるはしで掘り崩すと、下にいても塔が倒れ、口が開く', () => {
    const post = g.site.posts.find((p) => p.id.endsWith('field/sap/dig'))!,
      sap = g.site.passages.find((p) => p.id.endsWith('field/sap'))!
    stand({ ...post, y: post.y + 0.4 })
    const deed = () => offers(g).find((o) => o.target === post.id)
    expect(deed()?.why).toBeDefined()
    carry(g, 'pickaxe')
    expect(deed()?.why).toBeUndefined()
    order(g, { do: 'use', act: 'deed', target: post.id })
    const log = run(g, 12 * rate + ends(f), {}, () => !!g.flag(done(f)))
    expect(g.flag(done(f))).toBe(1)
    expect(log.said).toContain(f.under!.warned)
    expect(recentProgress(g)).toBe(f.under!.opened)
    expect(log.said).toContain(f.under!.told)
    expect(log.said).not.toContain(f.warned)
    // 天井の下にいても、下敷きにはならない。
    expect(g.state.hero.hp).toBe(100)
    expect(g.site.shown(sap)).toBe(true)
    expect(deed()).toBeUndefined()
    expect(offers(g).some((o) => o.act === 'pass' && o.target === sap.id)).toBe(true)
  })
  it('番人のつるはしは、一度だけ取れる', () => {
    const post = g.site.posts.find((p) => p.id.endsWith('field/pick'))!
    stand({ ...post, x: post.x - 0.9 })
    const deed = () => offers(g).find((o) => o.target === post.id)
    expect(deed()).toBeDefined()
    order(g, { do: 'use', act: 'deed', target: post.id }, 20)
    expect(g.state.hero.bag.some((s) => s.id === 'pickaxe')).toBe(true)
    expect(deed()).toBeUndefined()
  })
  it('足元で油が燃えると崩れ、離れた火では崩れない', () => {
    stand(spot(g, f, 0, 9))
    blaze(g, spot(g, f, 0, 6), 1.5, 0.16)
    run(g, 20)
    expect(g.flag(begun(f))).toBe(0)
    blaze(g, spot(g, f, 1, 3), 1.5, 0.16)
    run(g, 2)
    expect(g.flag(begun(f))).toBeGreaterThan(0)
  })
  it('楔を打った後にそばへ来ると崩れる', () => {
    stand(spot(g, f, 0, 9))
    g.set('stake/field', 1)
    run(g, 2)
    expect(g.flag(begun(f))).toBeGreaterThan(0)
  })
  it('倒れると坑道への口が開き、納骨所の番人の部屋まで歩いて行ける。前後とも、どこへも行ける', () => {
    const sap = g.site.passages.find((p) => p.id.endsWith('field/sap'))!,
      from = spot(g, f, 3.4, 3)
    const way = () => stroll(new Router(new Space(g.site)), from, sap.a)
    expect(g.site.shown(sap)).toBe(false)
    g.set(begun(f), 1)
    g.set(done(f), 1)
    expect(g.site.shown(sap)).toBe(true)
    // 倒れた塔の上を通れば、溝へ下りずに着く。
    expect(way()).toBeLessThan(14)
    const { layer } = sap.b,
      keeper = { layer, x: 547, y: 780.6, z: g.space.ground(layer, 547, 780.6) }
    expect(stroll(new Router(new Space(g.site)), sap.b, keeper)).toBeLessThan(70)
    for (const flags of [[], [begun(f), done(f), 'stake/field']])
      expect(unreached(g.site, flags, 'field'), flags.join()).toEqual([])
  })
})
describe('都の東の柱', () => {
  const f = by('rib')
  it('坑道の楔を打つまでは落ちない', () => {
    stand(spot(g, f, 6, 6))
    run(g, 3 * rate)
    expect(g.flag(begun(f))).toBe(0)
  })
  it('落ちると城壁に口が開き、町から外へまっすぐ出られる。前後とも、どこへも行ける', () => {
    const inside = spot(g, f, 8, -4.6),
      outside = spot(g, f, 17, -1)
    const way = () => stroll(new Router(new Space(g.site)), inside, outside)
    expect(way()).toBeGreaterThan(60)
    g.set(begun(f), 1)
    g.set(done(f), 1)
    expect(way()).toBeLessThan(20)
    for (const flags of [
      ['knellSits', 'heartOpen'],
      ['knellSits', 'heartOpen', begun(f), done(f), 'stake/mine'],
      ['knellSits', 'crush1', 'crush2', 'crush3', begun(f), done(f), 'stake/mine'],
    ])
      expect(unreached(g.site, flags, 'city'), flags.join()).toEqual([])
  })
  it('壁の上にいても、落ちて死なない', () => {
    const top = spot(g, f, 12.6)
    stand({ ...top, z: g.space.stand(0, top.x, top.y, top.z + 20) })
    const high = g.state.hero.z
    g.set(f.when[0]!, 1)
    run(g, 2)
    wait(f)
    run(g, 2 * rate)
    expect(g.state.hero.z).toBeLessThan(high - 4)
    expect(g.state.hero.dead).toBeUndefined()
    expect(g.state.hero.hp).toBeGreaterThan(40)
  })
})
describe('城塞の灯りの塔', () => {
  const f = by('lamp')
  it('楔を打った所にいれば当たらない', () => {
    const post = g.site.posts.find((p) => p.id === 'stake/fortress/stake')!
    stand({ ...post, x: post.x + 1.6, y: post.y + 0.6 })
    g.set('stake/fortress', 1)
    run(g, 2)
    expect(g.flag(begun(f))).toBeGreaterThan(0)
    wait(f)
    expect(g.state.hero.hp).toBe(100)
  })
  it('灯りが口の歯を砕き、骨の門を通らずに中庭へ出られる。前後とも、どこへも行ける', () => {
    const inside = spot(g, f, 9.4, -0.9),
      outside = spot(g, f, 16, -0.6)
    const way = () => stroll(new Router(new Space(g.site)), inside, outside)
    expect(way()).toBeGreaterThan(24)
    g.set(begun(f), 1)
    g.set(done(f), 1)
    expect(way()).toBeLessThan(10)
    for (const flags of [[], ['stake/fortress'], [begun(f), done(f), 'stake/fortress']])
      expect(unreached(g.site, flags, 'fortress'), flags.join()).toEqual([])
  })
})
