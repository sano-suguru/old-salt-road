import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { contacts } from '../src/game/contacts'
import { transfer } from '../src/game/inventory'
import type { Game } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { projectiles } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { blocked } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

const ridge = at(582, 1492)
const aim = at(580, ridge.y)
const direction = { x: 0, y: 0, aim, guard: false, run: false, push: false, attack: false }
const shafts = (g: Game) => g.props.filter((b) => b.shaft !== undefined)
function fire(g: Game, ticks: number) {
  for (let i = 0; i < ticks; i++) step(g, { ...direction, guard: true })
  step(g, { ...direction, guard: true, attack: true })
  expect(g.shots).toHaveLength(1)
}
function finish(g: Game) {
  for (let i = 0; i < 30 && g.shots.length; i++) step(g, direction)
  expect(g.shots).toHaveLength(0)
}
function field() {
  return start({ spawn: ridge, houses: [], props: [], actors: [], roads: [] }, 518, '弓兵')
}

for (const [weapon, ammo, draw, radius] of [
  ['bow', 'arrow', 17, 5],
  ['longbow', 'arrow', 38, 6],
  ['crossbow', 'bolt', 17, 8],
] as const)
  test(
    '07B・24A ' + weapon + 'で段丘から西へ射る。飛翔中と着弾後の再開を挟んで一つだけ拾える',
    () => {
      const g = weapon === 'bow' ? start(valley518(), 518, '弓兵') : field()
      Object.assign(g.player, ridge)
      if (weapon !== 'bow')
        g.player.items = [
          { ...stack('bag', 'bag'), slot: 'bag' },
          {
            ...stack('hand', weapon),
            slot: 'hand',
            ...(weapon === 'crossbow' ? { loaded: true } : {}),
          },
          ...(weapon === 'longbow' ? [stack('ammo', ammo)] : []),
        ]
      fire(g, draw)
      const saved = parse(JSON.stringify(g))
      finish(g)
      finish(saved)
      expect(shafts(saved)).toEqual(shafts(g))
      expect(saved.noises.filter((n) => n.tick === saved.tick)).toMatchObject([
        { name: '土への着弾', radius },
      ])
      expect(contacts(saved)).toHaveLength(0)
      expect(shafts(saved)).toMatchObject([
        { name: ammo === 'arrow' ? '矢' : '太矢', items: [{ item: ammo, count: 1 }], shaft: 0.13 },
      ])
      const restored = parse(JSON.stringify(saved))
      const bag = shafts(restored)[0]!
      expect(bag.pin).toBeUndefined()
      expect(bag.x).toBeCloseTo(ridge.x - (1.85 * 2) / 0.85, 8)
      expect(bag.y).toBeCloseTo(ridge.y)
      expect(blocked(restored, bag)).toBe(false)
      for (let n = 0; n < 48; n++) step(restored, { ...direction, x: -1 })
      expect(reach(restored)).toContain(bag)
      transfer(restored, bag.items[0]!.id, bag)
      expect(shafts(restored)).toHaveLength(0)
      expect(
        restored.player.items.filter((s) => s.item === ammo).reduce((n, s) => n + s.count, 0),
      ).toBe(weapon === 'bow' ? 6 : 1)
    },
  )

test('07B 上り坂に当たる矢は土に残り、土台の板と教会の敷石、石壁を区別する', () => {
  for (const surface of ['土', '板', '敷石', '石壁', '崩れた回廊'] as const) {
    const g = field()
    // 石壁は坂の始まりに立て、地面より先に矢が壁面に当たるようにする。
    const center = at(surface === '石壁' ? 580 : 580.5, 1492)
    if (surface === '板' || surface === '石壁')
      g.props.push({
        ...center,
        id: 'floor',
        kind: surface === '板' ? 'floor' : 'stone',
        name: surface,
        w: surface === '石壁' ? 0.2 : 1.5,
        h: 1.5,
        hp: 10,
        items: [],
      })
    if (surface === '敷石') g.houses.push({ ...center, id: 'church', name: '教会', w: 4, h: 4 })
    if (surface === '崩れた回廊')
      g.props.push({
        ...center,
        id: 'D-cloister',
        kind: 'roof',
        name: '回廊の屋根',
        w: 1.5,
        h: 1.5,
        hp: 0,
        items: [],
      })
    g.shots.push({ ...at(579, 1492), item: 'bow', dx: 1, dy: 0, z: 0.2, range: 12 })
    for (let i = 0; i < 3; i++) projectiles(g)
    const soft = surface === '土' || surface === '板'
    const material = surface === '土' ? '土' : surface === '板' ? '木' : '石'
    expect(
      g.noises.map((n) => n.name),
      surface,
    ).toEqual([material + 'への着弾'])
    expect(shafts(g), surface).toHaveLength(soft ? 1 : 0)
    if (surface === '石壁') expect(g.noises[0]!.x).toBeCloseTo(579.9)
    if (soft) expect(shafts(g)[0]!.x).toBeCloseTo(580 + 0.2 / 0.425)
    expect(contacts(g).map((h) => h.material)).toEqual(
      surface === '土' ? [] : surface === '板' ? ['wood'] : ['stone'],
    )
  }
})

test('07B 段丘から石橋へ届く太矢は砕け、下流側の川面に落ちれば手前の岸に残る', () => {
  for (const y of [1510, 1514]) {
    const g = field()
    const len = Math.hypot(9, 0.85)
    g.shots.push({
      ...at(582, y),
      item: 'crossbow',
      dx: -9 / len,
      dy: 0,
      dz: -0.85 / len,
      z: 1,
      range: 24,
    })
    for (let n = 0; n < 20; n++) projectiles(g)
    const hit = g.noises[0]!
    expect(water(hit.x, y)).toBe(y === 1510 ? 'bridge' : 'river')
    if (y === 1510) {
      expect(hit.name).toBe('石への着弾')
      expect(shafts(g)).toHaveLength(0)
    } else {
      expect(hit.name).toBe('着弾')
      expect(shafts(g)).toHaveLength(1)
      const bag = shafts(g)[0]!
      expect(bag.x).toBeGreaterThan(hit.x)
      expect(blocked(g, bag)).toBe(false)
      expect(blocked(g, at(bag.x - 0.1, y))).toBe(true)
    }
  }
})

test('07B 生成版10では段丘がなく、水平射の射程末端は保存後も変わらない', () => {
  const g = field()
  g.generatorVersion = 10
  fire(g, 17)
  const old = parse(JSON.stringify(g))
  finish(old)
  // 射程の終点は川の中。音は終点に、拾える矢は手前の岸に置く。
  expect(old.noises.find((n) => n.name === '着弾')).toMatchObject({ x: 564, y: 1492 })
  expect(shafts(old)).toMatchObject([{ x: 567.5, y: 1492 }])
  expect(blocked(old, shafts(old)[0]!)).toBe(false)
})
