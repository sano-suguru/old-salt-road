import { expect, test } from 'vitest'
import { actions, harvestHint } from '../src/game/life'
import { start } from '../src/game/simulation'
import type { Game, Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { prop } from '../src/view/props'
import { Paint } from '../src/view/paint'
import { valley518 } from './valleyFixture'

const camera = { x: 508, y: 1518.84, angle: 30, k: 24, low: false, alpha: 0 }
const brush = new Paint()
function picture(g: Game, b: Prop, c = camera) {
  brush.start(c, g.tick / 30)
  prop(brush, g, b, undefined, false)
  const data = brush.data.slice(0, brush.count * 28)
  let peak = 0,
    gold = 0,
    green = 0
  for (let j = 0; j < data.length; j += 7) {
    const z = data[j + 2]!,
      color = data[j + 4]!,
      r = color >> 16,
      leaf = (color >> 8) & 255
    peak = Math.max(peak, z)
    if (z > 0.5 && r >= 209 && leaf >= 154 && r > leaf) gold++
    if (z > 0.11 && leaf > r) green++
  }
  return { peak, gold, green, data }
}
function farm() {
  const g = start(valley518(), 518, '工兵')
  g.player.x = camera.x
  g.player.y = camera.y
  const field = g.props.find((b) => b.id === 'D-town-32')!
  const wild = g.props.find((b) => b.kind === 'grain' && b.x === 507 && b.y === 1519)!
  const held = (kind: string) =>
    g.player.items.filter((i) => i.item === kind).reduce((n, i) => n + i.count, 0)
  const act = (p: Prop, action: string) => {
    const option = actions(g, p)[0]!
    expect(option.name).toContain(action)
    option.start()
  }
  return { g, field, wild, held, act }
}

test('09A　乾いた畝は何日経っても実らず、湿った時刻から48時間ちょうどで金色になる', () => {
  const { g, field, wild, act, held } = farm()
  const empty = picture(g, field)
  act(wild, '採る')
  act(field, '播く')
  const seed = picture(g, field)
  expect(field.stage).toBe(1)
  expect(seed.gold).toBe(0)
  expect(seed.green).toBe(0)
  expect(seed.data).not.toEqual(empty.data)
  const dry = { ...field }
  g.time += 3 * 86400
  expect(picture(g, field)).toEqual(seed)
  act(field, '水をやる')
  const wet = picture(g, field)
  expect(field.ready).toBe(g.time + 48 * 3600)
  expect(wet.gold).toBe(0)
  expect(wet.data).not.toEqual(seed.data)
  g.time += 24 * 3600
  const young = picture(g, field)
  expect(young.green).toBeGreaterThan(0)
  expect(young.gold).toBe(0)
  expect(young.peak).toBeGreaterThan(wet.peak)
  const restored = parse(JSON.stringify(g))
  expect(
    picture(
      restored,
      restored.props.find((b) => b.id === field.id)!,
    ),
  ).toEqual(young)
  g.time = field.ready! - 0.8
  expect(picture(g, field).gold).toBe(0)
  expect(harvestHint(g, field)).toBeDefined()
  g.time = field.ready!
  const ripe = picture(g, field)
  expect(ripe.peak).toBeGreaterThan(young.peak)
  expect(ripe.gold).toBeGreaterThan(0)
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      const c = { ...camera, angle, k, low: k === 12 }
      expect(picture(g, dry, c).gold).toBe(0)
      expect(picture(g, field, c).gold).toBeGreaterThan(0)
    }
  g.time += 7 * 86400
  expect(picture(g, field)).toEqual(ripe)
  const before = held('grain')
  act(field, '収穫')
  expect(held('grain') - before).toBe(4)
  expect(picture(g, field)).toEqual(empty)
})

test('09A　畦の六株は一粒ずつ採れ、24時間で復活。雨で播いた畑にはまだ穂がない', () => {
  const { g, field, wild, act, held } = farm()
  const stocks = g.props.filter((b) => b.kind === 'grain')
  expect(stocks).toHaveLength(6)
  const ripe = picture(g, wild)
  for (const b of stocks) expect(picture(g, b).gold).toBeGreaterThan(0)
  act(wild, '採る')
  expect(held('grain')).toBe(1)
  const cropped = picture(g, wild)
  expect(cropped.peak).toBeLessThan(0.31)
  expect(cropped.gold).toBe(0)
  g.weather = '雨'
  act(field, '播く')
  expect(field.stage).toBe(2)
  expect(field.ready).toBe(g.time + 48 * 3600)
  g.time = wild.ready! - 0.8
  expect(picture(g, wild).gold).toBe(0)
  g.time = wild.ready!
  expect(picture(g, wild)).toEqual(ripe)
  expect(picture(g, field).gold).toBe(0)
})
