import { generatorVersion } from '../src/world/version'
import { stack } from '../src/game/catalog'
import { valley518 } from './valleyFixture'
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
      g.generatorVersion = generatorVersion + 1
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
test('既に見た塔や橋の記録は旧版で省略でき、文字列以外は取り込まない', () => {
  const g = savedVillage()
  const discoveries = ['D-bridge', 'B-tower']
  expect(parse(JSON.stringify({ ...g, discoveries })).discoveries).toEqual(discoveries)
  expect(() => parse(JSON.stringify({ ...g, discoveries: [{}] }))).toThrow('記録')
})
test('欠損した版番号は将来の版と区別する', () => {
  expect(() => parse('{}')).toThrow('版番号')
  expect(() => parse('{"schemaVersion":2}')).toThrow('新しい版')
})
test('範囲外の保存枠はストレージを開く前に拒否する', async () => {
  await expect(save(4, savedVillage())).rejects.toThrow('保存枠')
})

test('石橋村で生成した地図を世界ごと取り込む', () => {
  const g = { ...savedVillage(), ...valley518(), generatorVersion }
  const source = JSON.stringify(g)
  expect(JSON.stringify(parse(source)) === source).toBe(true)
})

test('生成版1の確定地図と死亡・収納の記録を再抽選しない', () => {
  const g = savedVillage()
  g.props[0]!.x = 500.375
  g.player.items.push(g.props[0]!.items.pop()!)
  expect(parse(JSON.stringify(g))).toEqual(g)
})

test('施錠した戸は鍵を持ち出しても復元でき、同じIDの別の品では代用できない', () => {
  const g = savedVillage()
  g.generatorVersion = 2
  const shelf = g.props[0]!
  g.props.push({
    ...shelf,
    id: 'store',
    name: '予備庫',
    kind: 'door',
    keyId: 'store-key',
    items: [],
  })
  const key = stack('store-key', 'key')
  shelf.items.push(key)
  expect(parse(JSON.stringify(g))).toEqual(g)
  g.player.items.push(shelf.items.pop()!)
  expect(parse(JSON.stringify(g))).toEqual(g)
  key.item = 'apple'
  expect(() => parse(JSON.stringify(g))).toThrow('施錠')
})

test('6時間までの休息を1 tick単位で再開でき、端数と上限超過は読み込まない', () => {
  const g = savedVillage()
  for (const remaining of [0, 1, 26999, 27000]) {
    g.player.rest = remaining
    expect(parse(JSON.stringify(g)).player.rest).toBe(remaining)
  }
  for (const remaining of [-1, 0.5, 27001]) {
    g.player.rest = remaining
    expect(() => parse(JSON.stringify(g))).toThrow('体調')
  }
})

test('移動や作業を妨げる残り時間に負数や端数を取り込まない', () => {
  for (const key of ['snare', 'stun', 'hit', 'windup', 'cooldown'] as const) {
    const g = savedVillage()
    g.player[key] = 1
    expect(parse(JSON.stringify(g)).player[key]).toBe(1)
    for (const invalid of [-1, 0.5]) {
      g.player[key] = invalid
      expect(() => parse(JSON.stringify(g)), key).toThrow()
    }
  }
})

test('木箱は12枠まで読み込み、死亡袋に木箱の上限を課さない', () => {
  const g = savedVillage()
  const box = g.props[0]!
  box.kind = 'crate'
  box.items = Array.from({ length: 12 }, (_, i) => stack('tool-' + i, 'mallet'))
  expect(parse(JSON.stringify(g)).props[0]!.items).toHaveLength(12)
  box.items.push(stack('extra', 'mallet'))
  expect(() => parse(JSON.stringify(g))).toThrow('木箱')
  box.kind = 'bag'
  box.name = '死亡袋'
  expect(parse(JSON.stringify(g)).props[0]!.items).toHaveLength(13)
})

test('店舗の用途がない旧版はそのまま読み、酒場の用途は店だけに認める', () => {
  const g = savedVillage()
  const store = { ...g.spawn, name: '店', id: 'E-h30', w: 8, h: 7 }
  g.houses.push(store)
  g.generatorVersion = 20
  expect(parse(JSON.stringify(g)).houses).toEqual([store])
  g.generatorVersion = generatorVersion
  Object.assign(store, { tavern: true })
  expect(parse(JSON.stringify(g)).houses).toEqual([store])
  store.name = '倉庫'
  expect(() => parse(JSON.stringify(g))).toThrow('建物')
})

test('21B・23　別階でも捜索・凝視・食事が終わるよう残りtickの負数と端数を拒む', () => {
  for (const [name, key] of [
    ['歩く死者', 'search'],
    ['バジリスク', 'stare'],
    ['トロール', 'feast'],
  ] as const) {
    const g = savedVillage()
    g.player.floor = -1
    const a = g.actors[0]!
    a.name = name
    a.hp = 60
    for (const n of [0, 1, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
      if (key === 'search') a.search = n
      else a.combat = { [key]: n }
      const read = () => parse(JSON.stringify(g))
      if (n === 0 || n === 1) expect(read().actors[0]).toEqual(a)
      else expect(read, key).toThrow(key === 'search' ? '生物' : '戦闘記録')
    }
  }
})
