import type { Site } from '../src/world/corners'
import { boatyards } from '../src/world/marsh'
import { test, expect } from 'vitest'
import { start } from '../src/game/simulation'
import { checkInlets } from '../src/world/inlets'
import { addProp } from '../src/world/space'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { valley518 } from './valleyFixture'
import { visitLanding } from './marsh'

test('01A　街道から番小屋と曳き舟の小屋の裏木戸を抜け、縄を桟橋へ届ける', () => {
  const { g, boat, rope, bagId, shelfId } = visitLanding(start(valley518(), 518, '従士'))
  const stock = (id: string) => g.props.find((b) => b.id === id)!.items
  expect(stock(bagId).map((s) => [s.item, s.count])).toEqual([
    ['bread', 3],
    ['torch', 1],
  ])
  expect(stock(shelfId)).toEqual([])
  expect(boat.items).toContainEqual(rope)
  expect(g.player.items.some((s) => s.id === rope.id)).toBe(false)
  expect(g.player.hp).toBeGreaterThan(0)
  expect(g.player.wet).toBe(0)
  for (const id of ['F-h14', 'F-h15']) {
    const rear = g.props.find((b) => b.house === id && b.name === '裏木戸')!
    expect(rear.open).toBe(true)
    expect(rear.barred).toBeFalsy()
  }
})

test('16A　戸を開けずに街道から堤へ回る小路を塞げば生成検査が検出する', () => {
  const g = valley518()
  checkInlets(g)
  const post = g.props.find((b) => b.name === '白布の杭')!
  addProp(g, { ...post, id: 'blocked', x: 2491, y: 1593 })
  expect(() => checkInlets(g)).toThrow(/小路/)
})

test('03　東の舟小屋の造りかけの舷側は旧版の壁、切り取り、壁板を外した跡には残らない', () => {
  const g = start(valley518(), 518, '工兵')
  const h = g.houses.find((home) => home.id === 'F-h2')!
  const wall = g.props.find((b) => b.kind === 'wall' && b.x === h.x && b.y === h.y + h.h / 2)!
  const p = new Paint()
  const panels = (version: number, hp: number, cut = false) => {
    p.start({ x: h.x, y: h.y + 6, k: 16, angle: 30, alpha: 0, low: false }, 0)
    g.generatorVersion = version
    prop(p, g, { ...wall, hp }, h, cut)
    return p.count
  }
  expect(panels(22, wall.hp)).toBeGreaterThan(panels(21, wall.hp))
  expect(panels(22, wall.hp, true)).toBe(panels(21, wall.hp, true))
  expect(panels(22, 0)).toBe(panels(21, 0))
})

test('14　水門の適地を先に漁師宅が埋めても、元の三棟を動かさず敷地を交換する', () => {
  const lots: Site[] = [
    ['渡守小屋', -14, 25],
    ['漁師宅', 14, 8],
    ['舟小屋', 14, 25],
    ['漁師宅', -42, 25],
    ['漁師宅', -28, 25],
    ['漁師宅', -70, 25],
    ['漁師宅', -56, 25],
    ['漁師宅', -70, 8],
    ['漁師宅', -56, 8],
    ['漁師宅', -42, 8],
    ['舟小屋', -28, 8],
    ['舟小屋', -14, 8],
    ['舟小屋', -42, -8],
    ['舟小屋', -28, -8],
    ['舟小屋', -14, -8],
    ['渡守小屋', 14, -8],
  ]
  function choose(seed: number) {
    const sites = structuredClone(lots)
    boatyards(sites, seed)
    return sites
  }
  const choices = new Set()
  for (let seed = 0; seed < 16; seed++) {
    const sites = choose(seed)
    expect(sites).toEqual(choose(seed))
    expect(sites.slice(0, 3)).toEqual(lots.slice(0, 3))
    expect(sites.map(([name]) => name)).toEqual(lots.map(([name]) => name))
    expect(new Set(sites.map(([, x, y]) => x + ',' + y)).size).toBe(lots.length)
    expect(sites.slice(10).every(([, x, y]) => x < 0 && y > 0)).toBe(true)
    choices.add(JSON.stringify(sites.slice(10)))
  }
  expect(choices.size).toBeGreaterThan(1)
})
