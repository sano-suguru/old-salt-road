import { expect, it } from 'vitest'
import { breakPart } from '../src/game/strikes'
import { door, start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { valley518 } from './valleyFixture'
import { inside } from '../src/world/space'
import { visit, through, furnishing } from './threshold'

it('25　全棟の表と裏から入り、鍵番の棚から予備庫、地下の両端を往復する', () => {
  const g = start(valley518(), 518, '従士')
  const entries = new Set<string>()
  const record = (label: string) => entries.add(label)
  const fixtures = new Set<string>()
  expect(g.houses).toHaveLength(144)
  for (const h of g.houses) {
    const { front, furnishings } = visit(g, h, record)
    for (const b of furnishings) fixtures.add(b.id)
    // 荒らされた家では最初から壊れた入口も、そのまま復元する。
    const hp = front.hp
    if (hp) {
      door(g, front)
      expect(front.open, h.id).toBe(false)
      breakPart(g, front, 1)
      expect(front.hp, h.id).toBe(hp - 1)
    }
  }
  expect(entries.size).toBe(288 + 7 + 3 + 1)
  for (const id of 'ABCDEF') for (const b of through(g, id, record)) fixtures.add(b.id)
  const rooms = g.props.filter((b) => furnishing(b) && (b.floor || b.house || inside(g, b)))
  expect(rooms.filter((b) => !fixtures.has(b.id)).map((b) => b.name + ' ' + b.id)).toEqual([])
  expect(fixtures.size).toBe(rooms.length)
  expect(entries.size).toBe(312 + 7 + 3 + 1)
  const saved = JSON.stringify(g)
  expect(JSON.stringify(parse(saved)) === saved).toBe(true)
})
