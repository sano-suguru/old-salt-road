import { expect, test } from 'vitest'
import { start } from '../src/game/simulation'
import { fume } from '../src/view/ore'
import { mat } from '../src/view/palette'
import { Paint } from '../src/view/paint'
import { roadside } from '../src/view/roadside'
import { weather } from '../src/view/weather'
import { height } from '../src/world/elevation'
import { addProp } from '../src/world/space'
import { water } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

const g = start(valley518(), 518, '従士')
const [up, down] = g.props
  .filter((b) => b.id.startsWith('road-CF-2-cut-edge'))
  .toSorted((a, b) => a.y - b.y)
const camera = { x: 2380.52, y: 940.13, k: 16, angle: 30, alpha: 0, low: false }

test('01B 赤錆の浅瀬　上流の岸にだけ煙があり、四方位とも同じ割れ目から昇る', () => {
  const p = new Paint()
  const b = up!
  expect(height(b.x, b.y)).toBeGreaterThan(height(down!.x, down!.y))
  expect(water(camera.x, camera.y, g.template, g.generatorVersion)).toBe('ford')
  p.start(camera, 0)
  expect(roadside(p, b, false)).toBe(true)
  for (let j = 0; j < p.count * 28; j += 7) {
    const x = p.data[j]!,
      y = p.data[j + 1]!
    if (water(x, y, g.template, g.generatorVersion)) throw Error('浅瀬の上に岩')
    if (p.data[j + 2]! > 0.21) {
      expect(Math.abs(x - b.x)).toBeLessThanOrEqual(b.w / 2)
      expect(Math.abs(y - b.y)).toBeLessThanOrEqual(b.h / 2)
    }
  }
  for (const angle of [30, 120, 210, 300]) {
    const c = { ...camera, angle }
    p.start(c, 8)
    weather(p, g, c, [], [down!])
    expect(p.count).toBe(0)
    weather(p, g, c, [], [b])
    expect(p.count).toBeGreaterThan(5)
    expect(p.used).toBe(0)
    const d = p.data
    expect((d[0]! + d[7]!) / 2).toBeCloseTo(b.x, 3)
    expect((d[1]! + d[8]!) / 2).toBeCloseTo(b.y, 3)
    for (let j = 0; j < 28 * p.count; j += 28) expect(d[j + 3]).toBe(mat.smoke)
  }
})

test('20C・26B　煙は毎秒8コマ。雨では低く、風で流れ、枠外へ追従しない', () => {
  const p = new Paint()
  function plume(seconds: number, c = camera, budget = 128, time = g.time, sky = g.weather) {
    p.start(c, seconds)
    const world = { ...g, time, tick: Math.floor(seconds * 30), weather: sky }
    expect(fume(p, world, c, up!, budget)).toBe(p.count)
    return p.data.slice(0, p.count * 28)
  }
  const t = 8,
    still = plume(t)
  expect(still.length / 28).toBe(16)
  expect(plume(t + 0.124)).toEqual(still)
  expect(plume(t + 0.125)).not.toEqual(still)
  expect(plume(t)).toEqual(still)
  expect(plume(t, { ...camera, low: true })).toHaveLength(28 * 10)
  expect(plume(t, camera, 2)).toHaveLength(28 * 2)
  expect(plume(t, { ...camera, y: camera.y + 34, k: 24 })).toHaveLength(0)
  const wind = plume(t, camera, 128, 10 * 3600 - 150)
  expect(wind.at(-28)!).toBeGreaterThan(still.at(-28)!)
  expect(plume(t + 3 / 30, camera, 128, 10 * 3600 - 150 + 3 * 0.8)).toEqual(wind)
  expect(plume(t, camera, 128, g.time, '雨').at(-26)!).toBeLessThan(still.at(-26)!)
})

test('26B P06　風の予告の10秒間、30・60・120fpsの全コマで煙の時刻を合わせる', () => {
  const p = new Paint()
  const world = { ...g }
  const poses = new Map<number, Float32Array>()
  for (const fps of [30, 60, 120])
    for (let i = 0; i < fps * 10; i++) {
      const ticks = (i * 30) / fps
      world.tick = Math.floor(ticks)
      world.time = 10 * 3600 - 270 + world.tick * 0.8
      p.start(camera, ticks / 30)
      fume(p, world, camera, up!, 32)
      const frame = Math.floor((i * 8) / fps),
        saved = poses.get(frame)
      if (!saved) poses.set(frame, p.data.slice(0, p.count * 28))
      else if (saved.length !== p.count * 28 || !saved.every((v, j) => v === p.data[j]))
        throw Error('煙の時刻が異なる ' + [fps, i, frame])
    }
  expect(poses.size).toBe(80)
})

test('20C　上流の風下に立てた壁や屋根を煙が通り抜けない', () => {
  const p = new Paint()
  const b = up!
  const world = { ...g, props: g.props.slice() }
  const wall = { ...b, x: b.x + 1.2, w: 0.1, h: 10, id: 'barrier', kind: 'wall' as const }
  addProp(world, wall)
  p.start(camera, 8)
  expect(fume(p, world, camera, b, 32)).toBeGreaterThan(0)
  for (let j = 0; j < 28 * p.count; j += 28)
    expect((p.data[j]! + p.data[j + 7]!) / 2).toBeLessThan(wall.x)
  wall.hp = 0
  const roof = {
    ...b,
    name: '屋根',
    kind: 'roof' as const,
    id: 'roof',
    x: 2390.5,
    y: 929.5,
    w: 1,
    h: 1,
  }
  addProp(world, roof)
  p.start(camera, 8)
  const shortened = fume(p, world, camera, b, 32)
  expect(shortened).toBeGreaterThan(0)
  expect(shortened).toBeLessThan(16)
  // 風下の屋根を撤去。次は天井が画面外まで続く厳しい条件にする。
  roof.hp = 0
  addProp(world, { ...b, kind: 'roof', id: 'cover', w: 10, h: 10 })
  p.start(camera, 8)
  expect(fume(p, world, camera, b, 32)).toBeGreaterThan(0)
  for (let j = 0; j < 28 * p.count; j += 28) expect(p.data[j + 2]).toBeLessThan(2.625)
})
