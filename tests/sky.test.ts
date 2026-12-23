import { it, expect } from 'vitest'
import { gust, windPhase, skyClock, interval } from '../src/game/sky'
import { restTime } from '../src/ui/rest'
it('風が立つのは天候を決める直前の5分間だけ。日をまたいでも境界がずれない', () => {
  for (const day of [0, 1, 30, 365]) {
    for (const hour of [4, 10, 16, 22]) {
      const t = day * 86400 + hour * 3600
      expect(windPhase(t - 300)).toBe(0)
      expect(windPhase(t - 150)).toBeCloseTo(0.5, 2)
      expect(gust(windPhase(t - 120))).toBeGreaterThan(0.8)
      expect(windPhase(t - 0.8)).toBeGreaterThan(0.99)
      expect(skyClock(t + 1e-5) % interval).toBe(0)
      expect(windPhase(t)).toBe(0)
      expect(windPhase(t + 1)).toBe(0)
    }
  }
})

it('休息中は起き方だけを示し、目が覚めたら消す', () => {
  expect(restTime(27000)).toBe('眠っている　動けば起きる')
  expect(restTime(1)).toBe('眠っている　動けば起きる')
  expect(restTime(0)).toBe('')
})
