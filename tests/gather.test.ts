import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { start } from '../src/game/simulation'
import { actions } from '../src/game/life'
import { survey } from '../src/world/survey'
import { addProp, blocked, gap } from '../src/world/space'
import { at } from '../src/world/terrain'

test('16　枝・石・果樹のいずれかを取り除いた世界を拒否する', () => {
  for (const kind of ['branch', 'rock', 'apple']) {
    const g = valley518()
    g.props = g.props.filter((b) => b.kind !== kind)
    expect(() => survey(g)).toThrow('採集できない ' + kind)
  }
})

test('16　歩いて近づけても壁越しには拾えない。別の落ち枝を選び、成長待ちだけでは合格させない', () => {
  const g = valley518()
  const first = survey(g).harvest.branch
  const { x, y } = first.prop
  // 半径0.75 mの囲いの中には立てるが、入口がない。
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ] as const) {
    addProp(g, {
      ...at(x + dx * 0.75, y + dy * 0.75),
      kind: 'wall',
      name: '石壁',
      id: 'test' + dx + ',' + dy,
      w: dx ? 0.25 : 1.75,
      h: dy ? 0.25 : 1.75,
      hp: 40,
      items: [],
    })
  }
  expect(blocked(g, first.prop)).toBe(false)
  expect(blocked(g, first.stand)).toBe(false)
  expect(gap(first.stand, first.prop)).toBeLessThanOrEqual(1.5)
  const other = survey(g).harvest.branch
  expect(other.prop).not.toBe(first.prop)
  expect(other.metres).toBeGreaterThan(first.metres)
  for (const b of g.props) if (b.kind === 'branch' && b !== first.prop) b.ready = 999999
  expect(() => survey(g)).toThrow('採集できない branch')
  expect(g.props.find((p) => p.house === 'D-h0' && p.kind === 'door')?.open).toBe(false)
})

test('09A・21・24補　枝と石は12時間、リンゴは24時間で一つだけ戻り、長い留守でも蓄積しない', () => {
  const land = valley518()
  const { harvest } = survey(land)
  for (const [kind, item, hours] of [
    ['branch', 'branch', 12],
    ['rock', 'stone', 12],
    ['apple', 'apple', 24],
  ] as const) {
    const g = start(land, 518, '弓兵')
    const { stand, prop } = harvest[kind]
    const p = g.player
    Object.assign(p, stand)
    p.items = p.items.filter((s) => s.slot === 'bag')
    const gather = () => actions(g, prop).find((o) => o.name.endsWith('を採る'))
    const count = () => p.items.find((s) => s.item === item)?.count
    const first = gather()!
    first.start()
    first.start()
    expect(count()).toBe(1)
    g.time += hours * 3600 - 1
    expect(gather()).toBeUndefined()
    g.time++
    gather()!.start()
    expect(count()).toBe(2)
    g.time += 72 * 3600
    gather()!.start()
    expect(count()).toBe(3)
    expect(gather()).toBeUndefined()
  }
})
