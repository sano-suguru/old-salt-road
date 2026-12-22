import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { transfer } from '../src/game/items'
import type { Game, Prop } from '../src/game/model'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { Paint, tone } from '../src/view/paint'
import { prop } from '../src/view/props'
import { valley518 } from './valleyFixture'

const brush = new Paint()
function picture(g: Game, b: Prop, angle = 30, k = 24) {
  brush.start({ x: b.x, y: b.y, angle, k, low: k === 12, alpha: 0 }, 0)
  prop(
    brush,
    g,
    b,
    g.houses.find((h) => h.id === b.house),
    true,
  )
  return brush.data.slice(0, brush.count * 28)
}

// 天板の朱帯、洗った布の緑紐、麻布の折り目を別々に数える。
function marks(data: Float32Array, color: number) {
  const pigment = tone(color, 1.13)
  let count = 0
  for (let i = 0; i < data.length; i += 7) {
    if (data[i + 4] === pigment) count++
  }
  return count
}

test('04・06A 鍵番の革袋を残し鍵を持ち出す。薬棚に包帯一巻を残して再開', () => {
  const g = start(valley518(), 518, '修道騎士')
  const keeper = g.props.find((b) => b.id === 'D-keeper')!
  const shelf = g.props.find((b) => b.name === '薬棚')!
  Object.assign(g.player, { x: 601.24, y: 1502 })
  expect(reach(g)).toContain(keeper)
  const key = 0xf3bb4e
  expect(marks(picture(g, keeper), key)).toBeGreaterThan(0)
  transfer(g, 'D-store-key', keeper)
  const taken = picture(g, keeper)
  expect(marks(taken, key)).toBe(0)
  expect(keeper.items.map((s) => s.id)).toEqual(['D-skin'])
  g.player.y = 1497.5
  expect(reach(g)).toContain(shelf)
  const before = picture(g, shelf)
  transfer(g, 'start-bandage', shelf)
  const both = picture(g, shelf)
  transfer(g, 'start-bandage', shelf, 1)
  const one = picture(g, shelf)
  const red = marks(one, 0xd52c24)
  expect(red).toBeGreaterThan(0)
  expect(marks(both, 0xd52c24)).toBe(2 * red)
  const saved = parse(JSON.stringify(g))
  expect(
    picture(
      saved,
      saved.props.find((b) => b.id === shelf.id)!,
    ),
  ).toEqual(one)
  expect(
    picture(
      saved,
      saved.props.find((b) => b.id === keeper.id)!,
    ),
  ).toEqual(taken)
  expect(saved.player.items.some((s) => s.id === 'D-store-key')).toBe(true)
  transfer(g, 'start-bandage', shelf)
  expect(picture(g, shelf)).toEqual(before)
})

test('24・26B　薬棚の布、清潔な布、包帯を各四点まで。番号布は空になっても残る', () => {
  const g = start(valley518(), 518, '修道騎士')
  const shelf = g.props.find((b) => b.name === '薬棚')!
  const colors = [0xe2be80, 0x268455, 0xd52c24]
  const surface = (count: number, angle: number, k: number) => {
    const items = count
      ? ['cloth', 'clean', 'bandage'].map((id) => stack('test-' + id, id, count))
      : []
    const image = picture(g, { ...shelf, items }, angle, k)
    expect(image.includes(0x74422c)).toBe(true)
    return colors.map((c) => marks(image, c))
  }
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      const single = surface(1, angle, k)
      expect(single.every((n) => n > 0)).toBe(true)
      for (const count of [0, 2, 3, 4]) {
        expect(surface(count, angle, k)).toEqual(single.map((n) => n * count))
      }
    }
})

test('24　棚の末尾に置いても専用の置き場は保つ。食器棚でも鍵や薬の束が空の壺にならない', () => {
  const g = start(valley518(), 518, '修道騎士')
  const shelf = g.props.find((b) => b.name === '薬棚')!
  const filled = Array.from({ length: 11 }, (_, i) => stack('pot-' + i, 'pot'))
  const wrap = stack('test', 'bandage', 2)
  const paint = (items: Prop['items']) => picture(g, { ...shelf, items })
  const end = paint([...filled, wrap])
  expect(marks(end, 0xd52c24)).toBeGreaterThan(0)
  expect(end).toEqual(paint([wrap, ...filled]))
  const cupboard = g.props.find((b) => b.name === '食器棚' && b.house === 'D-h0')!
  const contents = (item: string, count = 1) =>
    picture(g, { ...cupboard, items: [stack('placed', item, count)] })
  expect(marks(contents('key'), 0xf3bb4e)).toBeGreaterThan(0)
  for (const id of ['clean', 'cloth', 'bandage']) {
    expect(contents(id)).not.toEqual(contents(id, 2))
    expect(contents(id)).not.toEqual(contents(id === 'bandage' ? 'clean' : 'bandage'))
  }
})

test('24　鉄槌は武器架の一本目のみ斜め。二本目や末尾の一個を壺にしない', () => {
  const g = start(valley518(), 518, '修道騎士')
  const full = Array.from({ length: 12 }, (_, i) => stack('mace-' + i, 'mace'))
  const shelves = ['D-h3', 'D-h5', 'D-h4', 'D-h0'].map((id) =>
    g.props.find((b) => b.kind === 'shelf' && b.house === id)!,
  )
  // 教会でも武器架以外なら縦に置く。家の名だけでは表示を飛ばさない。
  shelves.push({ ...shelves[0]!, name: '道具棚' })
  for (const shelf of shelves) {
    const render = (items: Prop['items']) => picture(g, { ...shelf, items })
    const filled = Array.from({ length: 11 }, (_, i) => stack('pot-' + i, 'pot'))
    const empty = render([])
    const first = render(full.slice(0, 1))
    const size = first.length - empty.length
    expect(size).toBeGreaterThan(0)
    expect(render([...filled, full[0]!])).toEqual(render([full[0]!, ...filled]))
    expect(render([...filled, full[0]!]).length - render(filled).length).toBe(size)
    for (const n of [1, 2, 12]) {
      const data = render(full.slice(0, n))
      expect(data.length - empty.length).toBe(size * n)
      expect(marks(data, 0x809096)).toBe(4 * n)
      // 長い斜めの柄は X と高さの双方で 1 m 以上離れた頂点を持つ。
      let diagonal = 0
      for (let i = 0; i < data.length; i += 28) {
        if (Math.abs(data[i]! - data[i + 7]!) > 1 && Math.abs(data[i + 2]! - data[i + 9]!) > 1)
          diagonal++
      }
      expect(diagonal).toBe(Number(shelf.name === '武器架'))
    }
  }
})
