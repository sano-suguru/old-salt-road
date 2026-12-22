import { parse } from '../src/save/check'
import { step } from '../src/game/simulation'
import { footing } from '../src/view/audio'
import { expect, it } from 'vitest'
import { valley518 } from './valleyFixture'
import { jobs, workshop } from '../e2e/works'
import { actions } from '../src/game/life'
import { machine } from '../src/view/mill'
import { raceway } from '../src/view/millrace'
import { Paint, iron } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { water } from '../src/world/terrain'
import { blocked, move } from '../src/world/space'

const camera = { x: 452, y: 482, angle: 30, k: 24, alpha: 0, low: false }

class Measure extends Paint {
  piston?: number
  blade?: number
  override rod(...args: Parameters<Paint['rod']>) {
    const [, , z, , v, rise, , color] = args
    if (color === iron && rise > 1) {
      expect(Math.hypot(v, rise)).toBeCloseTo(1.46)
      this.piston = z + rise
    }
    super.rod(...args)
  }
  override box(...args: Parameters<Paint['box']>) {
    const [, , z, w, , height] = args
    if (w < 0.1 && height > 1.5) this.blade = z + height
    super.box(...args)
  }
}

it('01C・20 林の取水口と落ち口は岸から製材所の土台へ。間の通りを塞がない', () => {
  const { g, b } = workshop(valley518(), jobs[0])
  const h = g.houses.find((house) => house.id === 'A-h0')!
  const p = new Paint()
  p.start(camera, 0)
  raceway(p, h)
  const ends: number[] = []
  for (let i = 0; i < p.count * 28; i += 28) {
    const x = p.data[i]!,
      y = p.data[i + 1]!
    if (x < h.x - h.w / 2) expect(p.data[i + 2]).toBeLessThan(0.03)
    if (p.data[i + 3] !== mat.water) continue
    expect(water(x, y, g.template, g.generatorVersion)).toBe('river')
    expect(p.data[i + 7]).toBeCloseTo(h.x - h.w / 2)
    ends.push(Math.sign(y - b.y))
    expect(footing(g, { x: 444, y: y + 0.35, floor: 0 })).toBe('wood')
    for (let u = x + 1; u < h.x - h.w / 2 - 0.45; u += 0.2)
      expect(blocked(g, { x: u, y: y + 0.35, floor: 0 })).toBe(false)
  }
  expect(ends).toEqual([-1, 1])
})

it('01C・20 止め木とごみを別に外し、軸と鋸を同じ腕で3往復させ、板3枚を受け取る', () => {
  const w = workshop(valley518(), jobs[0])
  const { g, b } = w
  delete b.stage
  const p = new Measure()
  function draw() {
    delete p.blade
    delete p.piston
    p.start(camera, g.tick / 30)
    machine(p, g, b)
    expect(p.piston).toBeDefined()
    expect(p.blade).toBeCloseTo(p.piston!)
    return p.count
  }
  const still = draw()
  actions(g, b)[0]!.start()
  w.advance(119)
  expect(b.stage).toBeUndefined()
  w.advance(120)
  expect(b.stage).toBe(1)
  const jam = draw()
  expect(jam).toBeLessThan(still)
  actions(g, b)[0]!.start()
  w.advance(239)
  expect(b.stage).toBe(1)
  w.advance(240)
  expect(b.stage).toBe(2)
  expect(draw()).toBeLessThan(jam)
  expect(g.notice).toContain('丸太')
  expect(w.heard).toHaveLength(0)
  w.start()
  const heights: number[] = []
  for (let t = 240; t < 300; t++) {
    w.advance(t)
    draw()
    heights.push(p.blade!)
  }
  expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.37)
  for (let i = 20; i < 60; i++) expect(heights[i]).toBeCloseTo(heights[i - 20]!)
  w.advance(989)
  expect(b.ready).toBeGreaterThan(g.time)
  w.advance(990)
  expect(b.ready).toBeLessThanOrEqual(g.time)
  expect(w.heard).toEqual(
    Array.from({ length: 13 }, (_, i) => ({ tick: 240 + i * 60, radius: 22 })),
  )
  expect(w.finish()).toBe(true)
})

it('20　鋸の中を通るときだけ切り取り、離れると作業台が戻る。台と足場は動かさない', () => {
  const { g, b } = workshop(valley518(), jobs[0])
  const p = new Paint()
  const draw = () => {
    p.start(camera, 0)
    machine(p, g, b)
    let z = -Infinity
    for (let i = 2; i < p.count * 28; i += 7) z = Math.max(z, p.data[i]!)
    return z
  }
  const table = draw()
  expect(table).toBeGreaterThan(2)
  const initialX = g.player.x
  const saved = JSON.stringify(b)
  expect(blocked(g, b)).toBe(false)
  move(g, g.player, b.x - g.player.x, 0)
  expect(g.player.x).toBeCloseTo(b.x)
  const low = draw()
  expect(low).toBeLessThan(1.5)
  expect(low).toBeGreaterThan(1)
  move(g, g.player, initialX - g.player.x, 0)
  expect(draw()).toBe(table)
  g.actors.push({
    id: 'r',
    name: '走る死者',
    items: [],
    angle: 0,
    hp: 50,
    home: b,
    x: b.x,
    y: b.y,
    floor: b.floor,
  })
  expect(draw()).toBe(low)
  g.actors[0]!.x += 3
  expect(draw()).toBe(table)
  expect(JSON.stringify(b)).toBe(saved)
})

it.each(['saw', 'mill'])('01C　%s 59 tick目に載せても運転音は60 tick間隔', (key) => {
  const w = workshop(valley518(), key === 'saw' ? jobs[0] : jobs[3])
  const radius = key === 'saw' ? 22 : 16
  w.advance(59)
  w.start()
  w.advance(118)
  const loaded = parse(JSON.stringify(w.g))
  const aim = loaded.props.find((p) => p.id === w.b.id)!
  const input = { x: 0, y: 0, aim, attack: false, guard: false, push: false, run: false }
  step(loaded, input)
  expect(
    loaded.noises.some((n) => n.name === aim.name && n.tick === 119 && n.radius === radius),
  ).toBe(true)
  w.advance(119)
  expect(loaded.time).toBe(w.g.time)
  expect(loaded.noises).toEqual(w.g.noises)
  w.advance(59 + w.duration)
  expect(w.heard.map((n) => n.tick)).toEqual(Array.from({ length: 13 }, (_, i) => 59 + i * 60))
  expect(w.heard.every((n) => n.radius === radius)).toBe(true)
  expect(w.finish()).toBe(true)
})
