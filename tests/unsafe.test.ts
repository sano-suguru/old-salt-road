import { expect, it } from 'vitest'
import { denied, keyOf, Order } from '../src/app/order.ts'
import { barred, offers } from '../src/sim/offers.ts'
import { speakerIds } from '../src/sim/state.ts'
import { hunting, put, village } from './sim-arena.ts'

// 島の全ての場所と全ての話し相手で調べる。
it('追われたせいで使えなくなった行動は、どこでも理由を出す', () => {
  const g = village(),
    h = g.state.hero
  h.right = { id: 'sword', n: 1 }
  const seen = new Set<string>(),
    bad: string[] = []
  const look = (p: { layer: number; x: number; y: number; z: number }, name: string) => {
    Object.assign(h, { layer: p.layer, x: p.x, y: p.y, z: p.z, facing: 0 })
    g.active = []
    g.state.foes = []
    const open = offers(g).filter((o) => !barred(o))
    g.active = [put(g, 'walker', 5, 0, { ...hunting(g), layer: p.layer, z: p.z })]
    const now = offers(g)
    for (const o of open) {
      const same = now.find((v) => keyOf(v) === keyOf(o))
      // 眠れない理由は、寝床の行動として選べるまま出す。
      if (!same || !barred(same)) continue
      seen.add(o.act)
      const shown = denied(now, (id) => g.doorOf.has(id), true)
      if (!shown || new Order().arrange(now, h, true).some((v) => v.act === o.act))
        bad.push(`${name}: ${o.text}`)
    }
  }
  for (const p of g.site.posts) look(p, p.id)
  for (const id of speakerIds) {
    const f = g.state.folk[id]
    if (f.place === 'away') Object.assign(f, { layer: 0, x: h.x, y: h.y, z: h.z, place: 'home' })
    look({ layer: f.layer, x: f.x + 0.8, y: f.y, z: f.z }, id)
  }
  expect(bad).toEqual([])
  expect([...seen].toSorted()).toEqual(['hide', 'record', 'talk'])
})
