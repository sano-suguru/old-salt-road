import { expect, it } from 'vitest'
import { walk } from '../src/sim/folk.ts'
import { folkIds } from '../src/sim/state.ts'
import { run, village } from './sim-arena.ts'

// 住民が、昼と夜の持ち場をすべて歩いて回れるかを確かめる。見張り塔は梯子で登るので、夜番の試験で確かめる。
it('住民は、戸を開け、階段を使って、自分の持ち場をすべて回る', { timeout: 300_000 }, () => {
  const g = village(),
    { hero, folk } = g.state
  for (const s of g.site.seats) g.state.spent[s.id] = 1
  for (const id of folkIds) folk[id].alive = false
  g.state.foes = []
  const lost: string[] = []
  let tried = 0
  for (const id of folkIds) {
    const own = g.site.posts.filter(
      (p) => p.use === 'place' && p.data?.['who'] === id && !p.data['watch'],
    )
    for (const from of own)
      for (const to of own) {
        const far = Math.hypot(from.x - to.x, from.y - to.y)
        // 遠い持ち場へは、主人公が見ていない間に移る。
        if (from === to || from.data?.['in'] !== to.data?.['in'] || from.layer !== to.layer)
          continue
        if (far > 40) continue
        tried++
        const f = folk[id]
        Object.assign(f, { layer: from.layer, x: from.x, y: from.y, z: from.z, plan: 0 })
        delete f.path
        delete f.goal
        const there = () => Math.hypot(f.x - to.x, f.y - to.y) < 0.45 && Math.abs(f.z - to.z) < 1
        run(
          g,
          1500,
          () => {
            g.state.time = 36
            Object.assign(hero, g.site.at(from.x + 24, from.y + 14), { layer: 0, hp: 100 })
            walk(g, f, to, 1.25)
            return {}
          },
          there,
        )
        if (!there()) lost.push(`${id} ${from.id} → ${to.id}`)
      }
  }
  expect(tried).toBeGreaterThan(40)
  expect(lost).toEqual([])
})
