import { expect, test } from 'vitest'
import { step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { altitude, scarp } from '../src/world/elevation'
import { centre } from '../src/world/terrain'
import { oldTrip, trips } from './oldtrips'

test.each(trips)('23・25　生成版%iの実際の帰宅記録を平地のまま読み戻す', (version) => {
  const text = oldTrip(version)
  const g = parse(text)
  expect(JSON.stringify(g) === text).toBe(true)
  expect(g.schemaVersion).toBe(1)
  expect(g.generatorVersion).toBe(version)
  expect(g.seed).toBe(518)
  expect(g.tick).toBe([83519, 83383, 84273, 826148][version - 7])
  expect(g.props.filter(scarp)).toHaveLength(0)
  expect(altitude(g, centre('B'))).toBe(0)
  expect(altitude(g, centre('C'))).toBe(0)
  expect(g.actors.filter((a) => !a.hp)).toHaveLength([17, 19, 18, 25][version - 7]!)
  const before = JSON.stringify(g.props)
  for (let i = 0; i < 4; i++)
    step(g, { x: 0, y: 0, aim: g.player, attack: false, guard: false, push: false, run: false })
  expect(JSON.stringify(g.props) === before).toBe(true)
  const saved = JSON.stringify(g)
  expect(JSON.stringify(parse(saved)) === saved).toBe(true)
})
