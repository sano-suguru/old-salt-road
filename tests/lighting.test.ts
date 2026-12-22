import { expect, it } from 'vitest'
import { stack } from '../src/game/catalog'
import { Occlusion, rays } from '../src/view/lighting'
import { Paint } from '../src/view/paint'
import { compose } from '../src/view/scene'
import { savedVillage } from './saveFixture'

it('11B 窓板と閉戸は両面から灯りを止め、取り外した直後には通す', () => {
  const g = savedVillage()
  const { x, y } = g.player
  const b = {
    ...g.props[0]!,
    id: 'window',
    kind: 'window' as const,
    x: x + 1,
    w: 0.22,
    h: 1,
    barred: false,
  }
  const door = {
    ...g.props[0]!,
    id: 'door',
    kind: 'door' as const,
    y: y - 1,
    w: 1.4,
    h: 0.22,
    open: false,
  }
  g.props.push(b, door)
  const lights = new Float32Array([x, y, 1, 1, x + 2, y, 1, 1, x, y - 2, 1, 1])
  const mask = new Occlusion()
  const at = (lamp: number, side: number) => mask.reach[(lamp * 4 + side) * rays + rays / 2]
  mask.update(g, lights, 3, true)
  expect(at(0, 0)).toBe(255)
  expect(at(0, 3)).toBeLessThan(50)
  expect(at(2, 2)).toBeLessThan(50)
  b.barred = true
  door.open = true
  mask.update(g, lights, 3, true)
  expect(at(0, 0)).toBeLessThan(50)
  expect(at(1, 1)).toBeLessThan(50)
  expect(at(0, 3)).toBe(255)
  expect(at(2, 2)).toBe(255)
  b.hp = 0
  mask.update(g, lights, 3, true)
  expect(at(0, 0)).toBe(255)
  expect(at(1, 1)).toBe(255)
})

it('20 灯りに近い方の壁を優先し、壁面に近付く手は向こう側を照らさない', () => {
  const g = savedVillage()
  const { x, y } = g.player
  g.props.push(
    { ...g.props[0]!, id: 'wall', kind: 'wall', x: x + 0.41, w: 0.22, h: 2 },
    { ...g.props[0]!, id: 'patch', kind: 'stone', name: '補修壁', x: x + 2, w: 0.25, h: 2 },
  )
  const p = new Paint()
  p.start({ x, y, k: 16, angle: 30, alpha: 0, low: false }, 0, g)
  p.lamp(x + 0.41, y, 1, 1, true)
  expect(p.lamps[0]).toBeLessThan(x + 0.3)
  const mask = new Occlusion()
  mask.update(g, p.lamps, 1, true)
  expect(mask.reach[rays / 2]).toBeLessThan(10)
  mask.update(g, p.lamps, 1, false)
  expect(mask.dirty).toBe(false)
  g.props[1]!.hp = 0
  mask.update(g, p.lamps, 1, true)
  expect(mask.reach[rays / 2]).toBeGreaterThan(75)
  expect(mask.reach[rays / 2]).toBeLessThan(90)
})

it('22B 部屋の近い灯りと手持ちを残す。補助灯の上限は登録順に依存しない', () => {
  const g = savedVillage()
  const { x, y } = g.player
  g.houses.push({ ...g.spawn, id: 'home', name: '農家', x: x - 3, w: 8, h: 7 })
  const p = new Paint()
  for (const reverse of [false, true]) {
    p.start({ x, y, k: 16, angle: 30, alpha: 0, low: true }, 0, g)
    const lamps = [12, 10, 6, -4, 2, -3, -1, 0]
    for (const d of reverse ? lamps.toReversed() : lamps) p.lamp(x + d, y, 1, 1, d === 0)
    expect(p.used).toBe(3)
    expect(Array.from(p.lamps.filter((_, i) => i < 12 && i % 4 === 0))).toEqual([x - 3, x - 1, x])
  }
})

it('P03 松明の回転と移動で光は追従するが、地形を作り直さない', () => {
  const g = savedVillage()
  const { x, y } = g.player
  g.player.items = g.player.items.filter((i) => i.slot !== 'off')
  g.player.items.push({ ...stack('fire', 'torch'), slot: 'off', litUntil: g.time + 120 })
  const changes: boolean[] = [],
    frames: number[] = []
  const draw = compose((_batch, _opaque, _cam, _ambient, _fog, lights, _t, bg) => {
    changes.push(!!bg)
    frames.push(lights[0]!)
  })
  const c = { x, y, k: 16, angle: 30, alpha: 0, low: false }
  draw(g, c)
  g.player.angle = Math.PI
  draw(g, c)
  c.x = g.player.x = x + 1
  draw(g, c)
  expect(changes).toEqual([true, false, false])
  expect(new Set(frames).size).toBe(3)
})
