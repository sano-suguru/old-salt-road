import { expect, it } from 'vitest'
import { stack } from '../src/game/catalog'
import { Occlusion } from '../src/view/lighting'
import { lampLimit, rays } from '../src/view/shaders'
import { Paint } from '../src/view/paint'
import { compose } from '../src/view/scene'
import { savedVillage } from './saveFixture'

it('窓板と閉戸は両面から灯りを止め、取り外した直後には通す', () => {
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
  // 色と届く距離（m）。
  const hues = new Float32Array([1, 1, 1, 7, 1, 1, 1, 7, 1, 1, 1, 7])
  const mask = new Occlusion()
  const at = (lamp: number, side: number) => mask.reach[(lamp * 4 + side) * rays + rays / 2]!
  mask.update(g, lights, hues, 3, true)
  // 遮るものがなければ 99、当たれば部材の手前の面までの距離が残る。
  expect(at(0, 0)).toBe(99)
  expect(at(0, 3)).toBeCloseTo(0.89, 5)
  expect(at(2, 2)).toBeCloseTo(0.89, 5)
  b.barred = true
  door.open = true
  mask.update(g, lights, hues, 3, true)
  expect(at(0, 0)).toBeCloseTo(0.89, 5)
  expect(at(1, 1)).toBeCloseTo(0.89, 5)
  expect(at(0, 3)).toBe(99)
  expect(at(2, 2)).toBe(99)
  b.hp = 0
  mask.update(g, lights, hues, 3, true)
  expect(at(0, 0)).toBe(99)
  expect(at(1, 1)).toBe(99)
})

it('灯りに近い方の壁を優先し、壁面に近付く手は向こう側を照らさない', () => {
  const g = savedVillage()
  const { x, y } = g.player
  g.props.push(
    { ...g.props[0]!, id: 'wall', kind: 'wall', x: x + 0.41, w: 0.22, h: 2 },
    { ...g.props[0]!, id: 'patch', kind: 'stone', name: '補修壁', x: x + 2, w: 0.25, h: 2 },
  )
  const p = new Paint()
  p.start({ x, y, k: 24, angle: 30, alpha: 0, low: false }, 0, g)
  p.lamp(x + 0.41, y, 1, 1, true)
  expect(p.lamps[0]).toBeLessThan(x + 0.3)
  const mask = new Occlusion()
  mask.update(g, p.lamps, p.hues, 1, true)
  expect(mask.reach[rays / 2]).toBeLessThan(0.3)
  mask.update(g, p.lamps, p.hues, 1, false)
  expect(mask.dirty).toBe(false)
  g.props[1]!.hp = 0
  mask.update(g, p.lamps, p.hues, 1, true)
  // 奥の補修壁までの距離。
  expect(mask.reach[rays / 2]).toBeCloseTo(x + 1.875 - p.lamps[0]!, 4)
})

it('部屋の近い灯りと手持ちを残す。補助灯の上限は登録順に依存しない', () => {
  const g = savedVillage()
  const { x, y } = g.player
  g.houses.push({ ...g.spawn, id: 'home', name: '農家', x: x - 3, w: 8, h: 7 })
  const p = new Paint()
  for (const reverse of [false, true]) {
    p.start({ x, y, k: 24, angle: 30, alpha: 0, low: true }, 0, g)
    const lamps = [12, 11, 10, 9, 6, -4, 2, -3, -1, 0]
    for (const d of reverse ? lamps.toReversed() : lamps) p.lamp(x + d, y, 1, 1, d === 0)
    expect(p.used).toBe(6)
    const kept = Array.from(
      p.lamps.filter((_, i) => i < 24 && i % 4 === 0),
      (v) => v - x,
    )
    // 部屋の外の灯りは、同じ距離でも壁越しの分だけ後に回す。
    expect(kept.toSorted((a, b) => a - b)).toEqual([-4, -3, -1, 0, 2, 6])
  }
})

it('松明の回転と移動で光は追従するが、地形を作り直さない', () => {
  const g = savedVillage()
  const { x, y } = g.player
  g.player.items = g.player.items.filter((i) => i.slot !== 'off')
  g.player.items.push({ ...stack('fire', 'torch'), slot: 'off', litUntil: g.time + 120 })
  const changes: boolean[] = [],
    frames: number[] = []
  const draw = compose(({ background, lamps }) => {
    changes.push(!!background)
    frames.push(lamps[0]!)
  })
  const c = { x, y, k: 24, angle: 30, alpha: 0, low: false }
  draw(g, c)
  g.player.angle = Math.PI
  g.tick += 15
  draw(g, c)
  c.x = g.player.x = x + 1
  g.tick += 15
  draw(g, c)
  expect(changes).toEqual([true, false, false])
  expect(new Set(frames).size).toBe(3)
})

it('灯りと視線の行を分け、灯りの上限まで同じ配列に収める', () => {
  expect(new Occlusion().reach.length).toBe(rays * 4 * (lampLimit + 1))
})

it('地下室の壁龕は奥まで照らし、裏の縁で光を止める', () => {
  const g = savedVillage()
  const { x, y } = g.player
  const wall = {
    ...g.props[0]!,
    id: 'x-cellar-1',
    kind: 'stone' as const,
    name: '石壁',
    x,
    y: y - 2,
    w: 8,
    h: 0.5,
    hp: 1,
  }
  g.props = [wall]
  const lights = new Float32Array([x, y, 1, 1]),
    hues = new Float32Array([1, 1, 1, 7])
  const mask = new Occlusion()
  const reach = () => Math.min(...mask.reach.subarray(0, 4 * rays))
  mask.update(g, lights, hues, 1, true)
  expect(reach()).toBeCloseTo(2.15, 2)
  // 壁の反対側からも、同じ厚みの奥で止める。
  wall.y = y + 2
  mask.update(g, lights, hues, 1, true)
  expect(reach()).toBeCloseTo(2.15, 2)
  wall.id = 'x-wall'
  mask.update(g, lights, hues, 1, true)
  expect(reach()).toBeCloseTo(1.75, 2)
})
