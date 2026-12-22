import { altitude, rise } from '../src/world/elevation'
import { test, expect } from 'vitest'
import { start } from '../src/game/simulation'
import { strike } from '../src/game/strikes'
import type { Actor } from '../src/game/model'
import { addProp } from '../src/world/space'
import { projection } from '../src/view/projection'
import { lookAhead, pick } from '../src/view/aim'
import { screen } from '../src/view/pixels'

function range() {
  const spawn = { x: 100.17, y: 100.91, floor: 0 }
  const a: Actor = {
    ...spawn,
    x: 110.17,
    z: 6,
    name: 'ワイバーン',
    id: 'sky',
    home: spawn,
    hp: 200,
    items: [],
    angle: 0,
  }
  const g = start({ spawn, props: [], houses: [], roads: [], actors: [a] }, 3, '弓兵')
  return { g, a, p: g.player }
}

test('手前の胴と床を切替えても視点が飛ばず、カーソルと水平面の交点へ矢が飛ぶ', () => {
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      const { g, p, a } = range(),
        pr = projection(angle, k)
      const eye = pr.project(p.x, p.y, altitude(g, p))
      const spot = { x: a.x + 0.28, y: a.y - 0.09, floor: 0 }
      const at = pr.project(spot.x - p.x, spot.y - p.y, 7 + rise(g, p, a))
      const cursor = { x: screen(at.x, eye.x, 320), y: screen(at.y, eye.y, 180) }
      const back = pr.unproject(at.x, at.y, 5)
      g.actors.unshift({
        ...a,
        id: 'stone',
        name: 'ガーゴイル',
        x: p.x + back.x,
        y: p.y + back.y,
        z: 4,
      })
      const aim = pick(g, pr, p.x, p.y, cursor, 'air')
      expect(aim.z! + rise(g, a, aim)).toBeCloseTo(7, 9)
      expect(aim.x).toBeCloseTo(a.x + 0.28)
      expect(aim.y).toBeCloseTo(a.y - 0.09)
      const shift = lookAhead(pr, cursor)
      const floor = pick(g, pr, p.x, p.y, cursor, 'floor')
      expect(floor.z).toBeUndefined()
      expect(lookAhead(pr, cursor)).toEqual(shift)
      expect(Math.hypot(shift.x, shift.y)).toBeLessThanOrEqual(10.000001)
      for (let i = 0; i < 17; i++) strike(g, { aim, attack: i === 16, guard: true, push: false })
      const arrow = g.shots[0]!
      const meters = Math.hypot(
        aim.x - arrow.x,
        aim.y - arrow.y,
        aim.z! - arrow.z! + rise(g, arrow, aim),
      )
      expect(arrow.x + arrow.dx * meters).toBeCloseTo(aim.x)
      expect(arrow.y + arrow.dy * meters).toBeCloseTo(aim.y)
      expect(arrow.z! + arrow.dz! * meters).toBeCloseTo(aim.z! + rise(g, arrow, aim))
    }
})

test('翼端、影、閉じた戸の向こう、死骸と階違いは選べない', () => {
  const { g, p, a } = range(),
    pr = projection(30, 16)
  const eye = pr.project(p.x, p.y, altitude(g, p))
  function at(y = 0, z = 7) {
    const point = pr.project(a.x - p.x, y, z)
    return pick(
      g,
      pr,
      p.x,
      p.y,
      { x: screen(point.x, eye.x, 320), y: screen(point.y, eye.y, 180) },
      'air',
    )
  }
  expect(at(3).z).toBeUndefined()
  expect(at(0, 0).z).toBeUndefined()
  addProp(g, {
    x: p.x + 1,
    y: p.y,
    floor: 0,
    w: 0.15,
    h: 2,
    id: 'gate',
    kind: 'door',
    name: '戸',
    hp: 80,
    items: [],
  })
  expect(at().z).toBeUndefined()
  g.props[0]!.open = true
  expect(at().z).toBeCloseTo(7, 9)
  a.floor = -1
  expect(at().z).toBeUndefined()
  a.floor = 0
  a.hp = 0
  expect(at().z).toBeUndefined()
})
