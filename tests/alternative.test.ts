import { expect, it } from 'vitest'
import { chooseLayout, InvalidLayout } from '../src/world/alternative'
import { generateWithSurvey } from '../src/world/land'
it('生成失敗は4案で打ち切り、検査した固定案を採用する', () => {
  const seeds: number[] = []
  const r = chooseLayout(54, (seed) => {
    seeds.push(seed)
    if (seeds.length <= 4) throw new InvalidLayout('出口がない')
    return generateWithSurvey(seed)
  })
  expect(r.rejected).toHaveLength(4)
  expect(seeds).toHaveLength(5)
  expect(new Set(seeds).size).toBe(5)
  expect(seeds[0]).toBe(54)
  expect(r.candidate).toBe(518)
  expect(r.result.land.layoutSeed).toBeUndefined()
  expect(r.result.lengths).toHaveLength(7)
})
const build = (candidate: number) => {
  if (candidate === 48) throw new InvalidLayout('倒木')
  return candidate
}
it('代替案も同じ種で再現し、検査以外の例外は呼び出し側へ返す', () => {
  const r = chooseLayout(48, build)
  expect(r).toEqual(chooseLayout(48, build))
  expect(r.rejected).toEqual(['案1　倒木'])
  expect(() =>
    chooseLayout(48, () => {
      throw new TypeError('計算失敗')
    }),
  ).toThrow(TypeError)
})
