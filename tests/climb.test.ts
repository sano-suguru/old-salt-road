import { describe, expect, it } from 'vitest'
import { summit } from '../src/sim/climb.ts'
import { offers } from '../src/sim/offers.ts'
import { run, use, village } from './sim-arena.ts'

// 世界の全部の梯子。登る操作が出たら、必ず上の床に着く。
describe('梯子', () => {
  it('登る操作を出す梯子は、上の床へ降り立て、そこから下りられる', () => {
    const g = village(),
      { hero } = g.state
    for (const s of g.site.seats) g.state.spent[s.id] = 1
    const lost: string[] = []
    let tried = 0
    for (const [i, c] of g.site.climbs.entries()) {
      if (c.when) continue
      for (let k = 0; k < 8; k++) {
        const x = c.x + Math.cos((k * Math.PI) / 4) * 0.7,
          y = c.y + Math.sin((k * Math.PI) / 4) * 0.7,
          z = g.space.stand(c.layer, x, y, c.z0 + 0.4)
        if (Math.abs(z - c.z0) > 0.6 || !g.space.free(c.layer, x, y, z, 0.27, 1.7)) continue
        Object.assign(hero, { layer: c.layer, x, y, z, vx: 0, vy: 0, vz: 0, hp: 100, breath: 100 })
        delete hero.climbing
        g.state.foes = []
        g.active = []
        const o = offers(g).find((v) => v.act === 'climb' && v.target === String(i))
        if (o?.data !== 'up') continue
        tried++
        use(g, 'climb', o.target, 'up')
        run(g, 420, { my: -1 }, () => !hero.climbing)
        const at = `${i} (${c.x.toFixed(0)}, ${c.y.toFixed(0)})`
        if (Math.abs(hero.z - c.z1) > 0.8) lost.push(`${at} 上`)
        else {
          const back = offers(g).find((v) => v.act === 'climb' && v.target === String(i))
          if (back?.data === 'down') {
            use(g, 'climb', back.target, 'down')
            run(g, 420, { my: 1 }, () => !hero.climbing)
          }
          if (Math.abs(hero.z - c.z0) > 0.8 || hero.hp < 100) lost.push(`${at} 下`)
        }
        break
      }
    }
    expect(tried).toBeGreaterThan(8)
    expect(lost).toEqual([])
  })
  it('上に床のない、立て掛けただけの梯子には、登る操作を出さない', () => {
    const g = village(),
      { hero } = g.state
    const bare = g.site.climbs.findIndex((c) => !c.when && !c.layer && !summit(g.space, c)),
      c = g.site.climbs[bare]!
    Object.assign(hero, { layer: 0, x: c.x, y: c.y })
    hero.z = g.space.stand(0, c.x, c.y, c.z0 + 0.4)
    expect(offers(g).some((o) => o.act === 'climb' && o.target === String(bare))).toBe(false)
  })
  it('崩れた壁の外の攻城塔から、城塞の城壁の上へ登れる', () => {
    const g = village(),
      { hero } = g.state
    const i = g.site.climbs.findIndex((c) => Math.hypot(c.x - 1153.45, c.y - 184.6) < 1.5),
      c = g.site.climbs[i]!
    expect(c.z1 - c.z0).toBeGreaterThan(4)
    g.state.foes = []
    for (const s of g.site.seats) g.state.spent[s.id] = 1
    for (let k = 0; k < 8 && !hero.climbing; k++) {
      Object.assign(hero, {
        layer: 0,
        x: c.x + Math.cos((k * Math.PI) / 4) * 0.7,
        y: c.y + Math.sin((k * Math.PI) / 4) * 0.7,
      })
      hero.z = g.space.stand(0, hero.x, hero.y, c.z0 + 0.4)
      if (offers(g).some((o) => o.act === 'climb' && o.target === String(i)))
        use(g, 'climb', String(i), 'up')
    }
    run(g, 420, { my: -1 }, () => !hero.climbing)
    expect(hero.z).toBeGreaterThan(c.z1 - 0.8)
  })
})
