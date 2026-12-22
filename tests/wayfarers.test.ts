import { expect, test } from 'vitest'
import { checkWayfarers } from './wayfarers'
import { valley518 } from './valleyFixture'
import { distance, pos, type Prop, type Game } from '../src/game/model'
import { move } from '../src/world/space'
import { start } from '../src/game/simulation'
import { generateWithSurvey } from '../src/world/land'
import { checkRoadside } from '../src/world/itinerary'
import { reach } from '../src/ui/interact'
import { transfer } from '../src/game/inventory'
import { parse } from '../src/save/check'

function approach(g: Game, b: Prop) {
  const mark = g.props.find((p) => p.id === b.id.replace(/chest$/, 'trace'))!
  const x = Math.cos(mark.angle!),
    y = Math.sin(mark.angle!)
  const d = (b.x - mark.x) * x + (b.y - mark.y) * y
  Object.assign(g.player, pos(mark))
  move(g, g.player, d * x, d * y)
  const k = 1 - 1.15 / distance(g.player, b)
  move(g, g.player, k * (b.x - g.player.x), k * (b.y - g.player.y))
  expect(
    reach(g).some((p) => p.id === b.id),
    b.id,
  ).toBe(true)
}
test('01B 七街道の荷は道の上から歩いて調べられ、浅瀬に残した釘を復路でも回収できる', () => {
  const g = start(valley518(), 518, '従士')
  checkWayfarers(g)
  const crates = g.props.filter((b) => b.id.startsWith('road-') && b.kind === 'crate')
  for (const b of crates) {
    approach(g, b)
    if (b.name === '舟釘の箱') {
      expect(b.id).toContain('-cut-')
      transfer(g, b.items[0]!.id, b, 1)
      expect(b.items[0]!.count).toBe(1)
    }
  }
  const loaded = parse(JSON.stringify(g))
  const box = loaded.props.find((p) => p.name === '舟釘の箱')!
  expect(box.items).toMatchObject([{ item: 'nail', count: 1 }])
  expect(loaded.player.items.find((s) => s.item === 'nail')?.count).toBe(1)
  expect(loaded.props.find((p) => p.id === 'road-CF-4-sign')!.name).toContain('浅瀬に釘の荷札')
  approach(loaded, box)
  transfer(loaded, box.items[0]!.id, box)
  expect(box.items).toEqual([])
  expect(loaded.player.items.find((s) => s.item === 'nail')?.count).toBe(2)
})

test('16A 一人少ない見張り、帰りにだけ逆を指す荷札、同じ品の二重供給を検出', () => {
  const g = valley518()
  const people = g.actors.filter((a) => a.id !== 'D-dead42')
  expect(() => checkRoadside({ ...g, actors: people })).toThrow('街道の死者')
  const sign = g.props.find((b) => b.id === 'road-BE-4-sign')!
  const original = sign.name
  sign.name = original.replace('厩の裏道に', '街道に')
  expect(() => checkWayfarers(g)).toThrow('往路と復路')
  sign.name = original
  const box = g.props.find((b) => b.name === '舟釘の箱')!
  box.items[0]!.item = 'iron'
  expect(() => checkWayfarers(g)).toThrow('積み荷')
})

test('16A 道を外れた草原と荷車の通行枠を街道の死者の初期位置に使えない', () => {
  const g = valley518()
  const a = g.actors.find((v) => v.id === 'D-dead36')!
  const mark = g.props.find((p) => p.id === 'road-DE-4-trace')!
  for (const point of [{ x: 302.14, y: 1508.83, floor: 0 }, pos(mark)]) {
    Object.assign(a, point, { home: pos(point) })
    expect(() => checkRoadside(g)).toThrow('道端')
    expect(() => checkWayfarers(g)).toThrow('街道との距離')
  }
})

test('16A 本線の荷車と税逃れの小径が近い時も、近道の見張りと混ぜずに最初の地図を保つ', () => {
  for (const seed of [50, 116, 769]) {
    const { land, history } = generateWithSurvey(seed)
    expect(history.rejected, String(seed)).toEqual([])
    const trace = land.props.find((b) => b.id === 'road-DE-5-cut-trace')!
    expect(land.props.some((b) => b.id === 'road-DE-5-cut-chest')).toBe(true)
    const travellers = land.actors.filter((a) => /^E-dead(69|7[0-9]|8[01])$/.test(a.id))
    expect(travellers).toHaveLength(13)
    expect(Math.min(...travellers.map((a) => distance(a, trace)))).toBeGreaterThanOrEqual(7)
    checkWayfarers(land)
  }
}, 30000)
