import { thicket, fleeHare } from '../src/game/hare'
import { expect, test } from 'vitest'
import { distance, pos, type Prop } from '../src/game/model'
import { start, door } from '../src/game/simulation'
import { actions } from '../src/game/life'
import { generate } from '../src/world/land'
import { furnish } from '../src/world/interiors'
import { reach } from '../src/ui/interact'
import { checkHunt, houndTrail } from '../src/world/hunt'
import { addProp, blocked, move } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { Paint } from '../src/view/paint'
import { huntSigns, logBridge } from '../src/view/hunt'

const valley = generate(518)

test('16B　猟犬が猟師宅裏から人狼の横道、餌場、浅瀬へ歩き、丸木橋へ迂回できる', () => {
  const g = valley
  expect(g.layoutSeed).toBeUndefined()
  const atBank = g.actors.find((a) => a.name === 'トロール')!
  const route = g.roads.find((r) => distance(r.points[0]!, houndTrail[0]!) === 0)!
  const feet = pos(route.points[0]!)
  for (const point of [...route.points.slice(1), at(434, 468), at(444.5, 468)]) {
    move(g, feet, point.x - feet.x, point.y - feet.y)
    expect(distance(feet, point)).toBeLessThan(1e-7)
  }
  expect(water(439, 477)).toBe('ford')
  expect(water(439, 468)).toBe('bridge')
  expect(water(439, 473)).toBe('river')
  expect(distance(atBank, at(444.5, 477))).toBeLessThan(2)
  expect(
    g.props.filter((b) => b.name === '兎の巣' && b.id.startsWith('hunt-') && b.y < 1024),
  ).toHaveLength(4)
  expect(g.actors.filter((a) => a.name === '兎' && a.home.x < 434 && a.home.y < 500)).toHaveLength(
    2,
  )
  for (const y of [465, 470, 475, 482, 487]) expect(blocked(g, at(444.5, y), 1)).toBe(false)
})

test('猟師宅の裏木戸は内側でのみ横木を外せる。閉じて横木を戻すと外からは開かない', () => {
  const g = start(structuredClone(valley), 518, '従士')
  const rear = g.props.find((b) => b.house === 'A-h2' && b.name === '裏木戸')!
  Object.assign(g.player, at(rear.x, rear.y + 0.8))
  const use = (text: string) =>
    actions(g, rear)
      .find((a) => a.name === text)!
      .start()
  use('横木を抜く')
  door(g, rear)
  expect(rear.open).toBe(true)
  door(g, rear)
  use('横木を掛ける')
  Object.assign(g.player, at(rear.x, rear.y - 0.8))
  door(g, rear)
  expect(rear.open).toBe(false)
  expect(actions(g, rear).some((a) => a.name === '横木を抜く')).toBe(false)
})

test('川岸を狭める木だけを林縁へ戻し、丸木橋を塞ぐ岩は誤って移さない', () => {
  const g = { ...valley, props: valley.props.slice(), repairs: [] }
  const tree: Prop = {
    ...at(444.8, 473),
    id: 'fall',
    kind: 'tree',
    name: '楡',
    w: 0.5,
    h: 0.5,
    hp: 1,
    items: [],
  }
  addProp(g, tree)
  expect(blocked(g, tree)).toBe(true)
  const homes = g.actors.map((a) => a.home)
  checkHunt(g)
  expect(distance(tree, at(444.8, 473))).toBeLessThan(3)
  expect(blocked(g, at(444.5, 473), 1)).toBe(false)
  expect(g.actors.map((a) => a.home)).toEqual(homes)
  const rock: Prop = { ...tree, ...at(440, 468), id: 'riverRock', kind: 'stone' }
  addProp(g, rock)
  expect(() => checkHunt(g)).toThrow('丸木橋')
  expect(rock.x).toBe(440)
  expect(() =>
    checkHunt({
      ...valley,
      roads: valley.roads.filter((r) => distance(r.points[0]!, houndTrail[0]!) > 0),
    }),
  ).toThrow('猟犬の道')
})

test('猟師宅の鎖、足跡、炭窯、魚止め、茂み、丸木橋を四方向から描く', () => {
  const g = valley
  const p = new Paint()
  const visible = g.props.filter((b) => b.id.startsWith('hunt-') && b.kind !== 'tree')
  expect(visible.length).toBeGreaterThan(8)
  for (const angle of [30, 120, 210, 300]) {
    const camera = { x: 444, y: 468, k: 16, angle, alpha: 0, low: false }
    for (const b of visible) {
      p.start(camera, 0)
      huntSigns(p, [b])
      expect(p.count, b.id).toBeGreaterThan(0)
      expect(p.data.subarray(0, p.count * 28).every(Number.isFinite)).toBe(true)
    }
    p.start(camera, 0)
    logBridge(p)
    expect(p.count).toBeGreaterThan(50)
  }
})

test('09A　兎は8 mから逃げ、追跡者から離れた林の茂みで止まる', () => {
  const g = start(structuredClone(valley), 518, '弓兵')
  const a = g.actors.find((v) => v.id === 'A-hare2')!
  Object.assign(g.player, pos(a), { x: a.x + 8.01 })
  fleeHare(g, a, distance(g.player, a))
  expect(a.moving).toBe(false)
  g.player.x = a.x + 8
  fleeHare(g, a, distance(g.player, a))
  expect(a.moving).toBe(true)
  const home = pos(a.home)
  Object.assign(a, home)
  delete a.target
  a.moving = false
  Object.assign(g.player, { x: home.x + 5, y: home.y + 0.65 })
  for (g.tick = 1; g.tick <= 65; g.tick++) {
    fleeHare(g, a, distance(g.player, a))
    expect(blocked(g, a, 0.16)).toBe(false)
  }
  expect(a.moving).toBe(false)
  expect(distance(a, g.player)).toBeGreaterThan(8)
  expect(g.props.some((b) => b.kind === 'tree' && distance(a, thicket(b)) < 0.125)).toBe(true)
})

test('08D・12　猟師宅の幅と間取りと左右を変えても鎖と靴を家具に埋めない', () => {
  const home = valley.houses.find((h) => h.id === 'A-h2')!
  const trace = valley.props.find((b) => b.id === 'hunt-chain-trace')!
  const cases = []
  for (const w of [7, 8, 9]) {
    const house = { ...home, w }
    const mark = { ...trace, x: trace.x + (home.w - w) / 2 }
    const p = new Paint()
    const parts: Prop[] = []
    p.box = (x, y, _z, width, depth, _height, _color, _material, angle = 0) => {
      const a = Math.abs(Math.cos(angle)),
        b = Math.abs(Math.sin(angle))
      parts.push({ ...mark, x, y, w: width * a + depth * b, h: depth * a + width * b })
    }
    huntSigns(p, [mark])
    expect(parts.length).toBeGreaterThan(12)
    for (const roll of [0.1, 0.7, 0.96])
      for (const side of [0.25, 0.75]) {
        const furniture: Prop[] = []
        furnish(
          house,
          1,
          true,
          'intact',
          (kind, name, x, y, width, height) => {
            const b = {
              id: 't' + furniture.length,
              kind,
              name,
              ...at(x, y),
              w: width,
              h: height,
              hp: 1,
              items: [],
            }
            furniture.push(b)
            return b
          },
          () => side,
          roll,
        )
        const clash = furniture.find((b) =>
          parts.some(
            (v) => Math.abs(v.x - b.x) < (v.w + b.w) / 2 && Math.abs(v.y - b.y) < (v.h + b.h) / 2,
          ),
        )
        if (clash) cases.push([w, roll, side, clash.name])
        // 西壁の内側に、しゃがまずに鎖を調べられる幅を残す。
        const g = start(
          { ...valley, actors: [], props: [mark, ...furniture], houses: [house] },
          518,
          '従士',
        )
        Object.assign(g.player, at(house.x - w / 2 + 0.5, house.y - 0.86))
        expect(blocked(g, g.player)).toBe(false)
        expect(reach(g)[0]).toBe(mark)
      }
  }
  expect(cases).toEqual([])
})

test('08D　炉を使う位置と靴を揃えた位置から別々に短押しで選べる', () => {
  const g = start(structuredClone(valley), 518, '従士')
  for (const [x, y, name] of [
    [463.68, 463.8, '太い鎖の脇に靴が揃えてある'],
    [463.68, 464.08, '太い鎖の脇に靴が揃えてある'],
    [464.5, 465.25, '炉'],
  ] as const) {
    Object.assign(g.player, at(x, y))
    expect(blocked(g, g.player)).toBe(false)
    expect(reach(g)[0]?.name).toBe(name)
  }
})
