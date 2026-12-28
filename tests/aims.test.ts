import { expect, it } from 'vitest'
import { aimsOf, voicesOf } from '../src/sim/data/aims.ts'
import { places } from '../src/world/chart.ts'
import { arena, village } from './sim-arena.ts'

const texts = (flags: Record<string, number>, stakes: string[] = []) => {
  const g = arena()
  Object.assign(g.state.flags, flags)
  g.state.stakes = stakes
  return Object.fromEntries(aimsOf(g).map((a) => [a.id, a.text]))
}
it('地図の手掛かりは、行った所と済ませた仕掛けで変わり、打った楔は出さない', () => {
  const far = texts({}),
    near = texts({ 'been/marsh': 1 })
  expect(Object.keys(far)).toEqual(['field', 'marsh', 'mine', 'fortress'])
  expect(far['marsh']).not.toContain('水門')
  expect(near['marsh']).toContain('水門')
  expect(near['mine']).toBe(far['mine'])
  expect(texts({ 'been/marsh': 1, marshLow: 1 })['marsh']).toContain('水が引くまで待つ')
  expect(texts({ 'been/marsh': 1, marshLow: 1, marshDry: 1 })['marsh']).toContain('戸口')
  expect(Object.keys(texts({}, ['marsh', 'mine']))).toEqual(['field', 'fortress'])
})
it('森の結び目は、話を知ってから地図に出て、ほどいた物から消える', () => {
  const g = arena()
  expect(voicesOf(g)).toBeUndefined()
  g.state.notes.push('gatelog')
  expect(voicesOf(g)!.text).toMatch(/3つ.*猟師.*木こり.*炭焼き/)
  g.set('knotFeller')
  expect(voicesOf(g)!.text).toMatch(/2つ.*猟師.*炭焼き/)
  expect(voicesOf(g)!.text).not.toContain('木こり')
  g.set('forestCalm')
  expect(voicesOf(g)).toBeUndefined()
})
// 地図は、右が東、下が南。
const way = (a: keyof typeof places, b: keyof typeof places) =>
  (Math.atan2(places[b].y - places[a].y, places[b].x - places[a].x) * 180) / Math.PI
it('まだ行っていない土地の手掛かりは、どこから見た方角かを書き、地図と合っている', () => {
  const far = texts({})
  expect(far['field']).toContain('五つ岩の村から南へ')
  expect(Math.abs(way('village', 'field') - 90)).toBeLessThan(22.5)
  expect(far['marsh']).toContain('五つ岩の村から南東へ')
  expect(Math.abs(way('village', 'marsh') - 45)).toBeLessThan(22.5)
  expect(far['mine']).toContain('沼の東')
  expect(Math.abs(way('marsh', 'mine'))).toBeLessThan(22.5)
  expect(far['fortress']).toContain('都の北東')
  expect(Math.abs(way('city', 'fortress') + 45)).toBeLessThan(22.5)
})
it('地下の座標は、地上の出入口のほぼ真下にある。地図は、そのまま現在地に使う', () => {
  for (const p of village().site.passages)
    if (!p.a.layer !== !p.b.layer)
      expect(Math.hypot(p.a.x - p.b.x, p.a.y - p.b.y), p.id).toBeLessThan(25)
})
