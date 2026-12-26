import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { tileSide } from '../src/world/land.ts'
import { places } from '../src/world/chart.ts'

// 高さと水面は、掛かる部品を升ごとに絞って計算する。絞り方を誤ると、升の境で段差ができる。
describe('地形の升', () => {
  const { land } = build(1).survey
  it('隣り合う升は、境で同じ高さと水面を持つ', () => {
    const odd: string[] = []
    for (const p of Object.values(places))
      for (let di = -2; di <= 2; di++)
        for (let dj = -2; dj <= 2; dj++) {
          const i = Math.floor(p.x / tileSide) + di,
            j = Math.floor(p.y / tileSide) + dj
          const own = land.tile(i, j),
            east = land.tile(i + 1, j),
            south = land.tile(i, j + 1)
          for (let k = 0, row = tileSide + 1; k <= tileSide; k++) {
            const pairs = [
              [k * row + tileSide, k * row, east],
              [tileSide * row + k, k, south],
            ] as const
            for (const [a, b, next] of pairs)
              if (own.h[a] !== next.h[b] || own.w[a] !== next.w[b]) odd.push(`${i},${j} ${k}`)
          }
        }
    expect(odd).toEqual([])
  })
})
