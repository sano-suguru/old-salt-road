import { expect, test } from 'vitest'
import design from '../data/design.json'
import { distance } from '../src/game/model'
import { generate } from '../src/world/land'
import { checkRoadside } from '../src/world/itinerary'
import { blocked, nearby } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { generatorVersion } from '../src/world/version'
import { connections, disconnected } from './roads'

const g = generate(518)
const cuts = g.roads.slice(-8, -1)
const find = (id: string) => g.props.find((p) => p.id === id)!

test('01B　七街道の寄り道には徒歩なら通れる隙間か浅瀬があり、両側の道標を読める', () => {
  expect(g.layoutSeed).toBeUndefined()
  for (const [i, { ends }] of design.roads.entries()) {
    const [a, b] = cuts[i]!.points
    const id = 'road-' + ends.join('') + '-'
    for (const end of [a!, b!]) {
      const post = nearby(g, end, 3).find((p) => p.id.startsWith(id) && p.id.endsWith('-sign'))!
      for (const key of ends)
        expect(post.name).toContain(design.regions.find((r) => r.id === key)!.name + 'まで')
      expect(post.name).toContain('徒歩')
    }
    const mid = at((a!.x + b!.x) / 2, (a!.y + b!.y) / 2)
    expect(blocked(g, mid)).toBe(false)
    if (ends.join('') === 'CF') {
      const span = distance(a!, b!)
      let wet = 0
      for (let m = 0; m < span; m++) {
        const x = a!.x + ((b!.x - a!.x) * m) / span,
          y = a!.y + ((b!.y - a!.y) * m) / span
        if (water(x, y, g.template, generatorVersion) === 'ford') {
          wet++
          expect(water(x, y, g.template, 2)).toBeUndefined()
        }
      }
      expect(wet).toBeGreaterThan(5)
    } else expect(blocked(g, mid, 0.9)).toBe(true)
  }
  for (const key of ['AB', 'BC']) {
    const trace = find('road-' + key + '-4-trace')
    const gap = at(trace.x + 8, trace.y)
    expect(blocked(g, gap)).toBe(false)
    expect(blocked(g, gap, 0.9)).toBe(true)
  }
})

test('軍馬が追いきれない石垣の切れ目と、徒歩で抜けられる砦の城門脇', () => {
  expect(blocked(g, at(1480, 400))).toBe(true)
  for (const side of [-1, 1]) {
    const gate = at(1480 + side * 7.8, 400)
    const yard = at(1459 + side * 7, 1530 + side * 2.5)
    expect(blocked(g, gate)).toBe(false)
    expect(blocked(g, gate, 0.9)).toBe(true)
    expect(blocked(g, yard)).toBe(false)
    expect(blocked(g, yard, 0.6)).toBe(true)
  }
})

test('林の密度と地形で樹種を変え、倒木の陰の干し場を庇で覆う', () => {
  const forest = g.props.filter((p) => p.kind === 'tree' && p.id.startsWith('road-'))
  const count = (id: string, name: string) =>
    forest.filter((p) => p.id.startsWith('road-' + id + '-') && p.name === name).length
  expect(count('DA', '樅')).toBeGreaterThan(count('BC', '樅') * 4)
  expect(count('AB', '樅')).toBeGreaterThan(350)
  expect(count('EF', '柳')).toBeGreaterThan(50)
  const racks = g.props.filter((p) => p.name === '干し場')
  expect(racks.length).toBeGreaterThan(1)
  for (const rack of racks) expect(nearby(g, rack, 0).some((p) => p.kind === 'roof')).toBe(true)
})

const without = (...ids: string[]) => ({
  ...g,
  props: g.props.filter((p) => !ids.includes(p.id)),
})

test('道標間の空白、遮蔽物を失った区間、近道の閉塞を実地に検出する', () => {
  expect(() => checkRoadside(without('road-AB-4-trace'))).toThrow('間隔')
  expect(() => checkRoadside(without('road-DA-1-cover', 'road-DA-2-cover'))).toThrow('身を隠せない')
  expect(() => checkRoadside(without('road-AB-5-cut-trace'))).toThrow('近道の痕跡')
  const mid = find('road-AB-5-cut-trace')
  const wall = { ...find('road-AB-2-cover'), id: 'obstruction', x: mid.x, y: mid.y }
  expect(() => checkRoadside({ ...g, props: [...g.props, wall] })).toThrow('近道')
})

test('運鉱道の曲がり角では木箱・石垣を道の外側へ寄せて同じ村案を保つ', () => {
  for (const seed of [13, 26]) {
    const land = generate(seed)
    expect(land.layoutSeed).toBeUndefined()
    const corner = land.props.filter((b) => b.id.startsWith('road-BC-7-'))
    expect(corner.some((b) => b.kind === 'crate')).toBe(true)
    expect(corner.some((b) => b.kind === 'stone')).toBe(true)
    for (const [x, y] of [
      [2218.413, 524.393],
      [2224, 530],
    ] as const)
      expect(blocked(land, at(x, y), 0.3)).toBe(false)
  }
}, 30000)

test('01B・16A　閉門のまま七街道を往復し、どの一本を抜いても全地域から他の五地域へ歩ける', () => {
  const open = connections(g)
  for (const { ends } of design.roads) {
    const key = ends.join('')
    expect(open).toContain(key)
    expect(open).toContain(ends.toReversed().join(''))
    expect(disconnected(open, key), key).toBeUndefined()
  }
})

test('16A　境界を閂で塞いだ街道は接続に数えず、二本目を抜くと村が孤立する', () => {
  const barrier = {
    ...g.props.find((b) => b.kind === 'door' && b.name === '城門')!,
    id: 'blocked',
    barred: true,
    open: false,
    ...at(420, 1024),
    w: 8,
    h: 0.1,
  }
  const open = connections({ ...g, props: [...g.props, barrier] })
  expect(open.size).toBe(12)
  expect(open.has('DA') || open.has('AD')).toBe(false)
  expect(disconnected(open)).toBeUndefined()
  expect(disconnected(open, 'DE')).toBeDefined()
})

test.runIf(process.env.OSR_ROADS === '1')(
  '16A　荷車を村から五つの街道で往復させて戻す',
  async () => {
    const { haul } = await import('./traffic')
    haul(g)
  },
  180000,
)

test.runIf(process.env.OSR_ROADS === '1')(
  '16A　七街道の境界を歩く死者が両側から越え、追跡を切って戻る',
  async () => {
    const { pursuit } = await import('./traffic')
    pursuit(g)
  },
  180000,
)

test.runIf(process.env.OSR_ROADS === '1')(
  '16A　街道の死者が見張る九つの道端で、往復の歩き方と捜索数を比べる',
  async () => {
    const { passBy } = await import('./traffic')
    passBy(g)
  },
  180000,
)
