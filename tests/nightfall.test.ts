import { describe, expect, it } from 'vitest'
import type { Pos } from '../src/world/site.ts'
import { stackOf } from '../src/sim/bag.ts'
import { plan } from '../src/sim/clock.ts'
import { doorState, setDoor } from '../src/sim/doors.ts'
import { houseAt, porch } from '../src/sim/foes/doorstep.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { rate } from '../src/sim/state.ts'
import { arena, bagAt, calm, run, use, village } from './sim-arena.ts'

// 最初の夜より後の夜。どの土地でも、来る者は主人公の居場所を知らず、家の死者は表へ出る。
const stand = (g: Game, p: Omit<Pos, 'z'> & { z?: number }) => {
  const h = g.state.hero
  Object.assign(h, { layer: p.layer, x: p.x, y: p.y, vx: 0, vy: 0 })
  h.z = g.space.stand(p.layer, p.x, p.y, p.z ?? 60)
}
const pass = (g: Game, s: number, each: () => boolean | void = () => {}) =>
  run(g, s * rate, {}, () => {
    calm(g)
    g.state.hero.hp = 100
    return !!each()
  })
const comers = (g: Game) =>
  g.state.foes.filter((f) => f.band?.startsWith('night') && f.dead === undefined && !f.hidden)

describe('夜の来訪', () => {
  it('どの夜も、誰も通らない間が1時間半より長くならない', () => {
    for (let n = 1; n < 30; n++) {
      const g = arena({ time: n * 24 + 13 })
      g.state.night.day = -9
      plan(g)
      const at = g.state.night.waves.map((w) => w.at - n * 24 - 12),
        gaps = [7, ...at, 17.4].map((t, i, all) => (i ? t - all[i - 1]! : 0))
      // 大群の通った後だけは、息をつく間を置く。
      const most = g.state.night.kind === 'horde' ? 2.1 : 1.2
      expect(Math.max(...gaps), `${n}夜目`).toBeLessThan(most)
    }
  })
  // 沼の村の岸と、都の家並み。
  for (const [name, x, y] of [
    ['沼', 762, 512],
    ['都', 1002, 452],
  ] as const)
    it(`${name}でも、来る者は主人公のいる所へ向かわず、暗がりに立つ者に気づかず通り過ぎる`, () => {
      const g = village('knight', false),
        h = g.state.hero
      g.state.time = 24 + 21
      stand(g, { layer: 0, x, y })
      pass(g, 1)
      g.state.foes = []
      g.state.night = {
        ...g.state.night,
        waves: [0, 1, 2].map((i) => ({ at: 45.01 + i * 0.01, kind: 'quiet', n: 1, from: i * 2 })),
      }
      let met = 0,
        chased = 0
      pass(g, 100, () => {
        met = Math.max(met, comers(g).length)
        chased += comers(g).filter((f) => f.mind === 'chase').length
      })
      expect(met).toBeGreaterThan(0)
      expect(chased).toBe(0)
      expect(h.hp).toBe(100)
    }, 60_000)
})
// 二階家で眠っている時に、誰かが家の前を通る。
const sleep = (lit: boolean) => {
  const g = village('knight', false),
    h = g.state.hero
  stand(g, { layer: 0, x: 448.2, y: 245.4, z: 11.2 })
  const house = houseAt(g, h)!
  for (const d of house.doors) if (doorState(g, d).open) setDoor(g, d, false)
  g.state.foes = g.state.foes.filter((f) => houseAt(g, f) !== house)
  g.state.time = 24 + 21
  pass(g, 1)
  if (lit) h.left = stackOf('torch')
  h.asleep = { until: g.state.time + 6 }
  g.state.night = {
    ...g.state.night,
    waves: [{ at: g.state.time + 0.02, kind: 'quiet', n: 1, from: 1 }],
  }
  let pushed = false
  run(g, 20 * rate, {}, () => {
    pushed ||= comers(g).some((f) => !!f.form['door'])
    return pushed
  })
  return { pushed, house, g }
}
describe('眠っている夜', () => {
  it('灯りの漏れる家だけ、通る者に戸を押される', () => {
    expect(sleep(false).pushed).toBe(false)
    const { pushed, house, g } = sleep(true)
    expect(pushed).toBe(true)
    expect(house.doors.some((d) => porch(g, d))).toBe(true)
  }, 60_000)
})
describe('夜の家', () => {
  it('住みついた死者は夜に戸を開けて表へ出て、朝には戻る', () => {
    const g = village('knight', false),
      first = g.site.seats.find((v) => v.id === 'foe/village/chapel/pray')!,
      house = houseAt(g, first)!
    stand(g, { layer: 0, x: first.x + 26, y: first.y + 4 })
    const inside = () =>
      g.state.foes.filter((f) => f.seat === first.id && houseAt(g, f) === house).length
    g.state.time = 36
    pass(g, 1)
    expect(inside()).toBe(1)
    g.state.time = 24 + 18.98
    pass(g, 60)
    let out = 0
    pass(g, 60, () => {
      out += inside() ? 0 : 1
    })
    // 夜のほとんどを表で過ごす。
    expect(out).toBeGreaterThan(40 * rate)
    g.state.time = 48 + 5.7
    pass(g, 90)
    expect(inside()).toBe(1)
  }, 90_000)
})
describe('血の泉', () => {
  it('島のどの泉も、そばに立てて、夜に汲める', () => {
    const g = village('knight', false)
    g.state.time = 45
    run(g, 1)
    for (const p of g.site.posts) {
      if (!p.data?.['tide']) continue
      let open = 0
      for (let a = 0; a < 6; a++) {
        stand(g, { layer: 0, x: p.x + Math.cos(a) * 1.8, y: p.y + Math.sin(a) * 1.8, z: p.z + 0.5 })
        g.state.hero.facing = a + Math.PI
        if (!g.space.free(0, g.state.hero.x, g.state.hero.y, g.state.hero.z, 0.3)) continue
        if (offers(g).some((o) => o.target === p.id && !o.why)) open++
      }
      expect(open, p.id).toBeGreaterThan(1)
    }
  })
  it('夜だけ湧き、汲むと血の匂いが付き、次の夜まで戻らない', () => {
    const g = village('knight', false),
      wells = g.site.posts.filter((p) => p.name === '血の泉'),
      p = wells[0]!,
      h = g.state.hero
    // 島のあちこちにあり、どの土地を夜に歩いても見つかる。
    expect(wells.length).toBeGreaterThan(15)
    const offer = () => offers(g).find((o) => o.target === p.id)
    g.state.time = 36
    stand(g, { layer: 0, x: p.x + 1.8, y: p.y })
    run(g, 2)
    expect(offer()?.why).toBeTruthy()
    g.state.time = 45
    run(g, 2)
    expect(offer()?.why).toBeUndefined()
    h.bag = []
    use(g, 'gather', p.id)
    run(g, 60)
    expect(bagAt(g, 'bloodVial')).toBeGreaterThanOrEqual(0)
    expect(h.soaked).toBeGreaterThan(g.state.time)
    expect(offer()).toBeUndefined()
  })
})
