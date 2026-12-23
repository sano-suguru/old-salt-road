import { expect, test, vi } from 'vitest'
import { stack } from '../src/game/catalog'
import { transfer } from '../src/game/items'
import type { Game, Prop } from '../src/game/model'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { cloth, key, littleKey, roll, washed } from '../src/view/dressings'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import type { Model } from '../src/view/sections'
import { picture as image } from './parts'
import { valley518 } from './valleyFixture'

const brush = new Paint()
function picture(g: Game, b: Prop) {
  brush.start({ x: b.x, y: b.y, angle: 30, k: 24, low: false, alpha: 0 }, 0)
  const blocks = vi.spyOn(brush, 'box')
  prop(
    brush,
    g,
    b,
    g.houses.find((h) => h.id === b.house),
    true,
  )
  const boxes = blocks.mock.calls.map((c) => c[6])
  blocks.mockRestore()
  return {
    data: image(brush),
    faces: brush.data.slice(0, brush.count * 28),
    models: brush.volumes.models.slice(0, brush.volumes.count),
    boxes,
  }
}
type Picture = ReturnType<typeof picture>
const count = ({ models }: Picture, model: Model) => models.filter((m) => m === model.volume).length

test('鍵番の革袋を残し鍵を持ち出す。薬棚に包帯一巻を残して再開', () => {
  const g = start(valley518(), 518, '修道騎士')
  const keeper = g.props.find((b) => b.id === 'D-keeper')!
  const shelf = g.props.find((b) => b.name === '薬棚')!
  Object.assign(g.player, { x: 601.24, y: 1502 })
  expect(reach(g)).toContain(keeper)
  expect(count(picture(g, keeper), key)).toBe(1)
  transfer(g, 'D-store-key', keeper)
  const taken = picture(g, keeper)
  expect(count(taken, key)).toBe(0)
  expect(keeper.items.map((s) => s.id)).toEqual(['D-skin'])
  g.player.y = 1497.5
  expect(reach(g)).toContain(shelf)
  const before = picture(g, shelf)
  transfer(g, 'start-bandage', shelf)
  expect(count(picture(g, shelf), roll)).toBe(2)
  transfer(g, 'start-bandage', shelf, 1)
  const one = picture(g, shelf)
  expect(count(one, roll)).toBe(1)
  const saved = parse(JSON.stringify(g))
  const again = (id: string) =>
    picture(
      saved,
      saved.props.find((b) => b.id === id)!,
    )
  expect(again(shelf.id).data).toEqual(one.data)
  expect(again(keeper.id).data).toEqual(taken.data)
  expect(saved.player.items.some((s) => s.id === 'D-store-key')).toBe(true)
  transfer(g, 'start-bandage', shelf)
  expect(picture(g, shelf).data).toEqual(before.data)
})

test('薬棚の布、清潔な布、包帯を各四点まで。番号布は空になっても残る', () => {
  const g = start(valley518(), 518, '修道騎士')
  const shelf = g.props.find((b) => b.name === '薬棚')!
  for (const n of [0, 1, 2, 3, 4]) {
    const items = n ? ['cloth', 'clean', 'bandage'].map((id) => stack('test-' + id, id, n)) : []
    const seen = picture(g, { ...shelf, items })
    expect(seen.boxes).toContain(0x74422c)
    expect([cloth, washed, roll].map((m) => count(seen, m))).toEqual([n, n, n])
  }
})

test('棚の末尾に置いても専用の置き場は保つ。食器棚でも鍵や薬の束が空の壺にならない', () => {
  const g = start(valley518(), 518, '修道騎士')
  const shelf = g.props.find((b) => b.name === '薬棚')!
  const filled = Array.from({ length: 11 }, (_, i) => stack('pot-' + i, 'pot'))
  const wrap = stack('test', 'bandage', 2)
  const paint = (items: Prop['items']) => picture(g, { ...shelf, items })
  const end = paint([...filled, wrap])
  expect(count(end, roll)).toBe(2)
  expect(end.data).toEqual(paint([wrap, ...filled]).data)
  const cupboard = g.props.find((b) => b.name === '食器棚' && b.house === 'D-h0')!
  const contents = (item: string, n = 1) =>
    picture(g, { ...cupboard, items: [stack('placed', item, n)] })
  expect(count(contents('key'), littleKey)).toBe(1)
  for (const id of ['clean', 'cloth', 'bandage']) {
    expect(contents(id).data).not.toEqual(contents(id, 2).data)
    expect(contents(id).data).not.toEqual(contents(id === 'bandage' ? 'clean' : 'bandage').data)
  }
})

test('鉄槌は武器架の一本目のみ斜め。二本目や末尾の一個を壺にしない', () => {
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
    const empty = render([]).faces.length
    const size = render(full.slice(0, 1)).faces.length - empty
    expect(size).toBeGreaterThan(0)
    const last = render([...filled, full[0]!])
    expect(last.data).toEqual(render([full[0]!, ...filled]).data)
    expect(last.faces.length - render(filled).faces.length).toBe(size)
    for (const n of [1, 2, 12]) {
      const data = render(full.slice(0, n)).faces
      expect(data.length - empty).toBe(size * n)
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
