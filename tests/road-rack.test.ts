import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { start, step } from '../src/game/simulation'
import { recipes, advanceFire, stack, work } from '../src/game/items'
import { accessible } from '../src/game/inventory'
import { type Game, type Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { Paint } from '../src/view/paint'
import { windbreak, roadside } from '../src/view/roadside'
import { at } from '../src/world/terrain'
import { discover } from '../src/world/travel'
import { addProp, barrier, blocked, gap } from '../src/world/space'

const rack = (g: Game) => g.props.find((b) => b.id === 'road-DA-6-rack')!
function camp() {
  const g = start(valley518(), 518, '工兵')
  const b = rack(g)
  // 倒木の北端。干し場の中心は風倒木の中、手前の縁はその外。
  Object.assign(g.player, at(b.x, b.y - 1), { wet: 80 })
  g.weather = '雨'
  const snag = g.props.find((p) => p.id === 'road-DA-6-cover')!
  expect(gap(b, snag)).toBe(0)
  expect(barrier(g, g.player, b, 'sight')).toBe(snag)
  return g
}
function run(g: Game, ticks: number) {
  const idle = { x: 0, y: 0, aim: g.spawn, guard: false, push: false, attack: false, run: false }
  for (let i = 0; i < ticks; i++) step(g, idle)
}
function choose(g: Game, title: string) {
  const b = rack(g)
  expect(reach(g)).toContain(b)
  const action = recipes(g, b).find((t) => t.name.startsWith(title))
  expect(action, g.notice).toBeDefined()
  action!.start()
}
test('01B・09A　風倒木の端で雨宿りして炉を使い、肉を干す途中で読み直す', () => {
  const g = camp(),
    p = g.player
  p.items.push(stack('dry', 'wood', 2), stack('hunt', 'raw', 2, g.time))
  if (!p.items.some((s) => s.item === 'flint')) p.items.push(stack('rock', 'flint'))
  choose(g, '炉に火を起こす')
  expect(work(g)?.left, g.notice).toBe(120)
  run(g, 120)
  choose(g, '焼き肉')
  run(g, 180)
  expect(p.items.find((s) => s.item === 'roast')?.count, g.notice).toBe(1)
  choose(g, '肉を干す')
  const h = rack(g)
  expect(h.stage).toBe(7200)
  run(g, 30)
  expect(h.stage).toBeCloseTo(7176)
  const loaded = parse(JSON.stringify(g))
  expect(rack(loaded)).toEqual(h)
  const ready = loaded.time + 7176
  advanceFire(loaded, ready - 0.8)
  expect(rack(loaded).items.length).toBe(0)
  loaded.time = ready
  advanceFire(loaded, ready)
  choose(loaded, '干し肉を取る')
  expect(loaded.player.items.find((s) => s.item === 'meat')?.count).toBe(1)
  expect(rack(loaded).items).toEqual([])
})
test('06A　干し場の手前が見えるときだけ地図に記し、セーブにも残す', () => {
  const g = camp(),
    b = rack(g)
  const look = (x: number, y: number) => {
    Object.assign(g.player, at(b.x + x, b.y + y))
    expect(blocked(g, g.player)).toBe(false)
    discover(g)
    return g.discoveries!.includes(b.id)
  }
  expect(look(1.1, 0.5)).toBe(false)
  g.weather = '霧'
  expect(look(0, -10.5)).toBe(false)
  expect(look(0, -1)).toBe(true)
  const saved = parse(JSON.stringify(g))
  expect(saved.discoveries).toContain(b.id)
})
test('09　暖は炉の縁から2m。倒木の反対側や、手前に壁を建てた後は届かない', () => {
  const g = camp(),
    b = rack(g),
    p = g.player
  b.fuel = g.time + 7200
  function check(x: number, y: number, hand: boolean, warm: boolean) {
    Object.assign(p, at(b.x + x, b.y + y))
    expect(blocked(g, p)).toBe(false)
    expect(accessible(g, b)).toBe(hand)
    expect(reach(g).includes(b)).toBe(hand)
    const wet = p.wet
    run(g, 1)
    expect(wet - p.wet > 40 / 4500).toBe(warm)
  }
  check(0, -1.89, true, true)
  check(0, -1.91, false, true)
  check(0, -2.39, false, true)
  check(0, -2.41, false, false)
  check(-1, 0, true, true)
  check(1.1, 0.5, false, false)
  const wall: Prop = {
    ...at(b.x, b.y - 0.65),
    id: 'partition',
    kind: 'wall',
    name: '木壁',
    w: 1,
    h: 0.22,
    hp: 60,
    items: [],
  }
  addProp(g, wall)
  check(0, -1.3, false, false)
})

test('01B　炉に掛けた肉が乾いたら色を変え、取り出した後は空の鉤に戻る', () => {
  const g = camp(),
    b = rack(g),
    p = new Paint()
  const snag = g.props.find((t) => t.id === 'road-DA-6-cover')!
  const camera = { x: b.x, y: b.y, k: 24, angle: 30, low: false, alpha: 0 }
  p.start(camera, 0)
  expect(windbreak(p, g, snag)).toBe(true)
  expect(p.count).toBeGreaterThan(0)
  const draw = () => {
    p.start(camera, 0)
    expect(roadside(p, b, false)).toBe(false)
    const data = p.data.slice(0, p.count * 28)
    expect(data.every(Number.isFinite)).toBe(true)
    return data
  }
  const empty = draw()
  b.stage = 7200
  const fresh = draw()
  expect(fresh.length).toBeGreaterThan(empty.length)
  b.stage = 1
  const nearly = draw()
  expect(nearly).not.toEqual(fresh)
  delete b.stage
  b.items.push(stack('cut', 'meat', 1, g.time))
  const dried = draw()
  expect(dried).not.toEqual(nearly)
  expect(dried.length).toBe(fresh.length)
  b.items = []
  expect(draw()).toEqual(empty)
})
