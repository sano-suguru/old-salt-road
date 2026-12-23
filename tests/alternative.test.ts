import { expect, it } from 'vitest'
import { chooseLayout, InvalidLayout, surveyLayout } from '../src/world/alternative'
import { start } from './journey'
import { parse } from '../src/save/check'
import { inside } from '../src/world/space'
import { generateWithSurvey } from '../src/world/land'
import { generatorVersion } from '../src/world/version'
import { savedVillage } from './saveFixture'

it('生成失敗は4案で打ち切り、検査した固定案を採用する', () => {
  const seeds: number[] = []
  const r = surveyLayout(54, (seed) => {
    seeds.push(seed)
    if (seeds.length <= 4) throw new InvalidLayout('出口がない')
    const { land, lengths } = generateWithSurvey(seed)
    return { land, lengths }
  })
  expect(r.history.fallback).toBe(true)
  expect(r.history.rejected).toEqual([1, 2, 3, 4].map((i) => '案' + i + '　出口がない'))
  expect(seeds).toHaveLength(5)
  expect(new Set(seeds).size).toBe(5)
  expect(seeds[0]).toBe(54)
  expect(r.lengths).toHaveLength(7)
  const g = parse(JSON.stringify(start(r.land, 54, '従士')))
  expect(g.seed).toBe(54)
  expect(g.layoutSeed).toBe(518)
  expect(g.template).toBe(r.land.template)
  expect(g.repairs).toEqual([...r.history.rejected, '固定案を採用', ...r.history.repairs])
  for (const id of ['B-dead37', 'B-dead41']) {
    const actor = g.actors.find((a) => a.id === id)!
    const to = inside(g, actor)!
    expect(to.id).not.toBe('B-h12')
    expect(r.history.repairs).toContain(`予備室へ移動 ${id} B-h12から${to.id}`)
  }
  expect(r.history.repairs).toContain(
    '足場を補正 A-dead17 (448.18,476.34,-1)から(448.76,477.09,-1)',
  )
  const moved = g.actors.find((a) => a.id === 'A-dead17')!
  expect(moved.floor).toBe(-1)
  expect(moved.x).toBeCloseTo(448.76)
  expect(moved.y).toBeCloseTo(477.09)
})
const build = (candidate: number) => {
  if (candidate === 48) throw new InvalidLayout('倒木')
  return candidate
}
it('代替案も同じ種で再現し、検査以外の例外は呼び出し側へ返す', () => {
  const r = chooseLayout(48, build)
  expect(r).toEqual(chooseLayout(48, build))
  expect(r.rejected).toEqual(['案1　倒木'])
  const original = savedVillage()
  expect(parse(JSON.stringify(original)).repairs).toBeUndefined()
  const { land, history } = surveyLayout(48, (candidate) => {
    build(candidate)
    return { land: { ...original, seed: 48, repairs: ['被害が広がる通りを補正'] } }
  })
  const restored = parse(JSON.stringify(land))
  expect(restored.generatorVersion).toBe(generatorVersion)
  expect(restored.seed).toBe(48)
  expect(restored.layoutSeed).toBe(r.candidate)
  expect(restored.repairs).toEqual(['案1　倒木', '代替案を採用', '被害が広がる通りを補正'])
  expect(history).toEqual({
    rejected: r.rejected,
    fallback: false,
    repairs: ['被害が広がる通りを補正'],
  })
  expect(() =>
    chooseLayout(48, () => {
      throw new TypeError('計算失敗')
    }),
  ).toThrow(TypeError)
})
