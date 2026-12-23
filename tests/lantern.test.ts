import { expect, test } from 'vitest'
import { start } from './journey'
import { townLamp } from '../src/view/lantern'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { prop } from '../src/view/props'
import { weather } from '../src/view/weather'
import { valley518 } from './sharedValley'

function well() {
  const g = start(valley518(), 518, '従士')
  const b = g.props.find((v) => v.id === 'D-town-2')!
  const c = { x: b.x - 2, y: b.y + 3, k: 24, angle: 30, alpha: 0, low: false }
  Object.assign(g.player, { x: c.x, y: c.y })
  g.time = 23 * 3600
  return { g, b, c, p: new Paint() }
}

test('集落ごとに一つ。雨でも空の明るさとともに灯し、夜明けには消灯', () => {
  const { g, b, c, p } = well()
  expect(g.props.filter(townLamp)).toHaveLength(6)
  g.weather = '雨'
  for (const low of [false, true])
    for (const [hour, power] of [
      [6.5, 0],
      [14, 0],
      [18.5, 0],
      [19, 0.27],
      [19.5, 0.54],
      [23, 0.54],
      [29.5, 0.54],
      [30, 0.27],
      [30.5, 0],
    ] as const) {
      g.time = hour * 3600
      p.start({ ...c, low }, 0, g)
      prop(p, g, b, undefined, false)
      expect(p.used).toBe(power > 0 ? 1 : 0)
      expect(p.lamps[3]).toBeCloseTo(power)
      if (power > 0) expect(p.lamps[2]).toBeCloseTo(1.68)
    }
})

test('角板に透ける炎の縁だけ毎秒12コマ。点滅軽減で固定。外へ煙も火の粉も出さない', () => {
  const { g, b, c, p } = well()
  function draw(seconds: number, flash = true) {
    p.start({ ...c, flash }, seconds, g)
    prop(p, g, b, undefined, false)
    const colors = new Set<number>()
    for (let i = 0; i < p.count * 28; i += 28)
      if (p.data[i + 3] === mat.flame) colors.add(p.data[i + 4]!)
    expect(colors.size).toBe(5)
    expect(p.lamps[3]).toBeCloseTo(0.54)
    return p.data.slice(0, p.count * 28)
  }
  const first = draw(0)
  expect(draw(0.08)).toEqual(first)
  expect(draw(1 / 12)).not.toEqual(first)
  expect(draw(1)).toEqual(first)
  expect(draw(0.25, false)).toEqual(draw(0, false))
  g.weather = '晴れ'
  // 夜の冷えた息は、灯とは別の粒として口元に出る。
  g.player.hp = 0
  p.start(c, 0, g)
  weather(p, g, c, [], [b])
  expect(p.count).toBe(0)
  const open = { ...b, id: 'brazier' }
  weather(p, g, c, [], [open])
  expect(p.count).toBe(8)
  prop(p, g, open, undefined, false)
  // 屋外の篝火は、風で揺れても角灯より明るい。
  expect(p.lamps[3]).toBeGreaterThan(0.54)
})

test('柱に重なる主人公と攻撃者を隠さない。柱脚まで切り取っても灯りは動かない', () => {
  const { g, b, c, p } = well()
  for (const angle of [30, 120, 210, 300]) {
    p.start({ ...c, angle }, 0, g)
    const behind = { x: b.x - 1.2 * p.sin, y: b.y - 1.2 * p.cos, floor: 0 }
    for (const player of [true, false]) {
      p.start({ ...c, angle }, 0, g)
      Object.assign(g.player, player ? behind : { x: c.x, y: c.y })
      prop(p, g, b, undefined, false, false, undefined, player ? [] : [behind])
      expect(p.count).toBeGreaterThan(0)
      for (let i = 2; i < p.count * 28; i += 7) expect(p.data[i]).toBeLessThan(0.33)
      expect(Array.from(p.lamps.slice(0, 2))).toEqual([b.x, b.y])
      expect(p.lamps[3]).toBeCloseTo(0.54)
    }
  }
})
