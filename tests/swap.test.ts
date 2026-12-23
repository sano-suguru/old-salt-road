import { expect, test } from 'vitest'
import {
  advanceItems,
  capacity,
  equip,
  use,
  mass,
  recipes,
  slots,
  stack,
  swap,
  transfer,
  validLoadout,
  work,
} from '../src/game/items'
import { kit } from './journey'
import { outfit } from '../src/game/inventory'
import { supplyNote } from '../src/ui/supplies'
import { savedVillage } from './saveFixture'

function archer(shield = 'shield') {
  const g = savedVillage()
  g.player.job = '弓兵'
  g.player.items = kit('弓兵')
  swap(g)
  const shelf = g.props[0]!
  shelf.items = [stack('guard', shield)]
  transfer(g, 'guard', shelf)
  expect(g.player.items.find((s) => s.slot === 'off')?.id).toBe('guard')
  return g
}

test('弓を背から抜くとき小刀を袋にしまい、空いた背に木盾を移す', () => {
  const g = archer()
  const before = structuredClone(g.player.items)
  const preview = outfit(g, 'start-bow')
  expect(g.player.items).toEqual(before)
  expect(preview.error).toBe('')
  swap(g)
  expect(g.player.items).toEqual(preview.items)
  expect(g.player.items.find((s) => s.slot === 'back')?.id).toBe('guard')
  expect(g.player.items.find((s) => s.slot === 'hand')?.id).toBe('start-bow')
  expect(g.player.items.find((s) => s.item === 'knife')?.slot).toBeUndefined()
  expect(mass(g.player.items)).toBe(mass(before))
  expect(slots(g.player.items)).toBe(6)
  expect(validLoadout(g.player.items)).toBe(true)
  swap(g)
  expect(g.player.items.find((s) => s.slot === 'back')?.id).toBe('start-bow')
  expect(g.player.items.find((s) => s.slot === 'off')?.id).toBe('guard')
  expect(g.player.items.find((s) => s.slot === 'hand')).toBeUndefined()
  equip(g, 'start-knife')
  expect(g.player.items).toEqual(before)
})

test('小盾が破損していても袋の最終枠は使える。空きなしなら構えも装備も変えない', () => {
  const g = archer('buckler')
  const items = g.player.items
  const guard = items.find((s) => s.id === 'guard')!
  expect(supplyNote(g, guard)).toBe('')
  guard.wear = 4
  expect(supplyNote(g, guard)).toBe('割れかけ')
  guard.wear = 0
  expect(supplyNote(g, guard)).toBe('壊れている')
  items.push(stack('tool', 'mallet'), stack('chip', 'whetstone'), stack('tinder', 'flint'))
  expect(slots(items)).toBe(capacity(items))
  const before = structuredClone(items)
  const swing = { id: 'start-knife', elapsed: 1, duration: 10, hits: [] }
  g.player.combat = { swing }
  g.player.windup = 2
  for (const command of [() => swap(g), () => equip(g, 'start-bow')]) {
    command()
    expect(g.notice).toBe('袋に空きがない')
    expect(g.player.items).toEqual(before)
    expect(g.player.combat.swing).toBe(swing)
    expect(g.player.windup).toBe(2)
  }
  transfer(g, 'tool', g.props[0]!)
  equip(g, 'start-bow')
  expect(g.player.combat.swing).toBeUndefined()
  expect(g.player.windup).toBe(0)
  expect(g.player.items.find((s) => s.id === 'guard')).toMatchObject({ slot: 'back', wear: 0 })
  expect(slots(g.player.items)).toBe(capacity(g.player.items))
  expect(validLoadout(g.player.items)).toBe(true)
})

test('片手剣と木盾はどちらも袋に入らない。盾なしの交換では元の主手が背に戻る', () => {
  const g = archer()
  const p = g.player
  p.items = p.items.map((s) =>
    s.slot === 'hand' ? { ...stack('blade', 'sword'), slot: 'hand' } : s,
  )
  const before = structuredClone(p.items)
  swap(g)
  expect(p.items).toEqual(before)
  transfer(g, 'guard', g.props[0]!)
  swap(g)
  expect(p.items.find((s) => s.slot === 'back')?.item).toBe('sword')
  expect(validLoadout(p.items)).toBe(true)
  const other = archer()
  transfer(other, 'guard', other.props[0]!)
  swap(other)
  expect(other.player.items.find((s) => s.slot === 'back')?.item).toBe('knife')
})

test('同名の二本目を補修。中断、手放した場合、持ち替えで別の一本に移らない', () => {
  const g = archer()
  const p = g.player
  p.items.find((s) => s.item === 'knife')!.wear = 20
  p.items.push({ ...stack('broken', 'knife'), wear: 0 }, stack('last', 'whetstone'))
  const start = () => {
    const task = recipes(g).find((r) => r.inspect().target?.id === 'broken')!
    expect(task.inspect().target).toMatchObject({ state: '壊れている' })
    task.start()
    expect(work(g)).toBeDefined()
  }
  const finish = () => {
    for (let i = 0; i < 180; i++) advanceItems(g, false)
    expect(work(g)).toBeUndefined()
  }
  const before = structuredClone(p.items)
  start()
  advanceItems(g, true)
  expect(work(g)).toBeUndefined()
  expect(p.items).toEqual(before)
  start()
  transfer(g, 'broken', g.props[0]!)
  finish()
  expect(g.notice).toContain('直す品が見当たらない')
  transfer(g, 'broken', g.props[0]!)
  start()
  equip(g, 'broken')
  finish()
  expect(p.items.find((s) => s.slot === 'hand')).toMatchObject({ id: 'broken', wear: 20 })
  expect(p.items.find((s) => s.id === 'start-knife')?.wear).toBe(20)
  expect(p.items.find((s) => s.item === 'whetstone')).toBeUndefined()
})

test('大物は盾と交換して背負えない。片手剣は盾を抜いても主手に残る', () => {
  const g = archer()
  const p = g.player
  p.items = [
    { ...stack('load', 'log'), slot: 'hand' },
    { ...stack('back', 'buckler'), slot: 'back' },
  ]
  const before = structuredClone(p.items)
  swap(g)
  expect(g.notice).toBe('大物を置く必要がある')
  expect(p.items).toEqual(before)
  p.items[0] = { ...stack('blade', 'sword'), slot: 'hand' }
  swap(g)
  expect(p.items.find((s) => s.slot === 'hand')?.id).toBe('blade')
  expect(p.items.find((s) => s.slot === 'off')?.id).toBe('back')
  expect(validLoadout(p.items)).toBe(true)
})

test('手が塞がる品の名前と、長物を掛けられない背を示す', () => {
  const g = savedVillage()
  const p = g.player
  p.items = [...kit('弓兵'), stack('light', 'torch')]
  const bow = structuredClone(p.items)
  expect(outfit(g, 'light').error).toContain('短弓は両手が必要')
  use(g, 'light')
  expect(g.notice).toContain('短弓は両手が必要')
  expect(p.items).toEqual(bow)
  expect(outfit(g, 'start-bow').error).toBe('背がふさがっている')
  swap(g)
  use(g, 'light')
  expect(p.items.find((s) => s.slot === 'off')).toMatchObject({
    id: 'light',
    litUntil: g.time + 3600,
  })
  const shelf = g.props[0]!
  shelf.items.push(stack('board', 'plank'))
  transfer(g, 'board', shelf)
  expect(g.notice).toBe('右手がふさがっている')
  expect(p.items.find((s) => s.slot === 'hand')?.item).toBe('knife')
})

test('棚に預ける、持ち帰る、足元に置く操作を通知でも区別する', () => {
  const g = savedVillage()
  const shelf = g.props[0]!
  transfer(g, 'start-shield', shelf)
  expect(g.notice).toBe('木盾×1を預けた')
  transfer(g, 'start-shield', shelf)
  expect(g.notice).toBe('木盾×1を取った')
  transfer(g, 'start-shield', null)
  expect(g.notice).toBe('木盾×1を置いた')
})
