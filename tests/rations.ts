import assert from 'node:assert/strict'
import { crateSlots, validStack } from '../src/game/catalog'
import type { House, Land } from '../src/game/model'
import { stockBlocks } from '../src/world/interiors'
import { worldRoll } from '../src/world/random'
import { furnitureVersion } from '../src/world/version'

// 14。生の魚も一食。粉と穀物、教会の救済品、手荷物や地下の備蓄は別。
const kitchens = new Set([
  '猟師宅',
  '兵舎',
  '門楼',
  '坑夫宅',
  '農家',
  '詰所',
  '粉屋',
  '家屋',
  '店',
  '渡守小屋',
  '漁師宅',
])
const hours = new Map([
  ['bread', 48],
  ['fish', 12],
  ['meat', 168],
  ['apple', 0],
])

export function checkRations(g: Land, seed: number) {
  const storages = new Map<string, Set<string>>()
  const groups = new Map<string, { home: House }[]>()
  const meals = new Map<string, number>()
  const fisher = new Set<string>()
  const dried = new Set<string>()
  for (const home of g.houses) {
    if (!kitchens.has(home.name)) continue
    const key = home.id[0] + home.name
    const group = groups.get(key) ?? []
    group.push({ home })
    groups.set(key, group)
    if (home.name === '漁師宅') fisher.add(home.id)
  }
  for (const b of g.props) {
    if (!b.house || b.floor || (b.kind !== 'crate' && b.kind !== 'shelf')) continue
    assert(b.items.length <= crateSlots, b.id)
    const items = storages.get(b.house) ?? new Set<string>()
    storages.set(b.house, items)
    for (const s of b.items) {
      assert(!items.has(s.item) && validStack(s), s.id)
      items.add(s.item)
      const duration = hours.get(s.item)
      if (duration === undefined) continue
      if (duration)
        assert(
          s.expires?.every((t) => t === 50400 + duration * 3600),
          s.id,
        )
      if (fisher.has(b.house)) {
        assert.equal(b.name, '食器棚')
        assert(s.item === 'fish' || s.item === 'meat')
        if (s.item === 'meat') {
          assert.equal(s.count, 1)
          dried.add(b.house)
        }
      }
      meals.set(b.house, (meals.get(b.house) ?? 0) + s.count)
    }
  }
  for (const group of groups.values())
    for (const block of stockBlocks(group)) {
      const placeId = block[0]!.home.id
      const value = worldRoll(g.layoutSeed ?? seed, {
        version: furnitureVersion,
        regionId: placeId[0]!,
        placeId,
        purpose: 'budget-food',
        index: 0,
      })
      const full = 4 + Math.floor(value * 4)
      const shares = block.reduce((n, { home }) => n + (home.history === 'raid' ? 1 : 2), 0)
      const total = block.reduce((n, { home }) => n + (meals.get(home.id) ?? 0), 0)
      assert.equal(total, Math.ceil((full * shares) / 8), '食数 ' + placeId)
      if (fisher.has(placeId))
        assert(block.filter(({ home }) => dried.has(home.id)).length <= (total >= 3 ? 1 : 0))
    }
}
