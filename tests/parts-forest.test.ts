import { describe, expect, test } from 'vitest'
import { across, lost, near, reach, stage, unrouted, type Spot } from './parts-reach.ts'

const at = (x: number, y: number, z = 0): Spot => ({ x, y, z })
// 橋が付く縁から入る。下の地面へは落ちない高さに置く。
const hung: Record<string, Spot> = {
  hangA: at(-0.75, 3.3),
  hangB: at(3.15, 0),
  hangC: at(-4.1, 1.9),
  hangD: at(-3.35, 0.3),
}
describe('森の建物', () => {
  test.each(Object.entries(hung))('%s は橋の付く縁から、すべての部屋へ届く', (name, from) => {
    expect(lost(name, from, [], -8)).toEqual([])
    expect(unrouted(name, from, 0.35, -8)).toEqual([])
  })
  test('猟師小屋は縁側から、すべての部屋へ届く', () => {
    expect(lost('lodge', at(-0.3, 4.6))).toEqual([])
    expect(unrouted('lodge', at(-0.3, 4.6))).toEqual([])
  })
  test('吊り橋、吊り階段、吊り台、籠は端から端まで歩ける', () => {
    expect(across('hangBridge', at(-2.8, 0), at(2.8, 0))).toBe(true)
    expect(across('hangStair', at(-1.8, 0), at(1.7, 0, 2.95))).toBe(true)
    for (const [x, y] of [
      [1.4, 0],
      [-1.4, 0],
      [0, 1.4],
      [0, -1.4],
    ] as const)
      expect(across('hangPlatform', at(0, 0), at(x, y)), `${x},${y}`).toBe(true)
    expect(across('hangLift', at(0, 0.7), at(0, -0.3))).toBe(true)
  })
  test('髪のトンネルと根元の入口は通れ、編まれた髪は塞ぐ', () => {
    expect(across('hairTunnel', at(0, 1.8), at(0, -1.8), 0)).toBe(true)
    expect(near(reach(stage('rootStair'), at(0, 3)), at(0, -1.6), 0.3)).toBe(true)
    expect(near(reach(stage('hairGate'), at(0, 1.5), 2), at(0, -1.2), 0.3)).toBe(false)
  })
})
