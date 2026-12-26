import { expect, it } from 'vitest'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { hourWords } from '../src/ui/words.ts'
import { village } from './sim-arena.ts'

// 渡し場から村への最初の道。戦い方を覚える前に、続けて囲まれないようにする。
it('最初の道には、散らして置いた死者が、村に着くまで現れない', () => {
  const g = village()
  const path = curved(roads.find((r) => r.id === 'ferry-village')!.path, 6)
  const beside = g.site.seats.filter(
    (s) => s.id.includes('wild/') && path.some((q) => Math.hypot(s.x - q.x, s.y - q.y) < 21),
  )
  expect(beside.length).toBeGreaterThan(0)
  expect(beside.filter((s) => !s.when).map((s) => s.id)).toEqual([])
})

it('地図には、日暮れと夜明けまでの残りが出る', () => {
  expect(hourWords(17)).toBe('1日目の夕方前　日が落ちるまで、あと2時間ほど')
  expect(hourWords(19)).toMatch(/^1日目の夜　夜が明けるまで、あと11時間ほど/)
  expect(hourWords(28)).toMatch(/夜が明けるまで、あと2時間ほど/)
})
