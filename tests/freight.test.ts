import { expect, it } from 'vitest'
import { savedVillage } from './saveFixture'
import { stack } from '../src/game/catalog'
import { freight } from '../src/view/freight'
import { Paint } from '../src/view/paint'

class Capture extends Paint {
  rods: Parameters<Paint['rod']>[] = []
  boxes: Parameters<Paint['box']>[] = []
  ripples = 0
  override rod(...r: Parameters<Paint['rod']>) {
    this.rods.push(r)
  }
  override box(...b: Parameters<Paint['box']>) {
    this.boxes.push(b)
  }
  override ground() {
    this.ripples++
  }
}
function setup(kind: 'boat' | 'cart') {
  const game = savedVillage(),
    v = game.props[0]!
  v.kind = kind
  v.hp = 60
  v.stage = 1
  game.player.ride = v.id
  game.player.moving = true
  game.time = 7200
  game.weather = '雨'
  if (kind === 'cart') game.player.x -= 1.25
  function frame(t: number) {
    const p = new Capture()
    p.start({ ...game.player, angle: 30, k: 16, low: false, alpha: 0 }, t)
    const rider = freight(p, game, v, game.player)!
    return { p, rider }
  }
  return { game, v, frame }
}
it('10B 雨の夜にも操船者の両手が櫂をつかみ、停止時には曳き波が消える', () => {
  const { game, v, frame } = setup('boat')
  const before = structuredClone(v)
  for (const t of [0, 0.25, 0.5, 0.75]) {
    const { rider, p } = frame(t)
    expect(rider.z).toBeGreaterThan(0.2)
    expect(p.used).toBe(1)
    expect(p.ripples).toBeGreaterThan(0)
    for (const s of [-1, 1]) {
      const hand = [v.x - rider.u, v.y + s * rider.v, rider.z + 0.075 + rider.crouch * rider.h]
      expect(p.rods.some((r) => hand.every((q, i) => Math.abs(q - r[i]!) < 1e-6))).toBe(true)
    }
  }
  expect(frame(0).rider.u).toBeGreaterThan(frame(0.5).rider.u)
  expect(v).toEqual(before)
  game.player.moving = false
  expect(frame(0).p.ripples).toBe(0)
  expect(frame(0).rider.u).toBe(frame(0.5).rider.u)
})
it('荷物は漕ぎ手から離れた船首側に収め、昼間には灯りを消す', () => {
  const { game, v, frame } = setup('boat')
  game.weather = '晴れ'
  game.time = 43200
  v.items = []
  const n = frame(0).p.boxes.length
  v.items.push(stack('food', 'bread'))
  const { p } = frame(0)
  expect(p.used).toBe(0)
  const goods = p.boxes.slice(n)
  expect(goods.some(([x, , z, w]) => x - w / 2 > v.x + 0.36 && z > 0.4)).toBe(true)
})
it('荷車は経過時間で空転せず、後退で車輪が元の角度に戻る', () => {
  const { game, v, frame } = setup('cart')
  const first = frame(0)
  expect(first.p.rods).toEqual(frame(0.6).p.rods)
  v.x += 0.27
  game.player.x += 0.27
  const rolling = frame(1)
  expect(rolling.p.rods.map((r) => r[2])).not.toEqual(first.p.rods.map((r) => r[2]))
  v.x -= 0.27
  game.player.x -= 0.27
  expect(frame(2).p.rods).toEqual(first.p.rods)
  v.hp = 0
  expect(frame(2).p.rods.length).toBeLessThan(first.p.rods.length)
})
