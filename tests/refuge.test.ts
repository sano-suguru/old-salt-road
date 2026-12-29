import { describe, expect, it } from 'vitest'
import { doorState, middle, outward } from '../src/sim/doors.ts'
import { offers } from '../src/sim/offers.ts'
import { rate } from '../src/sim/state.ts'
import { heroSubject } from '../src/view/poses.ts'
import { calm, go, put, run, use, village } from './sim-arena.ts'

const home = '向かいの二階家'

const wardrobe = () => {
  const g = village(),
    h = g.state.hero
  calm(g)
  const p = g.site.posts.find(
    (v) => v.name === '衣装棚' && g.site.room({ ...v, z: v.z + 0.3 })?.house.name === home,
  )!
  Object.assign(h, { layer: p.layer, x: p.x, y: p.y, z: p.z })
  return { g, h, p }
}

describe('家に入られた時の逃げ道', () => {
  it('上の階の窓を開ければ、外へ飛び降りて逃げられる', () => {
    const leaps: string[] = []
    const g = village(),
      h = g.state.hero
    calm(g)
    for (const d of g.site.doors) {
      if (d.kind !== 'window' || d.layer || !d.house) continue
      const m = middle(d),
        out = outward(d)
      // 窓の前に家具があれば、脇から手を掛ける。
      const spots = [0.8, -0.8, 1.2, -1.2].flatMap((far) =>
        [0, 0.6, -0.6].map((aside) => ({ far, aside })),
      )
      for (const { far, aside } of spots) {
        const p = {
          layer: 0,
          x: m.x + Math.cos(out) * far - Math.sin(out) * aside,
          y: m.y + Math.sin(out) * far + Math.cos(out) * aside,
          z: 0,
        }
        p.z = g.space.stand(0, p.x, p.y, d.z - 0.4)
        const from = g.site.room({ ...p, z: p.z + 0.3 })
        if (!from || !g.space.free(0, p.x, p.y, p.z, 0.28)) continue
        Object.assign(h, p, { vx: 0, vy: 0, vz: 0, hp: 100, wounds: [], stagger: 0 })
        delete h.act
        doorState(g, d)
        g.state.doors[d.id] = { ...doorState(g, d), open: true }
        const o = offers(g).find((v) => v.target === d.id && v.act === 'jump')
        if (!o) continue
        use(g, 'jump', d.id)
        run(g, 3 * rate)
        const where = `${d.house.name} ${d.x.toFixed(0)},${d.y.toFixed(0)}`
        expect(g.site.room({ ...h, z: h.z + 0.3 }), where).toBeUndefined()
        expect(h.z, where).toBeLessThan(p.z - 1.5)
        expect(h.hp, where).toBeGreaterThan(55)
        // 降りた所で動けなくならない。
        const best = Math.max(
          ...[0, 1, 2, 3].map((k) => {
            Object.assign(h, { stagger: 0 })
            const a = { x: h.x, y: h.y }
            run(g, 20, go((k * Math.PI) / 2))
            return Math.hypot(h.x - a.x, h.y - a.y)
          }),
        )
        expect(best, where).toBeGreaterThan(0.6)
        leaps.push(d.house.name)
        break
      }
    }
    expect(leaps.filter((n) => n === home).length).toBeGreaterThan(1)
    expect(leaps.length).toBeGreaterThan(25)
  }, 120_000)

  it('近くに敵がいる時は、隠れる事を先に選べ、隠れると姿が消え、出る事だけを選べる', () => {
    const { g, h, p } = wardrobe()
    put(g, 'walker', 0, 0, { x: h.x + 1.5, y: h.y + 3, z: 11, mind: 'idle', form: { fixed: 1 } })
    expect(offers(g).find((o) => !o.why)).toMatchObject({ act: 'hide', target: p.id })
    use(g, 'hide', p.id)
    run(g, 20)
    expect(h.hidden).toBe(p.id)
    expect(heroSubject(g, { ...h, aloft: 0 }, 0, 0).fade).toBe(0)
    expect(offers(g).map((o) => o.act)).toEqual(['emerge'])
    use(g, 'emerge', p.id)
    run(g, 20)
    expect(h.hidden).toBeUndefined()
  })
})
