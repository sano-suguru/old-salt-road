import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { Land, tileSide } from '../src/world/land.ts'
import { places } from '../src/world/chart.ts'
import { kinds, soil } from '../src/world/soil.ts'
import { survey as makeSurvey, washes } from '../src/world/survey.ts'

// 高さと水面は、掛かる部品を升ごとに絞って計算する。絞り方を誤ると、升の境で段差ができる。
describe('地形の升', () => {
  const { land } = makeSurvey(1)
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

it('睡蓮は、どの水辺でも水面に浮いている', () => {
  const site = build(1)
  const lilies = site.items.filter((p) => p.part === 'lily'),
    off = lilies.filter((p) => Math.abs(site.survey.land.water(p.x, p.y) - p.z) > 0.05)
  expect(lilies.length).toBeGreaterThan(3)
  expect(off.map(({ x, y, z }) => ({ x, y, z }))).toEqual([])
})
// 花畑の土と砂が水の底で混じると、水の中に濃い境目が見える。
it('丘の池の底は、砂でそろっている', () => {
  const { land } = makeSurvey(1),
    w = new Float32Array(kinds),
    off: string[] = []
  let wet = 0
  for (let y = 836; y <= 852; y += 0.5)
    for (let x = 1142; x <= 1158; x += 0.5) {
      if (land.water(x, y) - land.height(x, y) < 0.05) continue
      wet++
      land.weigh(x, y, w)
      if (w.indexOf(Math.max(...w)) !== soil.sand) off.push(`${x},${y}`)
    }
  expect(wet).toBeGreaterThan(100)
  expect(off).toEqual([])
})
// 水面が隣で急に無くなると、切り口が半透明の三角に見える。
it('水面は、水門を除いて、低い地面の上で途切れない', { timeout: 300_000 }, () => {
  const { land } = makeSurvey(1),
    cuts = new Set<string>()
  for (let y = 20; y < 1000; y++)
    for (let x = 20; x < 1480; x++) {
      const w = land.water(x, y)
      if (w < -50 || w - land.height(x, y) < 0.15) continue
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const next = land.water(x + dx, y + dy),
          floor = land.height(x + dx, y + dy)
        const drop =
          next < -50 ? w - floor : Math.abs(w - next) > 0.25 && next - floor > 0.1 ? 1 : 0
        if (drop > 0.25 && Math.hypot(x - 790, y - 563) > 14) cuts.add(`${x},${y}`)
      }
    }
  expect([...cuts]).toEqual([])
})
it('水位が変わる時は、水面が動く所の地面だけを作り直す', () => {
  const survey = makeSurvey(1)
  expect(washes(survey, ['marsh'], 0, [740, 560, 748, 568])).toBe(true)
  expect(washes(survey, ['marsh'], 0, [428, 230, 436, 238])).toBe(false)
  expect(washes(survey, [], 0, [740, 560, 748, 568])).toBe(false)
})

it('升の端とその近くで、点から読んでも描画用に塗ってから読んでも高さと材が一致する', () => {
  const { land } = makeSurvey(1),
    weights = new Float32Array(kinds)
  const read = (x: number, y: number) => [land.height(x, y), land.water(x, y), land.soil(x, y)]
  for (const [x, y] of [
    [767.99, 575.99],
    [768, 576],
    [748.25, 567.5],
    [-0.1, 12],
  ] as const) {
    const before = read(x, y)
    expect(read(x, y)).toEqual(before)
    land.weigh(x, y, weights)
    expect(read(x, y)).toEqual(before)
  }
})

it('水位を変えると、先に読んだ点と後から読む点の両方に反映する', () => {
  const land = new Land([{ box: [0, 0, 32, 32], name: 'pond', water: () => 5.1 }])
  expect(land.water(1.49, 1)).toBe(Math.fround(5.1))
  land.levels.pond = 2.1
  land.refill()
  expect(land.water(1.49, 1)).toBe(Math.fround(2.1))
  expect(land.water(1.5, 1)).toBe(Math.fround(2.1))
  const tile = land.tile(0, 0)
  expect(tile.w.every((w) => w === Math.fround(2.1))).toBe(true)
  expect(tile.h.every(Number.isFinite)).toBe(true)
})
