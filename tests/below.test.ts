import { describe, expect, it } from 'vitest'
import { Air } from '../src/render/air.ts'
import { Game } from '../src/sim/game.ts'
import { gather } from '../src/sim/lamps.ts'
import { spawn } from '../src/sim/foes/spawn.ts'
import { newState } from '../src/sim/state.ts'
import { begin, step } from '../src/sim/step.ts'
import { still } from '../src/sim/input.ts'
import { leaks, shaken } from '../src/view/below.ts'
import { Effects } from '../src/view/effects.ts'
import { build } from '../src/world/build.ts'
import type { Chamber } from '../src/world/site.ts'

// ほかの階の気配。薬屋の1階と2階で確かめる。
const site = build(1),
  house = site.houses.find((h) => h.name === '薬屋')!,
  named = (name: string) => house.rooms.find((r) => r.name === name)!
const standing = (r: Chamber) => {
  const s = newState(1, 'knight', { layer: 0, x: r.cx, y: r.cy, z: r.z + 0.05, turn: 0 })
  s.beat.next = 1e6
  const g = new Game(s, site)
  begin(g, false)
  s.foes = []
  g.active = []
  return g
}
const lamplit = (g: Game, r: Chamber, on: boolean) => {
  for (const l of site.glows)
    if (site.room(l) === r) g.state.fires[l.item] = on ? g.state.time + 99 : 0
  gather(g)
}

describe('手に持つ灯り', () => {
  it('床の縁に立っても、灯りが床の外へ出ない', () => {
    const n = site.survey.caves.findIndex((c) => c.plan.id === 'city-belfry') + 1,
      cave = site.cave(n)!
    const s = newState(1, 'knight', { layer: n, x: 1012, y: 384, z: 11, turn: 0 })
    s.hero.left = { id: 'torch', n: 1, wear: 1, loaded: true }
    const g = new Game(s, site),
      { hero } = s
    begin(g, false)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2
      // 縁のすぐ内側まで寄せる。
      let far = 0
      while (cave.open(1012 + Math.cos(a) * far, 384 + Math.sin(a) * far) < -0.3) far += 0.05
      Object.assign(hero, { x: 1012 + Math.cos(a) * far, y: 384 + Math.sin(a) * far })
      for (let t = 0; t < 8; t++) {
        hero.facing = (t / 8) * Math.PI * 2
        gather(g)
        const l = g.lamps.find((v) => v.by === 'hero')!
        expect(cave.open(l.x, l.y)).toBeLessThan(0)
      }
    }
  })
})
describe('ほかの階の気配', () => {
  it('下の階に灯りがある時だけ、床板の隙間から光が漏れる', () => {
    const bedroom = named('寝室'),
      g = standing(bedroom)
    for (const r of ['店', '台所']) lamplit(g, named(r), false)
    const dark = leaks(g, bedroom)?.lamps.length ?? 0
    lamplit(g, named('店'), true)
    const lit = leaks(g, bedroom)!
    expect(lit.lamps.length).toBeGreaterThan(dark)
    expect(lit.lamps.length).toBeLessThanOrEqual(4)
    // 下を通る者の影だけを渡し、姿は渡さない。
    const f = spawn(g, 'walker', { layer: 0, x: bedroom.cx, y: bedroom.cy, z: 11.05, turn: 0 })
    g.active.push(f)
    expect(leaks(g, bedroom)!.shades).toEqual([[f.x, f.y]])
  })
  it('石の床や、1階からは漏れない', () => {
    const shop = named('店')
    expect(leaks(standing(shop), shop)).toBeUndefined()
  })
  it('上の階を死者が歩くと、その真下に埃が落ちる', () => {
    const bedroom = named('寝室'),
      below = house.rooms.find((r) => {
        const p = { layer: 0, x: bedroom.cx, y: bedroom.cy, z: 11.3 }
        return site.room(p) === r
      })!,
      g = standing(below)
    const f = spawn(g, 'walker', {
      layer: 0,
      x: bedroom.cx,
      y: bedroom.cy,
      z: bedroom.z + 0.05,
      turn: 0,
    })
    g.state.foes.push(f)
    const effects = new Effects(),
      air = new Air()
    let steps = 0
    for (let i = 0; i < 90; i++) {
      // 足音の合図は、本物の歩みから出す。
      f.x = bedroom.cx + Math.sin(i * 0.1) * 0.8
      step(g, still())
      steps += g.cues.filter((c) => c.name === 'step' && c.z > bedroom.z - 0.5).length
      effects.react(g, g.cues)
    }
    expect(steps).toBeGreaterThan(0)
    effects.draw(air, () => true)
    expect(air.count).toBeGreaterThan(5)
  })
  it('家のそばの大きな足音は部屋じゅうに、遠くや小さな足音は何も落とさない', () => {
    const r = named('店'),
      hero = { layer: 0, x: r.cx, y: r.cy, z: r.z }
    const near = shaken(r, hero, { x: hero.x + 8, y: hero.y, z: 11, loud: 18 })
    expect(near!.wide).toBeGreaterThan(0.5)
    expect(shaken(r, hero, { x: hero.x + 8, y: hero.y, z: 11, loud: 6 })).toBeUndefined()
    expect(shaken(r, hero, { x: hero.x + 20, y: hero.y, z: 11, loud: 18 })).toBeUndefined()
    expect(shaken(undefined, hero, { x: hero.x, y: hero.y, z: 14, loud: 18 })).toBeUndefined()
  })
})

describe('地下の出口', () => {
  it('歩いて出る所には、登り口の形がある', () => {
    // 坑口はそのまま外へ続き、鐘楼は塔の中、管の裂け目は膜を抜ける。
    const open = new Set(['pass/mine/portal', 'pass/city/belfry', 'pass/fortress/nerve'])
    const bare = site.passages
      .flatMap((p) => [p.a, p.b].map((e) => ({ id: p.id, e })))
      .filter(
        ({ id, e }) =>
          e.layer &&
          !open.has(id) &&
          !site.items.some(
            (i) =>
              /^(ladder|stairOut|rockOut|liftCage)/.test(i.part) &&
              i.layer === e.layer &&
              Math.hypot(i.x - e.x, i.y - e.y) < 2.3,
          ),
      )
    expect(bare.map((v) => v.id)).toEqual([])
  })
})
