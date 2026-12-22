import { expect, it } from 'vitest'
import { Voices } from '../src/view/sound'

it('20D 余韻込みの八音を守り、混戦で新しい警告音に発音枠を譲る', () => {
  const voices = new Voices()
  const stopped: number[] = []
  const started: number[] = []
  function play(index: number, now: number, priority: number, level: number) {
    voices.play(now, priority, level, () => {
      started.push(index)
      return { until: now + 1, stop: () => stopped.push(index) }
    })
  }
  for (let i = 0; i < 8; i++) play(i, i / 30, i === 0 ? 2 : 0, i / 10)
  play(8, 0.28, 0, 0.1)
  expect(started).toHaveLength(8)
  play(9, 0.29, 2, 0.08)
  expect(stopped).toEqual([1])
  play(10, 0.3, 1, 0.08)
  expect(stopped).toEqual([1, 2])
  play(11, 1.01, 0, 0.02)
  expect(started).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11])
  voices.clear()
  expect(stopped).toEqual([1, 2, 3, 4, 5, 6, 7, 9, 10, 11])
  voices.clear()
  expect(stopped).toHaveLength(10)
})

it('20A　旋回しても余韻が終わった音や停止した音は動かさない', () => {
  const voices = new Voices()
  const heard: number[] = []
  voices.play(0, 2, 1, () => ({ until: 1, stop: () => {}, turn: (angle) => heard.push(angle) }))
  voices.turn(0.45, 210)
  voices.turn(1, 30)
  voices.play(1, 1, 0.5, () => ({ until: 2, stop: () => {}, turn: (angle) => heard.push(angle) }))
  voices.clear()
  voices.turn(1.1, 120)
  expect(heard).toEqual([210])
})
