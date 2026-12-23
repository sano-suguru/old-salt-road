import { altitude, rise } from '../src/world/elevation'
import { pick } from '../src/view/aim'
import { projection } from '../src/view/projection'
import { screen } from '../src/view/pixels'
import { expect, it } from 'vitest'
import { breakPart } from '../src/game/strikes'
import { door, start } from './journey'
import { parse } from '../src/save/check'
import { valley518 } from './valleyFixture'
import { inside } from '../src/world/space'
import { visit, through, furnishing } from './threshold'

it('全棟の表と裏から入り、鍵番の棚から予備庫、地下の両端を往復する', () => {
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
  const count = (name: string) => g.props.filter((b) => b.house && b.name === name).length
  const tavern = g.houses.find((h) => h.tavern)!
  expect(entries.has(tavern.id + '-rear')).toBe(true)
  for (const id of ['F-h3', 'F-h4']) expect(entries.has(id + '-rear')).toBe(true)
  // 表と室内、裏木戸、内室、教会の回廊。
  const surface = 288 + count('裏木戸') + count('内室の戸') + 1
  expect(entries.size).toBe(surface)
  for (const id of 'ABCDEF') for (const b of through(g, id, record)) fixtures.add(b.id)
  const rooms = g.props.filter((b) => furnishing(b) && (b.floor || b.house || inside(g, b)))
  expect(rooms.filter((b) => !fixtures.has(b.id)).map((b) => b.name + ' ' + b.id)).toEqual([])
  expect(fixtures.size).toBe(rooms.length)
  expect(entries.size).toBe(surface + 24)
  const saved = JSON.stringify(g)
  expect(JSON.stringify(parse(saved)) === saved).toBe(true)
})

it('地上12か所と地下12か所で、最後の一段を指したとき表示中の階に戻る', () => {
  const g = start(valley518(), 518, '従士')
  const entries = g.props.filter((b) => b.kind === 'stairs')
  expect(entries).toHaveLength(24)
  for (const b of entries) {
    const x = b.x,
      y = b.y + 0.518,
      z = b.floor && !b.id.startsWith('D-') ? 0.547 : 0.521
    const p = g.player
    Object.assign(p, { x: x - 1.5, y: y - 1.5, floor: b.floor })
    for (const angle of [30, 120, 210, 300]) {
      const pr = projection(angle, 16)
      const center = pr.project(p.x, p.y, altitude(g, p))
      const pt = pr.project(x - p.x, y - p.y, z + rise(g, p, { x, y, floor: b.floor }))
      const at = pick(
        g,
        pr,
        p.x,
        p.y,
        { x: screen(pt.x, center.x, 320), y: screen(pt.y, center.y, 180) },
        'surface',
      )
      expect(at.floor, b.id).toBe(b.floor)
      expect(at.x, b.id).toBeCloseTo(x, 8)
      expect(at.y, b.id).toBeCloseTo(y, 8)
    }
  }
})
