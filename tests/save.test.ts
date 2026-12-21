import { generate } from '../src/world/land'
import { test, expect } from 'vitest'
import { savedVillage } from './saveFixture'
import { parse, save } from '../src/save/store'
import type { Game } from '../src/game/model'

test('戦闘中の残り時間と命中済みの相手、棚から移した一つのパンが復元される', () => {
  const g = savedVillage()
  g.player.combat = { swing: { id: 'sword', elapsed: 9, duration: 21, hits: ['dead'] } }
  g.player.items.push(g.props[0]!.items.pop()!)
  expect(parse(JSON.stringify(g))).toEqual(g)
})

const cases: [string, (g: Game) => void][] = [
  [
    '近接武器の飛翔',
    (g) => {
      g.shots.push({ ...g.spawn, item: 'sword', dx: 1, dy: 0, range: 1 })
    },
  ],
  [
    '異常な弾速',
    (g) => {
      g.shots.push({ ...g.spawn, item: 'bow', dx: 2, dy: 0, range: 1 })
    },
  ],
  [
    '投槍の本体がない',
    (g) => {
      g.shots.push({ ...g.spawn, item: 'javelin', dx: 1, dy: 0, range: 1 })
    },
  ],
  [
    '荷車の積み過ぎ',
    (g) => {
      const box = g.props[0]!
      box.kind = 'cart'
      box.items = Array.from({ length: 17 }, (_, n) => ({
        id: 'extra-' + n,
        item: 'apple',
        wear: -1,
        count: 1,
      }))
    },
  ],
  [
    '新しい保存版',
    (g) => {
      g.schemaVersion++
    },
  ],
  [
    '未対応の生成版',
    (g) => {
      g.generatorVersion++
    },
  ],
  [
    '範囲外のシード',
    (g) => {
      g.seed = -1
    },
  ],
  [
    '未定義の階',
    (g) => {
      g.player.floor = 2
    },
  ],
  [
    '地図の外',
    (g) => {
      g.player.x = 3072
    },
  ],
  [
    '荷台が消えた',
    (g) => {
      g.player.ride = 'cart'
    },
  ],
  [
    '所有先の重複',
    (g) => {
      g.player.items.push(g.props[0]!.items[0]!)
    },
  ],
  [
    '不正な装備欄',
    (g) => {
      g.props[0]!.items[0]!.slot = 'hand'
    },
  ],
  [
    '束の上限超え',
    (g) => {
      g.props[0]!.items[0]!.count = 8
    },
  ],
  [
    '期限の欠損',
    (g) => {
      delete g.props[0]!.items[0]!.expires
    },
  ],
  [
    '通番の衝突',
    (g) => {
      g.props[0]!.id = 'new-1'
    },
  ],
  [
    '表示名にタグ',
    (g) => {
      g.props[0]!.name = '<b>'
    },
  ],
  [
    '欠損した記録',
    (g) => {
      g.actors[0]!.angle = NaN
    },
  ],
]
test.each(cases)('%s を取り込まない', (_, mutate) => {
  const g = savedVillage()
  mutate(g)
  expect(() => parse(JSON.stringify(g))).toThrow()
})
test('欠損した版番号は将来の版と区別する', () => {
  expect(() => parse('{}')).toThrow('版番号')
  expect(() => parse('{"schemaVersion":2}')).toThrow('新しい版')
})
test('範囲外の保存枠はストレージを開く前に拒否する', async () => {
  await expect(save(4, savedVillage())).rejects.toThrow('保存枠')
})

test('石橋村で生成した地図を世界ごと取り込む', () => {
  const g = { ...savedVillage(), ...generate(518) }
  const source = JSON.stringify(g)
  expect(JSON.stringify(parse(source)) === source).toBe(true)
})
