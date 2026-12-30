import { expect, it } from 'vitest'
import { villageSite } from './village.ts'

// 地図と「〜から、足音が追ってくる」に、行動の名前をそのまま出さない。
it('動きで呼ぶ通路には、場所としての名前もある', () => {
  const acts = villageSite().passages.filter(
    (p) => /[るすむぐくつう]$/.test(p.name) && !p.name.startsWith('舟で、'),
  )
  expect(acts.length).toBeGreaterThan(0)
  for (const p of acts) expect(p.place, p.name).toMatch(/[^るすむぐくつう]$/)
})

it('島に置いた物の番号は、重ならない', () => {
  const site = villageSite()
  for (const list of [site.seats, site.posts, site.stores, site.passages, site.doors]) {
    const ids = list.map((o) => o.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  }
})
