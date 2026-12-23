import { test, expect } from 'vitest'
import { start } from './journey'
import { checkInlets } from '../src/world/inlets'
import { addProp } from '../src/world/space'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { valley518 } from './valleyFixture'
import { visitLanding } from './marsh'

test('街道から番小屋の裏木戸を抜け、舟小屋の群れを避けて縄を桟橋へ届ける', () => {
  const { g, boat, rope, storeId } = visitLanding(start(valley518(), 518, '従士'))
  const stock = (id: string) => g.props.find((b) => b.id === id)!.items
  expect(stock(storeId).some((s) => s.id === rope.id)).toBe(false)
  expect(boat.items).toContainEqual(rope)
  expect(g.player.items.some((s) => s.id === rope.id)).toBe(false)
  expect(g.player.hp).toBeGreaterThan(0)
  expect(g.player.wet).toBe(0)
  const rear = g.props.find((b) => b.house === 'F-h3' && b.name === '裏木戸')!
  expect(rear.open).toBe(true)
  expect(rear.barred).toBeFalsy()
})

test('戸を開けずに街道から堤へ回る小路を塞げば生成検査が検出する', () => {
  const g = valley518()
  checkInlets(g)
  const post = g.props.find((b) => b.name === '白布の杭')!
  addProp(g, { ...post, id: 'blocked', x: 2491, y: 1593 })
  expect(() => checkInlets(g)).toThrow(/小路/)
})

test('東の舟小屋の造りかけの舷側は、壁を切り取った時と壁板を外した跡には残らない', () => {
  const g = start(valley518(), 518, '工兵')
  const h = g.houses.find((home) => home.id === 'F-h2')!
  const walls = g.props.filter((b) => b.kind === 'wall' && b.house === h.id && b.w > b.h)
  const p = new Paint()
  const hull =
    g.props.find((b) => b.kind === 'wall' && b.x === h.x && b.y === h.y + h.h / 2) ??
    walls.find((b) => b.y === h.y + h.h / 2 && Math.abs(b.x - h.x) <= 2.2)!
  const panels = (hp: number, cut = false, id = h.id) => {
    p.start({ x: h.x, y: h.y + 6, k: 24, angle: 30, alpha: 0, low: false }, 0)
    prop(p, g, { ...hull, hp }, { ...h, id }, cut)
    return p.count
  }
  expect(panels(hull.hp)).toBeGreaterThan(panels(hull.hp, false, 'other'))
  expect(panels(hull.hp, true)).toBe(panels(hull.hp, true, 'other'))
  expect(panels(0)).toBe(panels(0, false, 'other'))
})
