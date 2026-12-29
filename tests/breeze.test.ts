import { describe, expect, it } from 'vitest'
import { partOf } from '../src/world/site.ts'
import { Air } from '../src/render/air.ts'
import type { Lamp } from '../src/sim/game.ts'
import { airs } from '../src/view/airs.ts'
import { Breeze, cells, gust, metres, strength, surge } from '../src/view/breeze.ts'
import { Effects } from '../src/view/effects.ts'
import { moths } from '../src/view/moths.ts'
import { regions } from '../src/world/regions/index.ts'
import { arena } from './sim-arena.ts'

const span = (from: number, to: number, by: number) =>
  Array.from({ length: Math.ceil((to - from) / by) }, (_, i) => from + i * by)
const times = span(0, 600, 0.5)
// 図の中で、世界のその点にあたる升の、押される向き。
const lean = (data: Uint8Array, x: number, y: number) => {
  const at = (v: number) =>
      (((Math.floor(v / (metres / cells)) % cells) + cells) % cells) as number,
    k = (at(x) + at(y) * cells) * 4
  return [(data[k]! - 128) / 100, (data[k + 1]! - 128) / 100] as const
}

describe('風', () => {
  it('普段は弱く、時々強まり、嵐ではいつも大きい', () => {
    const calm = times.map((t) => strength(t, 0.18, 0, 0)).sort((a, b) => a - b),
      storm = times.map((t) => strength(t, 1, 0, 0)).sort((a, b) => a - b),
      mid = (v: number[]) => v[v.length >> 1]!
    expect(mid(calm)).toBeLessThan(0.22)
    expect(calm.at(-1)).toBeGreaterThan(0.38)
    expect(mid(storm)).toBeGreaterThan(mid(calm) * 2.5)
    const strong = times.filter((t) => surge(t) > 0.5).length / times.length
    expect(strong).toBeGreaterThan(0.05)
    expect(strong).toBeLessThan(0.4)
  })
  it('草地の全部が同時には揺れず、波が風下へ渡る', () => {
    const at = (t: number, x: number) => strength(t, 0.3, x, 0)
    let same = 0,
      later = 0
    for (const t of times) {
      same += Math.abs(at(t, 0) - at(t, 7))
      later += Math.abs(at(t, 0) - at(t + (7 * 0.94) / 7, 7))
    }
    expect(later).toBeLessThan(same * 0.6)
  })
  it('通った所の草は体から外へ倒れ、離れると起きる', () => {
    const b = new Breeze(),
      c = { x: 100, y: -40 },
      w = { layer: 0, z: 0, x: 100.17, y: -39.83, r: 0.4 }
    b.update(c, 0, 1 / 30, 0, [w])
    expect(lean(b.data, w.x + 0.4, w.y)[0]).toBeGreaterThan(0.4)
    expect(lean(b.data, w.x - 0.4, w.y)[0]).toBeLessThan(-0.4)
    for (let i = 1; i < 30; i++) b.update(c, i / 30, 1 / 30, 0, [])
    expect(lean(b.data, w.x - 0.4, w.y)[0]).toBeLessThan(-0.15)
    for (let i = 30; i < 200; i++) b.update(c, i / 30, 1 / 30, 0, [])
    expect(lean(b.data, w.x - 0.4, w.y)[0]).toBeGreaterThan(-0.05)
  })
})

describe('風の音', () => {
  it('草木が大きく揺れる時に、音も強まる', () => {
    const at = { x: 1200, y: 180 },
      loud = times.filter((t) => gust(t, at.x, at.y) > 0.6),
      mean = (list: number[]) =>
        list.reduce((a, t) => a + strength(t, 0.3, at.x, at.y), 0) / list.length
    expect(mean(loud)).toBeGreaterThan(mean(times) * 1.5)
  })
})

describe('風に揺れる部品', () => {
  it('草と布は大きく、木は枝先だけが、小さくしなる', () => {
    for (const name of ['reeds', 'clothLine', 'bannerRed', 'stallVillage', 'lanternPost'])
      expect(partOf(name).limber, name).toBeDefined()
    expect(partOf('oak').limber!.from).toBeGreaterThan(0.8)
    expect(partOf('oak').limber!.only).not.toContain('bark')
    for (const name of ['houseA', 'fenceRail', 'marketHall'])
      expect(partOf(name).limber, name).toBeUndefined()
  })
})

// 風の吹く間に現れた粒。
const blown = (region: string, wind: number, seconds = 40) => {
  const g = arena({ time: 12 }),
    e = new Effects(),
    seen = new Set<object>()
  g.state.weather.wind = wind
  let high = 0
  for (let i = 0; i < seconds * 30; i++) {
    e.weather(g, i / 30, 1 / 30, true, airs[region]!.drift)
    e.step(1 / 30, 0)
    for (const p of e['list']) {
      seen.add(p)
      if (p.t > 0.4) high = Math.max(high, p.vx)
    }
  }
  return {
    count: seen.size,
    high,
    whats: new Set([...seen].map((p) => (p as { what: string }).what)),
  }
}
describe('舞う物', () => {
  it('地上のどの地域にも、風で舞う物がある', () => {
    for (const r of regions) expect(airs[r.id]?.drift.length, r.id).toBeGreaterThan(0)
  })
  it('風が強いほど多く舞い、速く流れる', () => {
    for (const region of ['village', 'marsh', 'fortress', 'road']) {
      const calm = blown(region, 0),
        storm = blown(region, 1)
      expect(storm.count, region).toBeGreaterThan(calm.count * 1.5)
      expect(storm.high, region).toBeGreaterThan(calm.high + 1)
    }
  })
  it('地下では、落ち葉も綿毛も舞わない', () => {
    const g = arena({ time: 12 }),
      e = new Effects()
    g.state.hero.layer = 1
    for (let i = 0; i < 300; i++) e.weather(g, i / 30, 1 / 30, false, ['leaf', 'fluff', 'straw'])
    expect(e['list']).toHaveLength(0)
  })
})

describe('火に寄る蛾', () => {
  const count = (hour: number, more: Partial<Lamp>, weather = 'clear') => {
    const g = arena({ time: hour }),
      air = new Air(),
      { x, y, z } = g.state.hero
    Object.assign(g.state.weather, { kind: weather })
    g.lamps = [
      { layer: 0, x: x + 2, y, z: z + 1, kind: 'fire', power: 1.8, reach: 7, flame: 0.5, ...more },
    ]
    moths(g, 3, air, () => true)
    return air.count
  }
  it('夜の焚き火と松明に、数匹が寄る', () => {
    for (const kind of ['fire', 'torch'] as const) {
      expect(count(23, { kind })).toBeGreaterThan(0)
      expect(count(23, { kind })).toBeLessThan(8)
    }
  })
  it('昼と雨の間は、寄らない', () => {
    expect(count(12, {})).toBe(0)
    expect(count(23, {}, 'rain')).toBe(0)
  })
  it('神の血の灯りには、一匹も寄らない', () => {
    expect(count(23, { kind: 'blood' })).toBe(0)
  })
})
