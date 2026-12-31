import { expect, it } from 'vitest'
import { Order } from '../src/app/order.ts'
import { barred, offers } from '../src/sim/offers.ts'
import { put, village } from './sim-arena.ts'

// 島の全ての場所で、足元に遺体があっても、できない行動や遺体の始末が先頭へ来ないことを確かめる。
it('遺体が足元にあっても、使えない行動は先頭に来ず、進める行動は先頭に残る', () => {
  const g = village(),
    h = g.state.hero
  for (const flag of ['heartOpen', 'been/heart']) g.set(flag)
  h.right = { id: 'sword', n: 1 }
  let n = 0,
    main = 0,
    deeds = 0
  const bad: string[] = []
  for (const p of g.site.posts) {
    g.active = []
    g.state.foes = []
    Object.assign(h, { layer: p.layer, x: p.x, y: p.y, z: p.z, facing: 0 })
    const arranged = () => new Order().arrange(offers(g), h),
      [plain] = arranged()
    if (!plain) continue
    const f = put(g, 'walker', 0.3, 0, { dead: 1, layer: p.layer, z: p.z, who: 'knight' })
    g.active = [f]
    const list = arranged(),
      [now] = list
    if (!now || !list.some((o) => o.target === f.id)) continue
    n++
    const kept = now.act === plain.act && now.target === plain.target,
      vital = !!plain.main && !plain.why,
      deed = plain.act === 'deed' && !plain.why
    if (vital) main++
    if (deed) deeds++
    if (
      ((vital || deed) && !kept) ||
      ['sinew', 'nail', 'burnBody'].includes(now.act) ||
      (barred(now) && list.some((o) => !barred(o)))
    )
      bad.push(`${p.id}: ${plain.text} → ${now.text}`)
  }
  expect(n).toBeGreaterThan(200)
  expect(main).toBeGreaterThan(2)
  expect(deeds).toBeGreaterThan(5)
  expect(bad).toEqual([])
}, 120000)
