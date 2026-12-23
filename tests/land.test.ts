import { expect, test } from 'vitest'
import { checkCounts, checkValley } from './valley'
import { fromLot } from '../src/world/frontage'
import { generate } from '../src/world/land'
import { survey } from '../src/world/survey'
import { blocked, inside } from '../src/world/space'
import { valley518 } from './valleyFixture'
import { at, water } from '../src/world/terrain'
import { checkKeys, parish } from './parish'

test('全域の戸口と街道の通行、初動、地域ごとの個体と物資の予算', () => {
  const count = Number(process.env.OSR_SEEDS ?? 1)
  checkValley(count)
}, 600000)

test('開始資材を守る戸を外から開けられず、村に入れない配置を検出する', () => {
  const g = generate(10)
  const front = g.props.find((p) => p.house === 'D-h0' && p.kind === 'door')!
  expect(front.open).toBe(false)
  front.barred = true
  expect(() => survey(g)).toThrow('初動')
  front.barred = false
  g.props.push({ ...front, id: 'fall', kind: 'stone', y: front.y + 1, w: 9 })
  expect(() => survey(g)).toThrow('初動経路')
  expect(front.open).toBe(false)
})

test('三案とも二本の渡河路を保つ', () => {
  for (let t = 0; t < 3; t++) {
    expect(water(561, 1510, t)).toBe('bridge')
    expect(water(561, 1540, t)).toBe('ford')
    expect(water(561, 1525, t)).toBe('river')
  }
})

test.each([
  ['石橋', 560, 1510],
  ['浅瀬', 562, 1540],
] as const)('%sの片岸だけ塞いでも、別の渡河路で回り込んで合格しない', (name, x, y) => {
  const g = valley518()
  g.props.push({
    ...at(x, y),
    id: 'fall',
    kind: 'tree',
    name: '倒木',
    w: 0.5,
    h: 6,
    hp: 1,
    items: [],
  })
  expect(blocked(g, at(561, y))).toBe(false)
  expect(() => parish().collect(g, [], 0, new Set())).toThrow(name)
})

test('完成後に鍵番の棚が使えない、鍵が別の台にある、鍵と錠がともに消えた場合を検出する', () => {
  const g = valley518()
  const part = (id: string) => g.props.find((p) => p.id === 'D-' + id)!
  const shelf = part('keeper'),
    gate = part('store'),
    table = part('table')
  // 鍵と錠の組が正しくても、地上から手が届かなければ使えない。
  g.props.push({ ...shelf, id: 'rock', kind: 'stone', name: '岩', w: 5, h: 4, items: [] })
  expect(() => checkKeys(g)).toThrow('施療室')
  g.props.pop()
  expect(() => checkKeys(g)).not.toThrow()
  expect(gate.open).toBeUndefined()
  const index = shelf.items.findIndex((s) => s.id === gate.keyId)
  table.items.push(...shelf.items.splice(index, 1))
  expect(() => checkKeys(g)).toThrow('鍵番の棚')
  table.items.pop()
  delete gate.keyId
  delete gate.barred
  expect(() => checkKeys(g)).toThrow('予備庫の錠')
})

test('無傷の塔には奥の元衛兵だけを残し、二体を同じ砦の空室に振り分ける', () => {
  const g = valley518()
  const rooms = new Set<string>()
  for (const [id, name] of [
    ['B-dead34', '元衛兵'],
    ['B-dead37', '這う死者'],
    ['B-dead41', '走る死者'],
  ]) {
    const a = g.actors.find((b) => b.id === id)!
    expect(a.name).toBe(name)
    const h = inside(g, a)!
    expect(h.id.startsWith('B-h')).toBe(true)
    expect(h.history).toBe('intact')
    expect(inside(g, a.home)).toBe(h)
    if (id === 'B-dead34') {
      expect(h.id).toBe('B-h12')
      expect(fromLot(h, a).depth).toBeLessThan(0)
      expect(a.items[0]).toMatchObject({ item: 'bolt', count: 2 })
    }
    rooms.add(h.id)
  }
  expect(rooms.size).toBe(3)
})

test('荷物のID重複、井戸とリンゴの地域ごとの不足を検出する', () => {
  const g = valley518()
  const owner = g.actors.find((a) => a.items.length)!
  const shelf = g.props.find((p) => p.items.length)!
  owner.items.push(shelf.items[0]!)
  expect(() => checkCounts(g)).toThrow()
  owner.items.pop()
  for (const kind of ['well', 'apple']) {
    const p = g.props.find((b) => b.kind === kind && !b.house)!
    const x = p.x
    // 谷全体の数は変えず、別の地域に偏らせる。
    p.x = (x + 1024) % 3072
    expect(() => checkCounts(g)).toThrow()
    p.x = x
  }
  expect(() => checkCounts(g)).not.toThrow()
})
