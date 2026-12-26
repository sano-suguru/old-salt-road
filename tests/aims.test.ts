import { expect, it } from 'vitest'
import { aimsOf } from '../src/sim/data/aims.ts'
import { arena } from './sim-arena.ts'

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
