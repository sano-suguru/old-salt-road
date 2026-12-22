import { test, expect } from 'vitest'
import { construct, maintenance } from '../src/game/build'
import { stack, crateSlots } from '../src/game/catalog'
import { transfer, transferPlan } from '../src/game/inventory'
import { advanceItems, work } from '../src/game/items'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { woodpile } from '../src/view/woodpile'
import { Paint } from '../src/view/paint'
import { addProp, blocked, inside, nearby } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'
import { carryFuel } from './woodpile'

test('03・11B　裏木戸脇で薪を取り、一本を預け直して再開、炉にくべる', () => {
  const stocks: [string, number, number][] = []
  const result = carryFuel(start(valley518(), 518, '工兵'), (label, g) => {
    const box = g.props.find((b) => b.id === 'D-h20-fuel')!
    const wood = box.items[0]?.count ?? 0
    stocks.push([label, wood, g.player.items.find((s) => s.item === 'wood')?.count ?? 0])
    if (label === 'fire') return
    expect(reach(g)[0]).toBe(box)
    expect(maintenance(g, box).some((o) => o.move === 'crate')).toBe(!wood)
  })
  expect(stocks).toEqual([
    ['yard', 2, 0],
    ['half', 1, 1],
    ['empty', 0, 2],
    ['return', 1, 1],
    ['fire', 1, 0],
  ])
  expect(result.player.hp).toBe(100)
  expect(result.props.find((b) => b.id === 'D-h20-31')?.fuel).toBe(result.time + 7200)
})

test('03・16　どちら向きの農家でも裏木戸を塞がず、屋外から短押しで手が届く', () => {
  const g = start(valley518(), 518, '工兵')
  const homes = g.houses.filter((h) => h.name === '農家')
  expect(homes).toHaveLength(16)
  for (const h of homes) {
    const rear = g.props.find((b) => b.house === h.id && b.name === '裏木戸')!
    const pile = g.props.find((b) => b.id === h.id + '-fuel')!
    expect(inside(g, pile)).toBeUndefined()
    expect(pile.house).toBeUndefined()
    expect(
      nearby(g, pile, 0.76).filter(
        (b) =>
          Math.abs(b.x - pile.x) < (b.w + pile.w) / 2 &&
          Math.abs(b.y - pile.y) < (b.h + pile.h) / 2,
      ),
    ).toEqual([pile])
    const sign = Math.sign(rear.y - h.y)
    for (let n = 0; n <= 4; n++) {
      const spot = at(rear.x - n / 2, rear.y + sign * 1.5)
      expect(blocked(g, spot), h.id).toBe(false)
      Object.assign(g.player, spot)
    }
    expect(reach(g)[0], h.id).toBe(pile)
  }
  const startBox = g.props.find((b) => b.id === 'D-h0-36')!
  expect(startBox.items.find((s) => s.item === 'wood')?.count).toBe(2)
})

test('11B・23・24　屋外の薪置きも12枠。空にして回転・移設、火打ち道具を預けた後もIDと向きを保つ', () => {
  const g = start(valley518(), 518, '工兵')
  const pile = g.props.find((b) => b.id === 'D-h0-fuel')!
  Object.assign(g.player, at(509.5, 1497))
  addProp(g, {
    ...at(508.5, 1496.5),
    kind: 'floor',
    id: 'platform',
    name: '床',
    w: 1,
    h: 1,
    hp: 60,
    items: [],
  })
  expect(pile.items).toEqual([])
  expect(crateSlots).toBe(12)
  for (let i = 0; i < crateSlots; i++) pile.items.push(stack('hatchet' + i, 'axe'))
  expect(transferPlan(g, 'start-flint', pile).error).toBe('木箱に空きがない')
  pile.items = []
  construct(g, 'crate', at(508.5, 1496.5), 1, pile)
  expect(work(g)?.name, g.notice).toBe('薪置きを移す')
  for (let i = 0; i < 180; i++) advanceItems(g, false)
  expect(pile.h).toBeGreaterThan(pile.w)
  expect(blocked(g, at(509, 1498))).toBe(false)
  transfer(g, 'start-flint', pile)
  const saved = parse(JSON.stringify(g))
  const moved = saved.props.find((b) => b.id === pile.id)!
  expect(moved).toEqual(pile)
  expect(moved.items[0]?.item).toBe('flint')
})

test('23　生成版25に後から薪と当たり判定を足さない', () => {
  const g = start(valley518(), 518, '工兵')
  g.generatorVersion = 25
  g.props = g.props.filter((b) => !b.id.endsWith('-fuel'))
  const saved = parse(JSON.stringify(g))
  expect(saved.generatorVersion).toBe(25)
  expect(saved.props).toEqual(g.props)
  expect(blocked(saved, at(509, 1498))).toBe(false)
})

test('03　空の桟と薪一〜四本を描き分け、移設で回した後も同じ本数を同じ幅の中に積む', () => {
  const b = valley518().props.find((p) => p.id === 'D-h0-fuel')!
  for (const turn of [false, true]) {
    if (turn) [b.w, b.h] = [b.h, b.w]
    const heights = new Set<number>()
    for (let n = 0; n <= 4; n++) {
      b.items = n ? [stack('wood', 'wood', n)] : []
      const p = new Paint()
      woodpile(p, b)
      let z = 0
      for (let i = 0; i < p.count * 28; i += 7) {
        const x = Math.abs(p.data[i]! - b.x)
        const y = Math.abs(p.data[i + 1]! - b.y)
        if (x > b.w / 2 + 0.001 || y > b.h / 2 + 0.001)
          throw Error('積み場からはみ出した ' + [x, y])
        if ((turn ? y : x) < 0.58) z = Math.max(z, p.data[i + 2]!)
      }
      heights.add(z)
    }
    expect(heights.size).toBe(5)
  }
})
