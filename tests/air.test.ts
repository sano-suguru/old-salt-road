import { expect, test } from 'vitest'
import { AirOrder, clearAir } from '../src/view/air'
import { Paint } from '../src/view/paint'
import { fire } from '../src/view/weather'
import { mat } from '../src/view/palette'
import { start } from '../src/game/simulation'
import { valley518 } from './valleyFixture'

const camera = { x: 510, y: 1510, angle: 30, k: 16, low: false, alpha: 0 }

test('20B 雨と火の間に入る煙と同じ深さの2粒を、回転中も共通の順で描く', () => {
  const air = new Paint(),
    order = new AirOrder()
  for (const angle of [30, 120, 210, 300]) {
    air.start({ ...camera, angle }, 0)
    air.sprite(0, 0, 2, 1, 1, 2, mat.smoke)
    air.sprite(0, 0, 2, 1, 1, 3, mat.flame)
    air.sprite(air.sin * 3, air.cos * 3, 0, 1, 1, 4)
    air.sprite(0, 0, 1, 1, 1, 1, mat.flame)
    order.arrange(air)
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < 4; k++) expect(air.data[j * 28 + k * 7 + 4]).toBe(j + 1)
    }
  }
})

test('20C 戸の陰と切り取った天井の上では煙を消す', () => {
  const g = start(valley518(), 518, '従士')
  const door = g.props.find((b) => b.kind === 'door' && b.x === 511 && b.y === 1505.5)!
  const oven = { x: door.x, y: door.y - 0.6, floor: door.floor }
  door.hp = 50
  door.open = false
  expect(clearAir(g, oven, door.x, door.y + 0.5, 1)).toBe(false)
  door.open = true
  expect(clearAir(g, oven, door.x, door.y + 0.5, 1)).toBe(true)
  expect(clearAir(g, oven, oven.x, oven.y, 9)).toBe(false)
  expect(clearAir(g, oven, oven.x, oven.y, 1)).toBe(true)
})

test('20D 手の位置を動かしても松明は12コマ。芯の根元と光源は握りに追従', () => {
  const p = new Paint(),
    air = new Paint()
  p.air = air
  function sample(t: number, x: number) {
    p.start(camera, t)
    air.start(camera, t)
    fire(p, x, 4, 1.32, true, 'pine')
    expect(p.count).toBe(0)
    expect(air.count).toBe(6)
    expect(p.lamps[0]).toBeCloseTo(x)
    const dy = []
    for (let i = 0; i < 5 * 28; i += 28) {
      expect((air.data[i]! + air.data[i + 14]!) / 2).toBeCloseTo(x, 5)
      expect((air.data[i + 2]! + air.data[i + 16]!) / 2).toBeCloseTo(1.32, 5)
      dy.push(air.data[i + 9])
    }
    return dy
  }
  const phase = sample(0, 1.2)
  expect(sample(0.08, 8.1)).toEqual(phase)
  expect(sample(1 / 12, 8.1)).not.toEqual(phase)
})
