import { expect, test } from 'vitest'
import { advanceAlarms, barking, flown } from '../src/game/alarms'
import type { Game } from '../src/game/model'
import { alarms } from '../src/world/alarms'
import { line } from '../src/world/line'
import { at } from '../src/world/terrain'
import { parse } from '../src/save/check'
import { start } from './journey'
import { valley518 } from './valleyFixture'

function near(name: string, d: number, state: Partial<Game['player']>) {
  const g = start(valley518(), 518, '従士')
  const b = g.props.find((p) => p.kind === 'alarm' && p.name === name)!
  g.props = [b]
  g.noises = []
  g.tick = 300
  Object.assign(g.player, at(b.x + d, b.y), { moving: true, crouch: false, running: false }, state)
  return { g, b }
}
const heard = (g: Game) => g.noises.map((n) => n.name)
function advance(g: Game, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    advanceAlarms(g)
    g.tick++
  }
}

test('カラスは走れば遠く、忍び足なら足元で飛び立ち、半日は戻らない', () => {
  for (const [d, state, flies] of [
    [6, { running: true }, true],
    [6, {}, false],
    [4, {}, true],
    [4, { crouch: true }, false],
    [1.8, { crouch: true }, true],
    [1.8, { moving: false }, false],
  ] as const) {
    const { g, b } = near('カラス', d, state)
    advance(g, 60)
    expect(heard(g), JSON.stringify([d, state])).toEqual(flies ? ['カラスが飛び立つ'] : [])
    expect(flown(g, b)).toBe(flies)
  }
  const { g, b } = near('カラス', 3, {})
  advance(g, 30)
  const restored = parse(JSON.stringify(g)).props.find((p) => p.id === b.id)!
  expect(flown(g, restored)).toBe(true)
  g.time += 7 * 3600
  g.noises = []
  advance(g, 30)
  expect(heard(g)).toEqual(['カラスが飛び立つ'])
})

test('割れた陶器は踏んだ時だけ鳴り、忍び足では小さい', () => {
  const loud = near('割れた陶器', 0.5, {}),
    soft = near('割れた陶器', 0.5, { crouch: true }),
    aside = near('割れた陶器', 1.2, {})
  for (const { g } of [loud, soft, aside]) advance(g, 40)
  expect(heard(loud.g)).toEqual(['陶器が割れる'])
  expect(heard(aside.g)).toEqual([])
  expect(soft.g.noises[0]!.radius).toBeLessThan(loud.g.noises[0]!.radius)
})

test('つながれた犬は人が離れるまで吠え続け、忍び足なら通り過ぎられる', () => {
  const quiet = near('つながれた犬', 4, { crouch: true })
  advance(quiet.g, 200)
  expect(heard(quiet.g)).toEqual([])
  // 眠っている人の気配では目を覚まさない。
  const still = near('つながれた犬', 4, { moving: false })
  advance(still.g, 200)
  expect(heard(still.g)).toEqual([])
  const { g, b } = near('つながれた犬', 4, {})
  advance(g, 200)
  expect(heard(g).length).toBeGreaterThan(1)
  expect(new Set(heard(g))).toEqual(new Set(['鎖を引く吠え声']))
  expect(barking(g, b)).toBe(true)
  expect(b.angle).toBeCloseTo(0)
  g.noises = []
  Object.assign(g.player, at(b.x + 12, b.y))
  g.time += 120
  advance(g, 200)
  expect(heard(g)).toEqual([])
  expect(barking(g, b)).toBe(false)
})

test('吠えている犬は、物陰でじっとしていれば静まり、見えていれば吠え続ける', () => {
  for (const hidden of [false, true]) {
    const { g, b } = near('つながれた犬', 4, {})
    advance(g, 100)
    expect(barking(g, b)).toBe(true)
    g.player.moving = false
    if (hidden)
      g.props = [
        ...g.props,
        {
          ...at(b.x + 2, b.y),
          id: 'screen',
          name: '木壁',
          kind: 'wall',
          w: 0.2,
          h: 4,
          hp: 60,
          items: [],
        },
      ]
    g.time += 60
    advance(g, 30)
    g.time += 60
    g.noises = []
    advance(g, 200)
    expect(barking(g, b), String(hidden)).toBe(!hidden)
    expect(heard(g).length > 0).toBe(!hidden)
  }
})

test('街道には音を立てる物、遺体、荷が続き、何もない区間が長く続かない', () => {
  const g = valley518()
  const kinds = new Set(g.props.filter((b) => b.kind === 'alarm').map((b) => b.name))
  expect([...kinds].toSorted()).toEqual([...alarms].toSorted())
  const finds = g.props.filter((b) => b.id.startsWith('find-'))
  expect(finds.length).toBeGreaterThan(100)
  for (const r of g.roads.filter((road) => road.points.length > 6)) {
    const path = line(r.points)
    if (path.length < 900) continue
    let empty = 0,
      longest = 0
    for (let m = 60; m < path.length - 60; m += 5) {
      const p = path.station(m).side()
      empty = g.props.some(
        (b) => !b.floor && b.kind !== 'tree' && Math.hypot(b.x - p.x, b.y - p.y) < 13,
      )
        ? 0
        : empty + 5
      longest = Math.max(longest, empty)
    }
    expect(longest, 'm').toBeLessThan(100)
  }
})
