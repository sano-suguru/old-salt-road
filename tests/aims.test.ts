import { expect, it } from 'vitest'
import { aims, aimsOf, cluesOf, markedStakes } from '../src/sim/data/aims.ts'
import { places } from '../src/world/chart.ts'
import { aimWord } from '../src/ui/words.ts'
import { arena, reload, village } from './sim-arena.ts'

const texts = (flags: Record<string, number>, stakes: string[] = []) => {
  const g = arena()
  Object.assign(g.state.flags, { stakesKnown: 1 }, flags)
  g.state.stakes = stakes
  return Object.fromEntries(aimsOf(g).map((a) => [a.id, a.text]))
}
it('地図の手掛かりは、行った所と済ませた仕掛けで変わり、打った楔は出さない', () => {
  const far = texts({}),
    near = texts({ 'been/marsh': 1 })
  expect(Object.keys(far)).toEqual(['field', 'marsh', 'mine', 'fortress'])
  expect(near['marsh']).toContain('息が続かない')
  expect(near['mine']).toBe(far['mine'])
  expect(texts({ 'been/marsh': 1, marshLow: 1 })['marsh']).toContain('水が引くまで待つ')
  expect(texts({ 'been/marsh': 1, marshLow: 1, marshDry: 1 })['marsh']).toContain('水が引いた')
  expect(Object.keys(texts({}, ['marsh', 'mine']))).toEqual(['field', 'fortress'])
})
it('話を聞く前は自分が打った楔だけを記し、残りの本数と各地の打数を分ける', () => {
  const g = arena()
  g.set('stroke/field', 4)
  g.set('been/field')
  const next = reload(g)
  expect(markedStakes(next)).toEqual(['field'])
  expect(aimsOf(next).map((a) => a.text)).toEqual([expect.stringMatching(/楔はあと一打。.*丘の頂/)])
  expect(aimWord(next.state)).not.toContain('残り4本')
  next.set('stroke/mine', 2)
  next.set('stakesKnown')
  expect(aimWord(next.state)).toContain('残り4本')
  const rows = aimsOf(next)
  expect(rows.find((a) => a.id === 'mine')!.text).toContain('楔はあと3打')
  expect(rows.find((a) => a.id === 'field')!.text).toContain('楔はあと一打')
  expect(rows.find((a) => a.id === 'marsh')!.text).not.toContain('あと')
  next.state.stakes.push('field')
  next.set('stroke/field', 0)
  expect(aimWord(next.state)).toContain('残り3本')
  expect(aimsOf(next).some((a) => a.id === 'field')).toBe(false)
})
it('地図の手掛かりは、仕掛けの動かし方と、楔までの道順を書かない', () => {
  for (const { name, steps } of Object.values(aims))
    for (const { text } of steps)
      expect(text, name).not.toMatch(/巻き上げ機|鏡|割れ目|戸口|戸は|回り込|抜けられ|入れば/)
})
it('森の結び目は、話を知ってから地図に出て、ほどいた物から消える', () => {
  const g = arena()
  expect(cluesOf(g)).toEqual([])
  g.state.notes.push('gatelog')
  expect(cluesOf(g)[0]!.text).toMatch(/3つ.*猟師.*木こり.*炭焼き/)
  g.set('knotFeller')
  expect(cluesOf(g)[0]!.text).toMatch(/2つ.*猟師.*炭焼き/)
  expect(cluesOf(g)[0]!.text).not.toContain('木こり')
  g.set('forestCalm')
  expect(cluesOf(g)).toEqual([])
})
it('花の丘は、手紙で知ってから地図に出て、奥を見た後は大槌の行方に変わる', () => {
  const g = arena(),
    text = () => cluesOf(g).map((c) => c.text)
  expect(text()).toEqual([])
  g.state.notes.push('elsa2')
  expect(text()[0]).toContain('沼の南東')
  expect(Math.abs(way('marsh', 'flower') - 45)).toBeLessThan(22.5)
  g.set('been/flower')
  expect(text()[0]).toContain('岩の隙間')
  g.set('cleft')
  expect(text()[0]).toMatch(/大槌.*森/)
  g.set('hammerTaken')
  expect(text()).toEqual([])
  g.set('flowerSpoilt')
  expect(text()[0]).toContain('枯れた')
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
