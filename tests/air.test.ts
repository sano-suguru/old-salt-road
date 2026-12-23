import { expect, test } from 'vitest'
import { AirOrder, clearAir } from '../src/view/air'
import { Paint } from '../src/view/paint'
import { fire } from '../src/view/weather'
import { mat, palette, size } from '../src/view/palette'
import { start } from '../src/game/simulation'
import { valley518 } from './valleyFixture'

const camera = { x: 510, y: 1510, angle: 30, k: 24, low: false, alpha: 0 }

test('雨と火の間に入る煙と同じ深さの2粒を、回転中も共通の順で描く', () => {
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

test('戸の陰と切り取った天井の上では煙を消す', () => {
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

test('手の位置を動かしても松明は12コマ。芯の根元と光源は握りに追従', () => {
  const p = new Paint(),
    air = new Paint()
  p.air = air
  function sample(t: number, x: number) {
    p.start(camera, t)
    air.start(camera, t)
    fire(p, x, 4, 1.32, true, 'pine')
    expect(p.count).toBe(0)
    expect(air.count).toBe(1)
    expect(p.lamps[0]).toBeCloseTo(x)
    expect((air.data[14]! + air.data[21]!) / 2).toBeCloseTo(x, 5)
    // 芯の先にかぶさる。拡大しても根元の高さは変わらない。
    expect(air.data[16]).toBeGreaterThan(1.26)
    expect(air.data[16]).toBeLessThan(1.32)
    expect(air.data[3]).toBe(mat.wick)
    return [air.data[5], air.data[6]]
  }
  const phase = sample(0, 1.2)
  expect(sample(0.08, 8.1)).toEqual(phase)
  expect(sample(1 / 12, 8.1)).not.toEqual(phase)
})

test('石の目地から明るい縁までの五段、点滅軽減では光量を固定する', () => {
  const data = palette()
  const tones = new Set<number>()
  for (let i = 0; i < size * size; i++) tones.add(data[(mat.stone * size * size + i) * 4]!)
  expect([...tones].toSorted((a, b) => a - b)).toEqual([92, 133, 173, 214, 255])
  const p = new Paint()
  for (const flash of [true, false]) {
    const light = new Set<number>()
    for (let frame = 0; frame < 12; frame++) {
      p.start({ ...camera, flash }, frame / 12)
      fire(p, 2, 4, 1.32, true, 'pine')
      light.add(p.lamps[3]!)
    }
    expect(light.size).toBe(flash ? 12 : 1)
  }
})
