import { expect, test } from 'vitest'
import { actions, harvestHint } from '../src/game/life'
import { start } from '../src/game/simulation'
import { at } from '../src/world/terrain'
import { subjects } from '../src/ui/interact'
import { valley518 } from './valleyFixture'

test('09A　収穫時刻を作中の日付と分で示す。日をまたいで一覧を押しても二重に採らない', () => {
  const g = start(valley518(), 518, '従士')
  const tree = g.props.find((p) => p.id === 'D-town-9')!
  Object.assign(g.player, at(tree.x + 1.1, tree.y))
  g.time = 86400 - 30
  expect(harvestHint(g, tree)).toBeUndefined()
  actions(g, tree)[0]!.start()
  const note = actions(g, tree)[0]!
  expect(note.name).toBe('リンゴの木　次は2日目　23:59ごろ')
  g.time += 61
  note.start()
  expect(g.notice).toBe(note.name)
  g.time = tree.ready! - 0.01
  expect(harvestHint(g, tree)).toBe(note.name)
  g.time = tree.ready!
  expect(harvestHint(g, tree)).toBeUndefined()
  note.start()
  expect(g.notice).toContain('もう一度調べよう')
  expect(g.player.items.find((s) => s.item === 'apple')?.count).toBe(1)
  expect(actions(g, tree)[0]!.name).toBe('リンゴを採る')
})

test('06　同名の石だけに画面基準の向きを付け、回しても対象の順番は変えない', () => {
  const g = start(valley518(), 518, '従士')
  const stone = g.props.find((p) => p.kind === 'rock')!
  const well = g.props.find((p) => p.name === '湧水')!
  const place = (x: number, y: number) => ({ ...stone, x: g.player.x + x, y: g.player.y + y })
  const list = [well, place(1, 0), place(0, -1), place(0, 0)]
  expect(subjects(g, list.slice(0, 2), 30)).toEqual(['湧水', '石'])
  expect(subjects(g, list, 30)).toEqual(['湧水', '石　右', '石　右奥', '石　足元'])
  expect(subjects(g, list, 120)).toEqual(['湧水', '石　左手前', '石　右', '石　足元'])
  expect(subjects(g, list, 210)).toEqual(['湧水', '石　左', '石　左手前', '石　足元'])
  expect(subjects(g, list, 300)).toEqual(['湧水', '石　右奥', '石　左', '石　足元'])
})
