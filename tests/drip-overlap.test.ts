import { test, expect } from 'vitest'
import { valley518 } from './valleyFixture'
import { start, step } from '../src/game/simulation'
import { pos, type Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { outlet } from '../src/world/rain'
import { throughGrate } from '../src/world/grate'
import { reach, choices } from '../src/ui/interact'

function advance(g: Game) {
  step(g, { x: 0, y: 0, aim: g.player, run: false, guard: false, attack: false, push: false })
}
function rain() {
  const g = start(valley518(), 518, '工兵')
  g.weather = '雨'
  g.tick = 89
  g.time = 50471.2
  return g
}
const splashes = (g: Game) => g.noises.filter((n) => n.name === '落水')

test('落水と操作が同じ tick で起きた場合も、ロード後の軍馬は新しい音源へ向かう', () => {
  const g = rain()
  const b = g.props.find((o) => o.name === '町の雨樋')!
  Object.assign(g.player, { x: b.x, y: b.y + 0.6 })
  advance(g)
  expect(reach(g)).toContain(b)
  const others = splashes(g).filter((n) => n.x !== b.x)
  choices(g, b, () => {})
    .find((o) => o.name.includes('鎖を引いて'))!
    .start()
  expect(b.open).toBe(true)
  const tip = outlet(b)
  for (const run of [g, parse(JSON.stringify(g))]) {
    const horse = run.actors.find((o) => o.name === '首のない軍馬')!
    const target = Math.atan2(tip.y - horse.y, tip.x - horse.x)
    advance(run)
    expect(horse.angle).toBeCloseTo(target, 4)
    expect(splashes(run).filter((n) => n.x !== tip.x)).toEqual(others)
    expect(splashes(run).filter((n) => n.x === tip.x)).toEqual([
      { ...pos(tip), name: '落水', radius: 12, tick: 90 },
    ])
  }
})

test('教会で同じ tick に樋を何度動かしても、格子を抜けた音は最後の向きと合う', () => {
  const g = rain()
  const b = g.props.find((o) => o.name === '教会の雨樋')!
  Object.assign(g.player, { x: b.x, y: b.y + 0.6 })
  advance(g)
  expect(reach(g)).toContain(b)
  for (const move of ['鎖を引いて', '樋を戻す', '鎖を引いて']) {
    choices(g, b, () => {})
      .find((o) => o.name.includes(move))!
      .start()
    const n = { ...pos(outlet(b)), name: '落水', radius: 12, tick: g.tick }
    const echo = throughGrate(g, n)
    expect(splashes(g).filter((s) => Math.abs(s.x - b.x) < 20)).toEqual(echo ? [n, echo] : [n])
  }
})
