import assert from 'node:assert/strict'
import { crateSlots, validStack } from '../src/game/catalog'
import type { Land } from '../src/game/model'

// 14・24B。通路と奥の予備の二か所を合わせて保証品を数える。
export function checkCaches(g: Land) {
  const crates = g.props.filter((p) => p.floor === -1 && p.kind === 'crate')
  for (const [area, deep, main] of [
    ['A', '炭箱', 'wood'],
    ['B', '看守の長持', 'bolt'],
    ['C', '鉱石箱', 'iron'],
    ['E', '荷樽', 'grain'],
    ['F', '船具箱', 'rope'],
  ] as const) {
    const cache = crates.find((p) => p.id.startsWith(area + '-cellar-') && p.name === '木箱')!
    const store = crates.find((p) => p.name === deep)!
    for (const b of [cache, store]) {
      assert(b.items.length <= crateSlots && b.items.every(validStack), b.id)
      assert.equal(new Set(b.items.map((s) => s.item)).size, b.items.length, '同じ箱に重複 ' + b.id)
    }
    assert.equal(store.items[0]!.item, main, '奥の仕事の品 ' + area)
    const back = area === 'A' ? 'rope' : area === 'B' || area === 'E' ? 'mallet' : undefined
    for (const [slot, item] of ['clean', 'mallet', 'rope'].entries()) {
      const b = back === item ? store : cache
      const s = b.items.find((q) => q.item === item)
      assert.equal(s?.count, 1, '地下の保証品 ' + area + ' ' + item)
      if (b === cache) assert.equal(s?.id, cache.id + '-i' + slot)
    }
    const inStore = (item: string) => store.items.some((s) => s.item === item)
    const supplies = {
      A: ['torch', 1],
      B: inStore('cloth') ? ['iron', 2] : ['cloth', 2],
      C: inStore('nail') ? ['torch', 1] : ['nail', 2],
      E: ['nail', 4],
      F: ['grain', 1],
    }
    const spare = cache.items.find((s) => s.id.endsWith('-work'))!
    assert.deepEqual([spare.item, spare.count], supplies[area], '仕事の備蓄 ' + area)
    assert(!inStore(spare.item), '奥の品と重複 ' + area)
    assert.equal(cache.items.length, back ? 3 : 4)
  }
}
