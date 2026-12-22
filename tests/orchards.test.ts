import { checkRampart } from '../src/world/rampart'
import { expect, test } from 'vitest'
import { orchard, checkGatheringSites } from '../src/world/orchards'
import { checkInlets } from '../src/world/inlets'
import { centre } from '../src/world/terrain'
import { relocate } from '../src/world/space'
import { valley518 } from './valleyFixture'
import { checkOrchards } from './gather'

test('03・12　六つの違う水場と果樹。木と剪定枝の抽選は互いの順序によらない', () => {
  const fruit = new Set<string>()
  const springs = new Set<string>()
  for (const area of 'ABCDEF') {
    const first = orchard(area, 518),
      next = orchard(area, 518)
    const trees = Array.from({ length: 8 }, (_, i) => first.spot('fruit', i))
    for (let i = 7; i >= 0; i--) {
      next.spot('branch', 7 - i)
      expect(next.spot('fruit', i)).toEqual(trees[i])
      expect(next.spot('rock', i)).toEqual(first.spot('rock', i))
    }
    expect(next.spot('branch', 5)).not.toEqual(orchard(area, 519).spot('branch', 5))
    fruit.add(JSON.stringify(trees.map(([x, y]) => [Math.round(x), Math.round(y)])))
    springs.add(first.spring.join(','))
    // 旧版では全てが街路の中央、交点から南34m。
    expect(Math.abs(first.spring[1] - 34)).toBeGreaterThan(1.5)
  }
  expect(fruit.size).toBe(6)
  expect(springs.size).toBe(6)
})
test('09A・16　交点から井戸・湧水と資材を回り、枝の重なりは戸でも石でも検出する', () => {
  const g = valley518()
  checkGatheringSites(g)
  checkOrchards(g, 518)
  const branch = g.props.find((b) => b.id === 'A-town-10')!
  const door = g.props.find((b) => b.kind === 'door' && b.id.startsWith('A-') && b.hp && !b.open)!
  relocate(g, branch, door)
  expect(() => checkGatheringSites(g)).toThrow(/採集場所/)
  const stone = g.props.find((b) => b.id === 'A-town-5')!
  relocate(g, branch, stone)
  expect(() => checkGatheringSites(g)).toThrow(/重なり/)
})
test('16B　湧水で堤か桟橋から舟小屋までの道が塞がる案を拒否する', () => {
  const g = valley518()
  const spring = g.props.find((b) => b.id === 'F-town-1')!
  const home = centre('F')
  checkInlets(g)
  for (const [y, reason] of [
    [37.3, /堤/],
    [30.9, /舟小屋/],
  ] as const) {
    relocate(g, spring, { ...home, x: home.x + 5.4, y: home.y + y })
    expect(() => checkInlets(g)).toThrow(reason)
  }
})

test('01C　門の正面を空けても荷車を切り返せない門前の水場を拒否する', () => {
  const g = valley518()
  const spring = g.props.find((b) => b.id === 'B-town-1')!
  const home = centre('B')
  checkRampart(g)
  relocate(g, spring, { ...home, x: home.x - 4.4, y: home.y + 30.2 })
  expect(() => checkRampart(g)).toThrow('切り返し')
})
