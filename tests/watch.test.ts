import { describe, expect, it } from 'vitest'
import type { Game } from '../src/sim/game.ts'
import { dawn } from '../src/sim/night.ts'
import type { FolkId } from '../src/sim/state.ts'
import { onWatch, watching, watchPost, wind } from '../src/sim/watch.ts'
import { calm, put, reload, run, village } from './sim-arena.ts'

// 村の見張り台。立つ人、上り下り、鐘と声。
function settled(folk: readonly FolkId[], time: number) {
  const g = village()
  g.state.time = time
  g.state.night.waves = []
  for (const id of folk)
    Object.assign(g.state.folk[id], { invited: true, met: true, place: 'home' })
  Object.assign(g.state.hero, { x: 437, y: 214, z: g.space.ground(0, 437, 214), layer: 0 })
  for (const f of g.state.foes) f.hidden = true
  calm(g)
  run(g, 100)
  return g
}
const up = (g: Game, id: FolkId) => {
  const f = g.state.folk[id],
    p = watchPost(g, id)!
  return Math.abs(f.z - p.z) < 0.3 && Math.hypot(f.x - p.x, f.y - p.y) < 1
}
describe('見張り', () => {
  it('暮らす人が3人になると当番が立ち、4人からは朝まで続ける', () => {
    const g = settled([], 25.5)
    expect(onWatch(g)).toBeUndefined()
    Object.assign(g.state.folk.jost, { invited: true, place: 'home' })
    expect(onWatch(g)).toEqual({ id: 'jost', through: false })
    // 夜半を過ぎると、下りて眠る。
    expect(watching(g, 'jost')).toBe(false)
    Object.assign(g.state.folk.berta, { invited: true, place: 'home' })
    const { id, through } = onWatch(g)!
    expect(through).toBe(true)
    expect(watching(g, id)).toBe(true)
    g.state.time = 36
    expect(watching(g, id)).toBe(false)
  })
  it('招いた人が複数いれば、夜ごとに交代する', () => {
    const g = settled(['jost', 'berta', 'mathis'], 20)
    const seen = [0, 1, 2].map((d) => {
      g.state.time = 20 + d * 24
      return onWatch(g)!.id
    })
    expect(new Set(seen).size).toBe(3)
  })
  it('日が暮れると梯子を上って台に立ち、明かりが灯る。朝には下りる', () => {
    const g = settled(['jost'], 17.8)
    // 台の近くから歩かせる。
    Object.assign(g.state.folk.jost, { x: 441, y: 211, z: g.space.ground(0, 441, 211) })
    g.state.time = 18.5
    run(g, 60 * 30, {}, () => up(g, 'jost'))
    expect(up(g, 'jost')).toBe(true)
    run(g, 2)
    expect(g.flag('watchLit')).toBe(1)
    const again = reload(g)
    run(again, 30)
    expect(up(again, 'jost')).toBe(true)
    again.state.time = 30.5
    run(again, 40 * 30, {}, () => again.state.folk.jost.z < 15)
    expect(again.state.folk.jost.z).toBeLessThan(15)
    expect(again.flag('watchLit')).toBe(0)
  })
  it('敵が来ると、来る方角を鐘と声で一度だけ知らせ、眠っている主人公を起こす', () => {
    const g = settled(['jost'], 20)
    expect(up(g, 'jost')).toBe(true)
    g.state.hero.asleep = { until: 30, bed: 0, place: '' }
    put(g, 'walker', -45, 0, { passing: true })
    const log = run(g, 90)
    expect(log.cues.filter((c) => c.name === 'bell')).toHaveLength(2)
    const said = log.said.filter((v) => v.startsWith('見張り台の声'))
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('西')
    expect(g.state.hero.asleep).toBeUndefined()
    const again = reload(g)
    expect(run(again, 200).cues.some((c) => c.name === 'bell')).toBe(false)
  })
  it('群れが来る時は、鐘を続けて鳴らす', () => {
    const g = settled(['jost'], 20)
    for (let i = 0; i < 5; i++) put(g, 'walker', 40, i * 2 - 4, { passing: true })
    expect(run(g, 150).cues.filter((c) => c.name === 'bell')).toHaveLength(6)
  })
  it('番がいない夜には、鐘は鳴らない', () => {
    const g = settled([], 20)
    put(g, 'walker', -45, 0, { passing: true })
    expect(run(g, 200).cues.some((c) => c.name === 'bell')).toBe(false)
    expect(g.flag('watchLit')).toBe(0)
  })
  it('見張りがいる夜は、ほかの住民が失われにくい', () => {
    const lost = (folk: readonly FolkId[]) => {
      let n = 0
      for (let i = 0; i < 160; i++) {
        const g = base[folk.length ? 1 : 0]
        g.state.time = 24 * (i + 2) + 6
        g.state.night.kind = 'horde'
        for (const f of Object.values(g.state.folk)) f.alive = true
        dawn(g)
        if (!g.state.folk.liese.alive) n++
      }
      return n
    }
    const base = [settled([], 20), settled(['jost', 'berta'], 20)] as const
    expect(lost(['jost', 'berta'])).toBeLessThan(lost([]))
  })
  it('方角の言葉は、地図の向きと合う', () => {
    expect([0, Math.PI / 2, Math.PI, -Math.PI / 2].map(wind)).toEqual(['東', '南', '西', '北'])
  })
})
