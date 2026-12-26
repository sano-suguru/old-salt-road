import { describe, expect, it } from 'vitest'
import { Cave } from '../src/world/cave.ts'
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
  it('どの部屋も、体の幅で通れる通路でほかの部屋とつながっている', () => {
    const caves = regions.flatMap((r) => r.caves?.(1) ?? [])
    expect(caves.length).toBeGreaterThan(8)
    expect(caves.flatMap((p) => cut(new Cave(p, 1)).map((n) => `${p.id} ${n}`))).toEqual([])
  })
})
