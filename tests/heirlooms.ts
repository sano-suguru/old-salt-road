import { expect } from 'vitest'
import { pos, type Game } from '../src/game/model'
import { respawn, step, type Controls } from '../src/game/simulation'

// 10日目以降は収納と荷車を使わずに採集とクラフトで補給する。
// 死亡したNPCのアイテムは48時間後に同じ位置の「古い包み」に移動する。生存中はNPCのIDで照合する。
// 保存の重複ID検査に加え、別IDで同じ品を棚や地面へ複製した場合も検出する。
export function stored(g: Game) {
  const stock: string[] = []
  for (const b of g.props) {
    if (b.name === '死亡袋') continue
    for (const s of b.items) stock.push(JSON.stringify([b.name === '古い包み' ? pos(b) : b.id, s]))
  }
  for (const a of g.actors)
    for (const s of a.items) stock.push(JSON.stringify([a.hp ? a.id : pos(a), s]))
  for (const shot of g.shots) if (shot.cargo) stock.push(JSON.stringify(['飛翔中', shot.cargo]))
  return stock.toSorted()
}

export function deathBag(g: Game) {
  const found = g.props.filter((p) => p.name === '死亡袋')
  expect(found).toHaveLength(1)
  const bag = found[0]!
  expect(bag.kind).toBe('bag')
  expect(bag.hp).toBeGreaterThan(0)
  expect(bag.items.some((s) => s.item === 'sword')).toBe(true)
  return bag
}

export function restart(g: Game, idle: Controls) {
  // 致死の出血の直前に、装備も含めて期限の配列まで複製する。
  const at = pos(g.player)
  const items = structuredClone(g.player.items)
  for (const s of items) {
    delete s.slot
    if (s.litUntil) s.litUntil = 0
  }
  expect(g.props.some((p) => p.name === '死亡袋')).toBe(false)
  Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  step(g, idle)
  expect(g.player.hp).toBe(0)
  expect(g.player.items).toEqual([])
  const bag = deathBag(g)
  expect(pos(bag)).toStrictEqual(at)
  expect(bag.items).toStrictEqual(items)
  const dropped = structuredClone(bag)
  respawn(g, '工兵')
  expect(g.player.job).toBe('工兵')
  expect(g.player.items.map((s) => [s.item, s.count, s.slot])).toEqual([
    ['rough', 1, 'body'],
    ['bag', 1, 'bag'],
  ])
  const held = [...g.player.items, ...bag.items]
  expect(new Set(held.map((s) => s.id)).size).toBe(held.length)
  expect(deathBag(g)).toStrictEqual(dropped)
  return dropped
}
