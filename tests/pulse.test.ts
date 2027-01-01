import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import type { Thing } from '../src/render/stage.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { objects } from '../src/view/objects.ts'
import { layerOf, type Pulse } from '../src/world/pulse.ts'
import { pulses } from '../src/world/regions/pulses.ts'
import { partOf } from '../src/world/site.ts'
import { village } from './sim-arena.ts'

// 鼓動に合わせて動き続ける施設の部品。
let g: Game
beforeAll(() => {
  g = village('knight')
})
afterEach(() => vi.restoreAllMocks())
const shown = (p: Pulse, beat: number, tick = 0, away = 3) => {
  Object.assign(g.state.hero, { layer: layerOf(g.site, p), x: p.x + away, y: p.y, z: 0 })
  const out: Thing[] = []
  // 吊った家の下に本物の家が建つ所もあるので、外に立っている事にする。
  vi.spyOn(g.site, 'room').mockReturnValue(undefined)
  objects(g, out, () => true, tick, beat)
  return out.filter((t) => p.parts.includes(t.part) && Math.hypot(t.x - p.x, t.y - p.y) < 1)
}
it('動く部品は、どれも実在する形で、実在する層に置かれる', () => {
  for (const p of pulses) {
    for (const part of p.parts) expect(() => partOf(part), part).not.toThrow()
    expect(layerOf(g.site, p), p.parts[0]).toBeGreaterThanOrEqual(0)
    if (p.cave) expect(layerOf(g.site, p), p.cave).toBeGreaterThan(0)
  }
})
it('近くにいる間だけ出て、鼓動の弱い時と強い時で形か位置が変わる', () => {
  for (const p of pulses.filter((o) => !o.when)) {
    // 光が流れる物は、強さではなく、鼓動からの時間で変わる。
    const { last } = g.state.beat,
      lit = p.wait === undefined ? 0 : last + p.wait * rate,
      [low] = shown(p, 0, p.wait === undefined ? 0 : lit + 2 * rate),
      [high] = shown(p, 1, lit),
      name = p.parts[0]
    expect(low, name).toBeDefined()
    if (p.parts.length > 1 || p.swell || p.tilt || p.roll || p.lift || p.twist)
      expect(low, name).not.toEqual(high)
    expect(shown(p, 0, 0, (p.near ?? 40) + 1), name).toEqual([])
  }
})
it('吊った物は、揺れても吊り元が動かない', () => {
  const hung = pulses.filter((p) => p.hang && !p.when && p.z !== undefined)
  expect(hung.length).toBeGreaterThan(0)
  for (const p of hung)
    for (const tick of [0, 40, 90]) {
      const t = shown(p, p.late ? 1 : 0, tick)[0]!,
        [a, b] = [t.tilt ?? 0, t.roll ?? 0],
        [u, v] = [Math.sin(a) * Math.cos(b), Math.sin(b)]
      expect(t.x + p.hang! * (Math.cos(t.turn) * u + Math.sin(t.turn) * v)).toBeCloseTo(p.x, 5)
      expect(t.y + p.hang! * (Math.sin(t.turn) * u - Math.cos(t.turn) * v)).toBeCloseTo(p.y, 5)
      expect(t.z + p.hang! * Math.cos(a) * Math.cos(b)).toBeCloseTo(p.z! + (p.up ?? 0), 5)
    }
})
it('印の条件がある部品は、印が変わると出方が変わる', () => {
  const on = g.site.on
  for (const p of pulses.filter((o) => o.when)) {
    g.site.on = () => false
    const before = shown(p, 0).length
    g.site.on = (f) => p.when!.includes(f)
    expect(shown(p, 0).length, p.when).not.toBe(before)
  }
  g.site.on = on
})
it('血を汲むほど鐘は大きく揺れ、やがて風だけに戻る', () => {
  const p = pulses.find((o) => o.parts[0] === 'towerBell')!
  const tilt = (n: number, t: number) => {
    g.set('tapDrawn', n)
    return shown(p, 0, t)[0]!.tilt!
  }
  const quiet = tilt(1, 30)
  g.set('bellAt', 18)
  const second = tilt(2, 30)
  expect(second).toBeGreaterThan(quiet)
  expect(tilt(3, 30)).toBeGreaterThan(second)
  expect(tilt(4, 30)).toBeGreaterThan(tilt(3, 30))
  const settled = tilt(4, 300)
  g.set('bellAt', 0)
  expect(tilt(0, 300)).toBe(settled)
})
it('家の中では、外で動く物を出さない', () => {
  const p = pulses.find((o) => o.parts[0] === 'towerSac')!,
    h = g.state.hero
  const away = (o: { x: number; y: number }) => Math.hypot(o.x - p.x, o.y - p.y)
  const [room] = g.site.houses
    .flatMap((o) => (o.item.layer ? [] : o.rooms))
    .toSorted((a, b) => away({ x: a.cx, y: a.cy }) - away({ x: b.cx, y: b.cy }))
  Object.assign(h, { layer: 0, x: room!.cx, y: room!.cy, z: room!.z })
  expect(g.site.room(h)).toBeDefined()
  expect(away(h)).toBeLessThan(40)
  const out: Thing[] = []
  objects(g, out, () => true, 0, 1)
  expect(out.filter((t) => p.parts.includes(t.part))).toEqual([])
})
it('風に揺れるだけの物は描き直しを間引き、昇降機や門のように動く物は間引かない', () => {
  let hung = 0
  for (const p of pulses.filter((o) => !o.when)) {
    const [low] = shown(p, 0),
      [high] = shown(p, 1)
    if (!low?.sways) {
      // 揺れない物は、いつも毎コマ描く。
      if (!p.sway) expect(low?.sways, p.parts[0]).toBeUndefined()
      continue
    }
    hung++
    expect(high!.part).toBe(low.part)
    expect(Math.abs(high!.z - low.z), p.parts[0]).toBeLessThan(0.1)
  }
  expect(hung).toBeGreaterThan(3)
})
