import { savedVillage } from './saveFixture'
import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { valley518 } from './valleyFixture'
import { discover, toggleMark } from '../src/world/travel'
import { barrier, blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'

it('地図には目視できた石橋と鐘楼を残し、屋内の階段や地下の小鐘は記入しない', () => {
  const g = start(valley518(), 518, '従士')
  expect(g.discoveries).toContain(
    g.props.find((p) => p.kind === 'well' && p.x === 506 && p.y === 1509)!.id,
  )
  expect(g.discoveries).not.toContain('石橋')
  Object.assign(g.player, at(539, 1510))
  g.weather = '霧'
  discover(g)
  expect(g.discoveries).not.toContain('石橋')
  g.weather = '晴れ'
  discover(g)
  expect(g.discoveries).toContain('石橋')
  Object.assign(g.player, at(588, 1508))
  discover(g)
  expect(g.discoveries).toContain(g.houses.find((h) => h.name === '教会')!.id)
  expect(g.discoveries).not.toContain('D-tower')
  Object.assign(g.player, at(585, 1497))
  discover(g)
  expect(g.discoveries).toContain('D-tower')
  expect(g.discoveries).not.toContain('D-chime')
  expect(parse(JSON.stringify(g)).discoveries).toEqual(g.discoveries)
})

it('06　石橋と町への街道で、ほかの建物越しに見えた尖塔を記入する', () => {
  const g = start(valley518(), 518, '従士')
  const church = g.houses.find((h) => h.name === '教会')!
  const initial = g.discoveries!.slice()
  for (const v of [at(561, 1511), at(566, 1511), at(612, 1510)]) {
    Object.assign(g.player, v)
    g.discoveries = initial.slice()
    const wall = barrier(g, g.player, church, 'sight')
    expect(wall?.house).toBeTruthy()
    expect(wall?.house).not.toBe(church.id)
    discover(g)
    discover(g)
    expect(g.discoveries.filter((id) => id === church.id)).toHaveLength(1)
    for (const id of ['D-tower', 'D-grille', 'D-bell', 'D-chime'])
      expect(g.discoveries).not.toContain(id)
  }
  g.weather = '霧'
  const saved = parse(JSON.stringify(g))
  discover(saved)
  expect(saved.discoveries).toEqual(g.discoveries)
})

it('06　詰所の壁・屋根の陰、遠方、夜、霧では尖塔を推測しない', () => {
  const g = start(valley518(), 518, '従士')
  const church = g.houses.find((h) => h.name === '教会')!
  expect(inside(g, at(575, 1502))?.name).toBe('詰所')
  const visit = (x: number, y: number, floor = 0) => {
    Object.assign(g.player, at(x, y, floor))
    discover(g)
    return g.discoveries!.includes(church.id)
  }
  expect(visit(575, 1502)).toBe(false)
  expect(visit(575, 1506)).toBe(false)
  expect(visit(575, 1507)).toBe(false)
  expect(visit(616, 1510)).toBe(false)
  expect(visit(557, 1510)).toBe(false)
  expect(visit(585, 1499, -1)).toBe(false)
  g.weather = '霧'
  expect(visit(561, 1511)).toBe(false)
  g.weather = '晴れ'
  g.time = 19 * 3600
  expect(visit(561, 1511)).toBe(false)
  g.time = 6 * 3600
  expect(visit(575, 1508)).toBe(true)
})

it('06　教会と施療棟の路地から窓越しに両棟の設備を記さず、入った棟の設備だけ残す', () => {
  const g = start(valley518(), 518, '従士')
  const church = ['D-tower', 'D-grille', 'D-bell']
  const ward = ['D-jug', 'D-basin']
  const alley = at(596.5, 1500)
  expect(blocked(g, alley)).toBe(false)
  expect(inside(g, alley)).toBeUndefined()
  Object.assign(g.player, alley)
  discover(g)
  expect(g.discoveries).toContain('D-h3')
  for (const id of [...church, ...ward]) expect(g.discoveries).not.toContain(id)
  Object.assign(g.player, at(585, 1497))
  discover(g)
  for (const id of church) expect(g.discoveries).toContain(id)
  for (const id of ward) expect(g.discoveries).not.toContain(id)
  Object.assign(g.player, at(605, 1500))
  discover(g)
  const saved = parse(JSON.stringify(g))
  for (const id of [...church, ...ward]) expect(saved.discoveries).toContain(id)
})

it('06　酒場の階段と家の指定がない製材台も入室後に記す。屋外の織機と荷揚げ口は隠さない', () => {
  const g = start(valley518(), 518, '従士')
  const mill = g.props.find((b) => b.name === '製材台')!
  for (const [outdoor, indoor, id] of [
    [at(1543, 1572.5), at(1536, 1572), 'E-cellar-4'],
    [at(459, 482), at(452, 483), mill.id],
  ] as const) {
    expect(blocked(g, outdoor)).toBe(false)
    expect(inside(g, outdoor)).toBeUndefined()
    Object.assign(g.player, outdoor)
    discover(g)
    expect(g.discoveries).not.toContain(id)
    Object.assign(g.player, indoor)
    discover(g)
    expect(g.discoveries).toContain(id)
  }
  Object.assign(g.player, at(499, 1512))
  discover(g)
  expect(g.discoveries).toContain(g.props.find((b) => b.name === '織機' && b.x === 499)!.id)
  Object.assign(g.player, at(1554, 1613))
  discover(g)
  expect(g.discoveries).toContain('E-cellar-6')
})

it('桟橋の発見は積み荷や敵の位置を記録しない', () => {
  const g = start(generate(3), 3, '弓兵')
  Object.assign(g.player, at(1554, 1613))
  discover(g)
  discover(g)
  expect(g.discoveries).toContain(g.props.find((p) => p.name === '桟橋' && p.x === 1554)!.id)
  expect(g.discoveries?.length).toBe(new Set(g.discoveries).size)
  expect(g.actors.some((a) => g.discoveries?.includes(a.id))).toBe(false)
  expect(g.props.some((p) => p.kind === 'boat' && g.discoveries?.includes(p.id))).toBe(false)
})

it('未確認の部屋から家の印を推測させず、帰還先を替えても備蓄の印が残る', () => {
  const g = start(valley518(), 518, '従士')
  const key = (kind: string) => g.props.find((b) => b.kind === kind && b.house === 'D-h0')!
  const bed = key('bed'),
    stove = key('hearth'),
    box = key('crate')
  const home = { ...at(bed.x, bed.y), kind: '家' } as const
  expect(g.discoveries).not.toContain(stove.id)
  toggleMark(g, home, 1)
  expect(g.marks).toEqual([])
  Object.assign(g.player, at(511, 1502))
  discover(g)
  for (const b of [bed, stove, box]) expect(g.discoveries).toContain(b.id)
  expect(g.discoveries).not.toContain(box.items[0]?.id)
  g.player.bed = bed.id
  toggleMark(g, home, 1)
  g.player.bed = 'D-bed'
  toggleMark(g, { ...home, floor: -1 }, 1)
  expect(g.marks).toEqual([home])
  toggleMark(g, { ...home, floor: -1, kind: '危険' }, 1)
  const copy = parse(JSON.stringify(g))
  expect(copy.marks).toEqual([home, { ...home, floor: -1, kind: '危険' }])
  toggleMark(copy, home, 1)
  expect(copy.marks).toHaveLength(1)
  copy.props.find((b) => b.id === bed.id)!.hp = 0
  toggleMark(copy, home, 1)
  expect(copy.marks).toHaveLength(1)
})

it('自作小屋の目印は近くの炉と寝具と収納で判定し、他階の収納は数えない', () => {
  const g = savedVillage()
  const shelf = g.props[0]!
  g.props.push(
    { ...shelf, kind: 'bed', id: 'bed', x: shelf.x + 3, items: [] },
    { ...shelf, kind: 'hearth', id: 'fire', x: shelf.x + 2, items: [] },
  )
  g.discoveries = g.props.map((p) => p.id)
  const home = { ...g.spawn, kind: '家' } as const
  shelf.floor = -1
  toggleMark(g, home, 1)
  expect(g.marks).toHaveLength(0)
  shelf.floor = 0
  const loaded = parse(JSON.stringify(g))
  toggleMark(loaded, home, 1)
  expect(loaded.marks).toEqual([home])
})

it('種別のない古い印を読み込み、拡大時は最も近い印だけを取り消す。不明な種別を拒否', () => {
  const g = savedVillage()
  g.marks.push(g.spawn)
  const loaded = parse(JSON.stringify(g))
  toggleMark(loaded, { ...at(513, 1510), kind: '倉' }, 1)
  toggleMark(loaded, { ...at(518, 1510), kind: '炉' }, 1)
  toggleMark(loaded, at(514, 1510), 6)
  expect(loaded.marks).toEqual([g.spawn, { ...at(518, 1510), kind: '炉' }])
  expect(() => parse(JSON.stringify({ ...g, marks: [{ ...g.spawn, kind: '敵' }] }))).toThrow('記録')
})
