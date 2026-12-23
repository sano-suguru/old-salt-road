import { expect, it } from 'vitest'
import type { Actor, Game, Prop } from '../src/game/model'
import { start } from './journey'
import { barrier } from '../src/world/space'
import { lampLimit, rays } from '../src/view/shaders'
import { darkRange, dayRange, Vision } from '../src/view/vision'

const at = { x: 100, y: 100, floor: 0 }
function scene(hour = 13, props: Prop[] = []) {
  const a: Actor = {
    id: 'm1',
    name: '歩く死者',
    home: at,
    ...at,
    x: 104,
    hp: 50,
    items: [],
    angle: 0,
  }
  const g = start({ spawn: at, houses: [], props, roads: [], actors: [a] }, 1, '従士')
  g.time = hour * 3600
  g.player.angle = 0
  const vision = new Vision()
  const reach = new Float32Array(rays * 4 * (lampLimit + 1))
  let clock = 0
  const look = (seconds = 0.1, ajar = 0) => {
    clock += seconds
    vision.update(g, g.player, clock, reach, () => ajar)
  }
  look()
  return { g, a, vision, look }
}
const wall = (more: Partial<Prop> = {}): Prop => ({
  id: 'board',
  name: '板壁',
  kind: 'wall',
  hp: 40,
  items: [],
  floor: 0,
  w: 0.2,
  h: 6,
  x: 102,
  y: 100,
  ...more,
})
const around = (g: Game, vision: Vision, r: number) =>
  Array.from({ length: 360 }, (_, i) => {
    const t = (i * Math.PI) / 180
    return vision.sees(g, { x: at.x + r * Math.cos(t), y: at.y + r * Math.sin(t), floor: 0 })
  }).filter(Boolean).length

it('昼は前方およそ120度を14 m先まで、夜は5、6 m先まで見る。設定で広げられる', () => {
  const day = scene()
  expect(around(day.g, day.vision, 8)).toBeGreaterThan(115)
  expect(around(day.g, day.vision, 8)).toBeLessThan(126)
  const front = (v: ReturnType<typeof scene>, d: number) =>
    v.vision.sees(v.g, { x: at.x + d, y: at.y, floor: 0 })
  expect(dayRange).toBeGreaterThanOrEqual(14)
  expect([14, 15.5].map((d) => front(day, d))).toEqual([true, false])
  const night = scene(23)
  expect(darkRange).toBeLessThanOrEqual(6)
  expect([5, 7].map((d) => front(night, d))).toEqual([true, false])
  day.vision.sight.arc = 180
  expect(around(day.g, day.vision, 8)).toBeGreaterThan(175)
})

it('夜でも灯りの届く相手は遠くから見え、別の階の相手は見えない', () => {
  const { g, vision } = scene(23)
  const far = { x: at.x + 11, y: at.y, floor: 0 }
  expect(vision.sees(g, far)).toBe(false)
  vision.illuminate(new Float32Array([at.x + 12, at.y, 1, 1]), new Float32Array([1, 1, 1, 6]), 1)
  expect(vision.sees(g, far)).toBe(true)
  expect(vision.sees(g, { ...far, floor: -1 })).toBe(false)
})

it('壁と閉じた戸で遮り、開きかけの戸は隙間の側だけを通す', () => {
  const behind = { x: 105, y: 100, floor: 0 }
  expect(scene().vision.sees(scene().g, behind)).toBe(true)
  const blocked = scene(13, [wall()])
  expect(blocked.vision.sees(blocked.g, behind)).toBe(false)
  const door = scene(13, [
    wall({ id: 'door', name: '木戸', kind: 'door', h: 2 }),
    wall({ id: 'n', y: 97, h: 4 }),
    wall({ id: 's', y: 103, h: 4 }),
  ])
  const sees = (y: number) => door.vision.sees(door.g, { x: 103.5, y, floor: 0 })
  expect([99.2, 100, 100.8].map(sees)).toEqual([false, false, false])
  door.look(0.1, 0.45)
  expect([98.8, 101.2].map(sees)).toEqual([false, true])
  door.look(0.1, 1)
  expect([99.2, 100, 100.8].map(sees)).toEqual([true, true, true])
})

const across = (more: Partial<Prop>) => {
  const { g, vision } = scene(13, [wall({ w: 0.7, h: 1.5, ...more })])
  return [
    vision.sees(g, { x: 105, y: 100, floor: 0 }),
    barrier(g, g.player, g.actors[0]!, 'look') === undefined,
    // 棚の中身には手が届く。
    barrier(g, g.player, g.actors[0]!, 'sight') === undefined,
  ]
}

it('背の高い棚と織機の向こうは見えず、低い箱と寝台の向こうは見える', () => {
  expect(across({ kind: 'shelf', name: '食器棚' })).toEqual([false, false, true])
  expect(across({ kind: 'loom', name: '織機' })).toEqual([false, false, true])
  expect(across({ kind: 'crate', name: '木箱' })).toEqual([true, true, true])
  expect(across({ kind: 'bed', name: '寝具' })).toEqual([true, true, true])
})

it('相手は短い間に現れて消える。背後でも3 m以内なら気配だけを伝える', () => {
  const { g, a, vision, look } = scene()
  expect(vision.fade(g, a)).toBeLessThan(0.1)
  for (let i = 0; i < 4; i++) {
    look(0.05)
    vision.fade(g, a)
  }
  expect(vision.fade(g, a)).toBeGreaterThan(0.9)
  g.player.angle = Math.PI
  let steps = 0
  while (vision.fade(g, a) > 0 && steps < 60) {
    look(1 / 30)
    steps++
  }
  expect(steps).toBeGreaterThan(6)
  expect(steps).toBeLessThan(30)
  expect(vision.presence(a, 0)).toBe(false)
  a.x = 102.5
  expect(vision.presence(a, 0)).toBe(true)
  expect(vision.fade(g, a)).toBe(0)
})

it('見た場所を地形の記憶に残し、見ていない側と壁の裏は残さない', () => {
  const { vision, g, look } = scene(13, [wall()])
  const seen = (x: number, y: number) => {
    const i = Math.floor((x - vision.origin.x) * 2),
      j = Math.floor((y - vision.origin.y) * 2)
    return vision.memory[i + j * 128]!
  }
  expect(seen(101, 100)).toBeGreaterThan(200)
  expect(seen(113, 100)).toBe(0)
  // 初めに記録された足元の周囲より外。
  expect(seen(87, 100)).toBe(0)
  g.player.angle = Math.PI
  for (let i = 0; i < 12; i++) look()
  expect(seen(87.5, 100)).toBeGreaterThan(100)
  expect(seen(101, 100)).toBeGreaterThan(200)
})
