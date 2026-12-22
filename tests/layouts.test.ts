import { expect, test } from 'vitest'
import { start, door } from '../src/game/simulation'
import { distance, type House, type Prop } from '../src/game/model'
import { actions } from '../src/game/life'
import { parse } from '../src/save/check'
import { layout } from '../src/world/layouts'
import { at } from '../src/world/terrain'
import { blocked, gap, move, inside } from '../src/world/space'
import { valley518 } from './valleyFixture'
import { checkArmory } from './armory'

// 部屋を左右反転し、正面戸の向きを揃えて比較。同じ位置の棚と箱を区別しない。
function pattern(h: House, front: Prop, furniture: Prop[]) {
  const side = Math.sign(furniture[0]!.x - h.x)
  const sign = Math.sign(front.y - h.y)
  return JSON.stringify(
    furniture.map((b) => [
      b.kind === 'shelf' ? 'crate' : b.kind,
      Math.round((b.x - h.x) * side * 100),
      Math.round((b.y - h.y) * sign * 100),
    ]),
  )
}

test('14　間取りは用途・履歴・間口によって変わる。左右と戸の向きだけで型数を増やさない', () => {
  const land = valley518()
  const shapes = new Set<string>()
  const farms = new Map<string, string>()
  const house = land.houses.find((h) => h.id === 'D-h16')!
  for (const history of ['intact', 'moved', 'raid'] as const)
    farms.set(history, JSON.stringify(layout({ ...house, history }, false, 0.5)))
  expect(new Set(farms.values()).size).toBe(3)
  for (const h of land.houses) {
    if (h.name === '施療棟' || h.name === '教会') continue
    const room = land.props.filter((b) => b.house === h.id)
    const front = room.find((b) => b.kind === 'door' && !b.barred)!
    const pieces = room.filter((b) => ['shelf', 'crate', 'bed', 'hearth'].includes(b.kind))
    shapes.add(pattern(h, front, pieces))
    if (h.name === '兵舎') expect(pieces.filter((b) => b.kind === 'bed')).toHaveLength(2)
    for (const b of pieces) {
      for (const a of pieces)
        if (a.id < b.id) {
          const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2
          const dy = Math.abs(a.y - b.y) - (a.h + b.h) / 2
          expect(Math.max(dx, dy), h.id + ' ' + a.name + ' ' + b.name).toBeGreaterThanOrEqual(0)
        }
      // 入口から左右0.5 mの立ち位置で届く。開いた戸板の位置には食い込まない。
      const spot = at(h.x + Math.sign(b.x - h.x) * 0.5, b.y)
      expect(blocked(land, spot), b.id).toBe(false)
      expect(gap(spot, b), b.id).toBeLessThanOrEqual(1.5)
      expect(Math.abs(b.x - h.x) - b.w / 2, b.id).toBeGreaterThan(0.82)
    }
  }
  expect(shapes.size).toBe(13)
  expect(checkArmory(land, 518).size).toBe(21)
})

test('03　農家と粉屋の表戸から入り、内側で横木を抜くと庭へ抜けられる。旧版では裏壁を残す', () => {
  const g = start(valley518(), 518, '弓兵')
  g.actors = []
  const p = g.player
  const homes = g.houses.filter((h) => h.name === '農家' || h.name === '粉屋')
  expect(homes).toHaveLength(18)
  for (const h of homes) {
    const room = g.props.filter((b) => b.house === h.id)
    const rear = room.find((b) => b.name === '裏木戸')!
    const front = room.find((b) => b.kind === 'door' && !b.barred)!
    const dir = Math.sign(front.y - h.y)
    const outside = at(rear.x, rear.y - dir)
    expect(rear.barred, h.id).toBe(true)
    Object.assign(p, outside)
    door(g, rear)
    expect(rear.open).toBeFalsy()
    expect(actions(g, rear).some((a) => a.name === '横木を抜く')).toBe(false)
    Object.assign(p, at(front.x, front.y + dir))
    if (front.hp && !front.open) door(g, front)
    move(g, p, 0, rear.y + dir - p.y)
    expect(inside(g, p)).toBe(h)
    actions(g, rear)
      .find((a) => a.name === '横木を抜く')!
      .start()
    door(g, rear)
    move(g, p, 0, outside.y - p.y)
    expect(distance(p, outside), h.id).toBeLessThan(0.01)
  }
  const frontY = homes[0]!.y
  const saved = parse(JSON.stringify(g))
  const doorId = g.props.find((b) => b.house === homes[0]!.id && b.name === '裏木戸')!.id
  const rear = saved.props.find((b) => b.id === doorId)!
  expect(rear.open).toBe(true)
  expect(rear.y).toBeLessThan(frontY)
  Object.assign(rear, { kind: 'wall', name: '木壁', hp: 60 })
  delete rear.open
  delete rear.barred
  saved.generatorVersion = 9
  const old = parse(JSON.stringify(saved))
  expect(old.generatorVersion).toBe(9)
  expect(old.props.find((b) => b.id === doorId)?.kind).toBe('wall')
  expect(blocked(old, rear)).toBe(true)
})
