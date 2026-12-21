import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { valley518 } from './valleyFixture'
import { discover } from '../src/world/travel'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'

it('地図には目視できた石橋と鐘楼を残し、屋内の階段や地下の小鐘は記入しない', () => {
  const g = start(valley518(), 518, '従士')
  expect(g.discoveries).toContain(
    g.props.find((p) => p.kind === 'well' && p.x === 506 && p.y === 1509)!.id,
  )
  expect(g.discoveries).not.toContain('石橋')
  Object.assign(g.player, at(539, 1510))
  g.weather = '霧'
  discover(g)
  expect(g.discoveries).not.toContain('石橋')
  g.weather = '晴れ'
  discover(g)
  expect(g.discoveries).toContain('石橋')
  Object.assign(g.player, at(588, 1508))
  discover(g)
  expect(g.discoveries).toContain(g.houses.find((h) => h.name === '教会')!.id)
  expect(g.discoveries).not.toContain('D-tower')
  Object.assign(g.player, at(585, 1497))
  discover(g)
  expect(g.discoveries).toContain('D-tower')
  expect(g.discoveries).not.toContain('D-chime')
  expect(parse(JSON.stringify(g)).discoveries).toEqual(g.discoveries)
})

it('桟橋の発見は積み荷や敵の位置を記録しない', () => {
  const g = start(generate(3), 3, '弓兵')
  Object.assign(g.player, at(1554, 1613))
  discover(g)
  discover(g)
  expect(g.discoveries).toContain(g.props.find((p) => p.name === '桟橋' && p.x === 1554)!.id)
  expect(g.discoveries?.length).toBe(new Set(g.discoveries).size)
  expect(g.actors.some((a) => g.discoveries?.includes(a.id))).toBe(false)
  expect(g.props.some((p) => p.kind === 'boat' && g.discoveries?.includes(p.id))).toBe(false)
})
