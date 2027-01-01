import { describe, expect, it } from 'vitest'
import { Cave } from '../src/world/cave.ts'
import { cells, turf, type Hole } from '../src/world/turf.ts'
import { regions } from '../src/world/regions/index.ts'

const cell = 0.1
// 岩まで 0.3 m 以上空いた所だけを伝って、部屋から部屋へ行けるか。家具と戸は数えない。
function cut(cave: Cave) {
  const { chambers } = cave.plan,
    [first] = chambers,
    seen = new Set<string>(),
    queue: [number, number][] = [[Math.round(first!.x / cell), Math.round(first!.y / cell)]]
  for (let k = 0; k < queue.length; k++) {
    const [i, j] = queue[k]!
    for (const [a, b] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ] as const) {
      const key = `${a},${b}`
      if (seen.has(key) || cave.open(a * cell, b * cell) > -0.3) continue
      seen.add(key)
      queue.push([a, b])
    }
  }
  return chambers
    .filter((c) => !seen.has(`${Math.round(c.x / cell)},${Math.round(c.y / cell)}`))
    .map((c) => c.name)
}
describe('地下の形', () => {
  it('壁から離れた隣の通路も床に寄与し、同じ地点で水位だけが変わる', () => {
    const cave = new Cave(
      {
        id: 'pool',
        name: '水溜まり',
        region: 'mine',
        look: 'mine',
        wall: 'rock',
        floor: 'rock',
        chambers: [{ name: '岸', x: 0, y: 0, w: 4, d: 4, z: 4 }],
        galleries: [
          {
            path: [
              { x: -5, y: 3.5 },
              { x: 5, y: 3.5 },
            ],
            wide: 2,
            z0: -4,
            z1: -4,
            wall: 'timber',
          },
        ],
        water: [{ name: 'pool', x: 0, y: 2, r: 2, level: 5 }],
      },
      1,
    )
    expect(cave.open(0, 2)).toBe(0)
    expect(cave.room(0, 2)).toBe('岸')
    expect(cave.wallAt(0, 2)).toBe('rock')
    const near = 0.8 - 0.5
    expect(cave.height(0, 2)).toBe((4 * 0.8 - 4 * near) / (0.8 + near))
    expect(cave.water(0, 2, {})).toBe(5)
    expect(cave.water(0, 2, { pool: 0 })).toBe(0)
    expect(cave.open(0, 3.5)).toBe(-1)
    expect(cave.wallAt(0, 3.5)).toBe('timber')
    expect(cave.open(10, 10)).toBeGreaterThan(0)
    expect(Number.isFinite(cave.height(10, 10))).toBe(true)
  })
  it('壁の材が変わる境や斜めの部屋でも、全画素を調べた時と同じ地面になる', () => {
    const cave = new Cave(
      {
        id: 'walls',
        name: '地下',
        region: 'mine',
        look: 'mine',
        wall: 'rock',
        floor: 'earth',
        chambers: [
          { x: 0, y: 0, w: 2, d: 3, z: 1, turn: 0.3 },
          { x: 6, y: 7, w: 4, d: 1, z: 2, wall: 'block', round: true, turn: 0.8 },
        ],
        galleries: [
          {
            path: [
              { x: 1, y: 7 },
              { x: 7, y: 0 },
            ],
            wide: 1,
            z0: 1,
            z1: 2,
            wall: 'dirt',
          },
        ],
      },
      1,
    )
    let calls = 0
    const plot = (hole: Hole) => turf(undefined, 0, 0, () => cave.look, hole)
    const plain: Hole = {
      look: cave.look,
      tall: cave.tall,
      wall: cave.wall,
      wallAt: cave.wallAt,
      paint: cave.paint,
      open: cave.open,
    }
    const expected = plot(plain)
    const result = plot({
      ...plain,
      wallRange: cave.wallRange,
      open: (x, y) => {
        calls++
        return cave.open(x, y)
      },
    })
    expect(calls).toBeLessThan((cells + 2) ** 2)
    expect(result.tall).toBe(expected.tall)
    expect(Buffer.compare(result.data, expected.data)).toBe(0)
  })
  it('どの部屋も、体の幅で通れる通路でほかの部屋とつながっている', () => {
    const caves = regions.flatMap((r) => r.caves?.(1) ?? [])
    expect(caves.length).toBeGreaterThan(8)
    expect(caves.flatMap((p) => cut(new Cave(p, 1)).map((n) => `${p.id} ${n}`))).toEqual([])
  })
})
