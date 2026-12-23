import { expect, test } from 'vitest'
import { start, door } from './journey'
import { distance, type House, type Prop } from '../src/game/model'
import { actions } from '../src/game/life'
import { layout } from '../src/world/layouts'
import { depthOf, frontWidth, fromLot, lotPoint, sideways } from '../src/world/frontage'
import { blocked, gap, move, inside } from '../src/world/space'
import { valley518 } from './valleyFixture'
import { checkArmory } from './armory'

// 部屋を左右反転し、正面戸の向きを揃えて比較。同じ位置の棚と箱を区別しない。
function pattern(h: House, furniture: Prop[]) {
  const local = (b: Prop) => fromLot(h, b)
  const side = Math.sign(local(furniture[0]!).across)
  return JSON.stringify(
    furniture.map((b) => [
      b.kind === 'shelf' ? 'crate' : b.kind,
      Math.round(local(b).across * side * 100),
      Math.round(local(b).depth * 100),
    ]),
  )
}

test('間取りは用途・履歴・間口によって変わる。左右と戸の向きだけで型数を増やさない', () => {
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
    const pieces = room.filter((b) => ['shelf', 'crate', 'bed', 'hearth'].includes(b.kind))
    shapes.add([h.name, h.history, frontWidth(h), depthOf(h), pattern(h, pieces)].join(' '))
    if (h.name === '兵舎') expect(pieces.filter((b) => b.kind === 'bed')).toHaveLength(2)
    for (const b of pieces) {
      for (const a of pieces)
        if (a.id < b.id) {
          const dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2
          const dy = Math.abs(a.y - b.y) - (a.h + b.h) / 2
          expect(Math.max(dx, dy), h.id + ' ' + a.name + ' ' + b.name).toBeGreaterThanOrEqual(0)
        }
      // 入口から左右0.5 mの立ち位置で届く。開いた戸板の位置には食い込まない。
      const { across, depth } = fromLot(h, b)
      const spot = lotPoint(h, Math.sign(across) * 0.5, depth)
      expect(blocked(land, spot), b.id).toBe(false)
      expect(gap(spot, b), b.id).toBeLessThanOrEqual(1.5)
      expect(Math.abs(across) - (sideways(h) ? b.h : b.w) / 2, b.id).toBeGreaterThan(0.82)
    }
  }
  expect(shapes.size).toBeGreaterThan(40)
  // 同じ用途・被害・大きさの家で違う間取りは三通りまで。残りは左右と向きの違いだけ。
  const same = new Map<string, number>()
  for (const v of shapes) {
    const key = v.slice(0, v.indexOf('['))
    same.set(key, (same.get(key) ?? 0) + 1)
  }
  expect(Math.max(...same.values())).toBeLessThanOrEqual(3)
  expect(checkArmory(land, 518).size).toBe(21)
})

test('農家と粉屋の表戸から入り、内側で横木を抜くと庭へ抜けられる', () => {
  const g = start(valley518(), 518, '弓兵')
  g.actors = []
  const p = g.player
  const homes = g.houses.filter((h) => h.name === '農家' || h.name === '粉屋')
  expect(homes).toHaveLength(18)
  for (const h of homes) {
    const room = g.props.filter((b) => b.house === h.id)
    const rear = room.find((b) => b.name === '裏木戸')!
    const front = room.find((b) => b.kind === 'door' && !b.barred)!
    const outside = lotPoint(h, 0, fromLot(h, rear).depth - 1)
    const street = lotPoint(h, 0, fromLot(h, front).depth + 1)
    expect(rear.barred, h.id).toBe(true)
    Object.assign(p, outside)
    door(g, rear)
    expect(rear.open).toBeFalsy()
    expect(actions(g, rear).some((a) => a.name === '横木を抜く')).toBe(false)
    Object.assign(p, street)
    if (front.hp && !front.open) door(g, front)
    const inner = lotPoint(h, 0, fromLot(h, rear).depth + 1)
    move(g, p, inner.x - p.x, inner.y - p.y)
    expect(inside(g, p)).toBe(h)
    actions(g, rear)
      .find((a) => a.name === '横木を抜く')!
      .start()
    door(g, rear)
    move(g, p, outside.x - p.x, outside.y - p.y)
    expect(distance(p, outside), h.id).toBeLessThan(0.01)
  }
})
