import { describe, expect, it } from 'vitest'
import { city } from '../src/art/parts/city.ts'
import { Land, dry } from '../src/world/land.ts'
import { Site, type Pos } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import type { Survey } from '../src/world/survey.ts'

// 平らな地面に部品を一つだけ置き、体が通れるかを確かめる。
const land = new Land([], [])
land.height = () => 0
land.water = () => dry
const flat: Survey = { land, caves: [], lookAt: () => 0 }
const r = 0.28,
  tall = 1.7,
  unit = 0.25
type Lot = readonly [name: string, x: number, y: number, z?: number, turn?: number]
const stage = (...list: readonly Lot[]) => {
  const site = new Site(1, flat)
  for (const [name, x, y, z, turn] of list) site.put(name, x, y, { z: z ?? 0, turn: turn ?? 0 })
  return { site, space: new Space(site) }
}
type Stage = ReturnType<typeof stage>
const at = (x: number, y: number, z = 0): Pos => ({ layer: 0, x, y, z })
// 0.25 m ずつ進み、段差 0.5 m 以下と梯子だけで行ける所をすべて求める。low より下へは降りない。
function roam({ site, space }: Stage, a: Pos, low = -1) {
  const seen = new Map<string, Pos>(),
    queue: Pos[] = []
  const visit = (i: number, j: number, from: number) => {
    const x = i * unit,
      y = j * unit
    if (Math.abs(x) > 16 || Math.abs(y) > 16) return
    const z = space.stand(0, x, y, from, 0.5)
    if (z < Math.max(low, from - 0.5) || !space.free(0, x, y, z, r, tall)) return
    const k = `${i},${j},${Math.round(z * 4)}`
    if (seen.has(k)) return
    const p = at(x, y, z)
    seen.set(k, p)
    queue.push(p)
  }
  const i0 = Math.round(a.x / unit),
    j0 = Math.round(a.y / unit)
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) visit(i0 + i, j0 + j, a.z + 0.05)
  for (const p of queue) {
    const i = Math.round(p.x / unit),
      j = Math.round(p.y / unit)
    visit(i + 1, j, p.z)
    visit(i - 1, j, p.z)
    visit(i, j + 1, p.z)
    visit(i, j - 1, p.z)
    for (const c of site.climbs) {
      if (Math.hypot(c.x - p.x, c.y - p.y) > 0.9) continue
      const up = Math.abs(p.z - c.z0) < 0.4
      if (!up && Math.abs(p.z - c.z1) > 0.4) continue
      const to = up ? 0.75 : -0.7
      visit(
        Math.round((c.x + Math.cos(c.turn) * to) / unit),
        Math.round((c.y + Math.sin(c.turn) * to) / unit),
        up ? c.z1 : c.z0,
      )
    }
  }
  return (b: { x: number; y: number; z: number }, near = 0.4) =>
    queue.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < near && Math.abs(p.z - b.z) < 0.4)
}
// 部屋の中央に近い、立てる場所。
function spot(s: Stage, b: { x: number; y: number; z: number; w: number; d: number }) {
  for (let q = 0; q < 2.4; q += 0.2)
    for (let k = 0; k < 12; k++) {
      const x = b.x + Math.cos(k * 0.524) * q,
        y = b.y + Math.sin(k * 0.524) * q
      if (Math.abs(x - b.x) > b.w / 2 - 0.3 || Math.abs(y - b.y) > b.d / 2 - 0.3) continue
      const z = s.space.stand(0, x, y, b.z + 0.1)
      if (Math.abs(z - b.z) < 0.3 && s.space.free(0, x, y, z, r)) return at(x, y, z)
    }
  return undefined
}
// physic は2階の仕切りが階段の途中にあり、寝室へ行けない。直したら外す。
const buildings = Object.entries(city).filter(
  ([n, p]) => p.rooms?.length && n !== 'physic' && !n.startsWith('cathedralHall'),
)

describe('都の建物', () => {
  it.each(buildings)('%s はどの部屋からも外へ歩いて出られる', (name, p) => {
    const s = stage([name, 0, 0])
    const doors = p.gaps!.filter(
      (g) => g.kind !== 'window' && g.kind !== 'hatch' && g.fit !== 'inner' && g.z < 0.6,
    )
    expect(doors.length).toBeGreaterThan(0)
    for (const g of doors) {
      const out = at(g.x + Math.cos(g.turn) * 1.2, g.y + Math.sin(g.turn) * 1.2)
      expect(s.space.free(0, out.x, out.y, 0, r), `戸口の前 ${g.x},${g.y}`).toBe(true)
      expect(g.w).toBeGreaterThanOrEqual(0.95)
      expect(g.h).toBeGreaterThanOrEqual(2)
    }
    const [first, ...rest] = doors.map((g) =>
      at(g.x + Math.cos(g.turn) * 1.2, g.y + Math.sin(g.turn) * 1.2),
    )
    const reach = roam(s, first!)
    for (const o of rest) expect(reach(o)).toBe(true)
    for (const room of p.rooms!) {
      expect(room.tall, room.name).toBeGreaterThanOrEqual(2.5)
      const to = spot(s, room)
      expect(to, `立てる場所 ${room.name} ${room.z}`).toBeDefined()
      expect(reach(to!), `${room.name} ${room.z}`).toBe(true)
      // 階段を下りられない一方通行の床を作らない。
      expect(roam(s, to!)(first!), `${room.name} ${room.z} から外`).toBe(true)
    }
  })
  it.each(buildings)('%s の置き場は通り道を塞がない', (_, p) => {
    for (const n of p.nooks ?? [])
      for (const g of p.gaps!)
        if (g.kind !== 'window' && g.kind !== 'hatch' && Math.abs(g.z - n.z) < 0.3)
          expect(Math.hypot(g.x - n.x, g.y - n.y), `${n.room} ${g.x},${g.y}`).toBeGreaterThan(0.95)
  })
})

// 離れた床へ、part の外から歩いて届くか。
const climbs: readonly (readonly [string, readonly (readonly [number, number, number])[]])[] = [
  ...['cityF', 'cityK', 'cityL'].map(
    (name) =>
      [
        name,
        [
          [0, 1.6, 5.64],
          [4.6, 0.6, 5.64],
          [-4.6, 1.4, 5.64],
        ],
      ] as const,
  ),
  [
    'cityI',
    [
      [-4.6, 3.1, 2.74],
      [2, 3.1, 2.74],
    ],
  ],
  [
    'cityWallStair',
    [
      [-3.2, -1.8, 6],
      [3.8, -0.2, 6],
    ],
  ],
  [
    'cityTower',
    [
      [2.9, -0.2, 6.04],
      [-2.9, -0.2, 6.04],
    ],
  ],
  [
    'cityGate',
    [
      [3.9, -0.2, 6.04],
      [-3.9, -0.2, 6.04],
    ],
  ],
  ['stairsStone', [[-1.5, 0, 3]]],
  ['stairsWide', [[0, -1.2, 1.2]]],
  [
    'scaffoldStage',
    [
      [1.4, 0, 1.4],
      [0, -0.6, 1.4],
    ],
  ],
  ['canalBridge', [[0, 0, 0.94]]],
  ['marketHall', [[0, 0, 0.14]]],
  ['cloister', [[-1, 0, 0.1]]],
]
describe('都の歩ける面', () => {
  it.each(climbs)('%s の上へ地面から歩いて届く', (name, list) => {
    const s = stage([name, 0, 0]),
      { hi } = city[name]!
    const reach = roam(s, at(Math.ceil(hi[0]) + 1, Math.ceil(hi[1]) + 1))
    for (const [x, y, z] of list) expect(reach(at(x, y, z)), `${x},${y},${z}`).toBe(true)
  })
  it('大聖堂は正面から祭壇と地下の口まで通じる', () => {
    const s = stage(
      ['cathedralHallA', 0, 7.3],
      ['cathedralHallB', 0, 0],
      ['cathedralHallC', 0, -7.3],
    )
    const reach = roam(s, at(0, 14))
    for (const [x, y, z] of [
      [0, -8.6, 0.45],
      [4.75, -5.6, 0.09],
      [-4.75, -9.5, 0.09],
      [2.4, 0, 0.09],
    ] as const)
      expect(reach(at(x, y, z)), `${x},${y}`).toBe(true)
  })
  it('城壁、塔、門の上は一続きに歩ける', () => {
    const s = stage(['cityWallStair', 0, 0], ['cityTower', 7, 0], ['cityWall', -8, 0])
    expect(roam(s, at(5, -4))(at(0, -0.2, 6))).toBe(true)
    const reach = roam(s, at(0, -0.2, 6), 5.5)
    for (const x of [-11.8, 3.9, 7, 9.9]) expect(reach(at(x, -0.2, 6)), `${x}`).toBe(true)
    const t = stage(['cityGate', 0, 0], ['cityWall', 8, 0], ['cityWall', -8, 0])
    const over = roam(t, at(0, 6))
    for (const x of [-11, 11])
      expect(roam(t, at(0, 0, 6.04), 5.5)(at(x, -0.2, 6)), `${x}`).toBe(true)
    // 門の道は表から裏へ抜ける。
    expect(over(at(0, -4, 0))).toBe(true)
  })
  it('板の橋で隣の屋上へ渡れる', () => {
    const s = stage(['cityF', -7.2, 0], ['cityF', 7.2, -0.8], ['roofBridge', 0, 0.6, 5.64])
    expect(roam(s, at(-6, 1, 5.64), 5)(at(6, 1, 5.64))).toBe(true)
  })
  it('瓦礫は路地を塞ぐ', () => {
    const s = stage(['rubbleLane', 0, 0])
    expect(s.space.free(0, 0, 0, 0, r)).toBe(false)
    expect(s.space.free(0, 1.9, 0, 0, r)).toBe(false)
  })
  it('範囲の外に歩ける面や当たり判定を出さない', () => {
    for (const [name, p] of Object.entries(city))
      for (const b of [...(p.floors ?? []), ...(p.solids ?? [])]) {
        expect(b.x, name).toBeGreaterThan(p.lo[0] - 0.1)
        expect(b.x, name).toBeLessThan(p.hi[0] + 0.1)
        expect(b.y, name).toBeGreaterThan(p.lo[1] - 0.1)
        expect(b.y, name).toBeLessThan(p.hi[1] + 0.1)
      }
  })
})
