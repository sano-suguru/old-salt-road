import { Motion, Budget } from '../src/view/motion'
import { expect, it } from 'vitest'
import { start } from '../src/game/simulation'
import { generate } from '../src/world/land'
import { compose } from '../src/view/scene'
import { feet } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { projection } from '../src/view/projection'

it('P03 地形の再描画は画角や切り取り、建具の変化時だけ', () => {
  const g = start(generate(73), 73, '従士')
  const camera = { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low: false }
  const builds: boolean[] = []
  const draw = compose((batch, opaque, _camera, _light, _fog, _lamps, _time, background) => {
    expect(batch.count).toBeGreaterThanOrEqual(opaque)
    expect(opaque).toBeGreaterThan(0)
    builds.push(!!background)
  })
  draw(g, camera)
  camera.x += 0.1
  draw(g, camera)
  const door = g.props.find((b) => b.kind === 'door' && b.x === 511 && b.y === 1505.5)!
  door.open = true
  draw(g, camera)
  draw(g, camera)
  camera.angle = 120
  draw(g, camera)
  camera.k = 24
  draw(g, camera)
  camera.x += 10
  draw(g, camera)
  expect(builds).toEqual([true, false, true, false, true, true, true])
})
it('P04 四方位・三倍率で足の基準点を一度だけ丸める', () => {
  const p = new Paint()
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      p.start({ x: 510, y: 1510, k, angle, alpha: 0, low: false }, 0)
      const at = feet(p, 510.123, 1510.382)
      const camera = projection(angle, k)
      const a = camera.project(at.x, at.y, 0)
      const b = camera.project(510.123, 1510.382, 0)
      expect(a.x).toBeCloseTo(Math.round(b.x), 6)
      expect(a.y).toBeCloseTo(Math.round(b.y), 6)
    }
})

it('移動の中間位置を読んでも確定した足元は動かず、階を跨がない', () => {
  const g = start(generate(82), 82, '工兵')
  const motion = new Motion()
  motion.capture(g)
  g.player.x += 0.1
  expect(motion.sample(g.player, 0.5).x).toBeCloseTo(510.05)
  expect(g.player.x).toBe(510.1)
  g.player.floor = -1
  expect(motion.sample(g.player, 0.5).x).toBe(510.1)
})
it('遅延時は2秒ごとに1段下げ、10秒安定したら1段だけ戻す', () => {
  const b = new Budget()
  for (let i = 0; i < 150; i++) b.measure(40)
  expect(b.level).toBe(3)
  for (let i = 0; i < 624; i++) b.measure(16)
  expect(b.level).toBe(3)
  b.measure(16)
  expect(b.level).toBe(2)
})
