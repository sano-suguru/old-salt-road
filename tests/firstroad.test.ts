import { expect, it } from 'vitest'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { soil } from '../src/world/soil.ts'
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

it('案内のとおり、渡し場から村まで石畳が続き、道を見失うほど途切れない', () => {
  const { land } = village().site.survey
  const path = curved(roads.find((r) => r.id === 'ferry-village')!.path, 0.5)
  let bare = 0,
    worst = 0
  for (const [i, p] of path.entries()) {
    const q = path[Math.min(i + 1, path.length - 1)]!,
      o = path[Math.max(0, i - 1)]!,
      long = Math.hypot(q.x - o.x, q.y - o.y) || 1
    const stone = [-1, 0, 1].some(
      (s) =>
        land.soil(p.x - (s * (q.y - o.y)) / long, p.y + (s * (q.x - o.x)) / long) === soil.cobble,
    )
    bare = stone ? 0 : bare + long / 2
    worst = Math.max(worst, bare)
  }
  expect(worst).toBeLessThan(9)
})

it('地図には、日暮れと夜明けまでの残りが、時間の数字を使わずに出る', () => {
  expect(hourWords(30)).toBe('2日目の朝　日暮れはまだ遠い')
  expect(hourWords(13)).toBe('1日目の昼　日暮れまで、まだ間がある')
  expect(hourWords(17)).toBe('1日目の夕方前　日暮れが近い')
  expect(hourWords(18)).toBe('1日目の夕方　まもなく日が落ちる')
  expect(hourWords(19)).toBe('1日目の夜　夜明けはまだ遠い')
  expect(hourWords(24)).toBe('2日目の真夜中　夜明けまで、まだ間がある')
  expect(hourWords(27)).toBe('2日目の真夜中　夜明けが近い')
  expect(hourWords(29)).toBe('2日目の夜明け前　まもなく夜が明ける')
})
