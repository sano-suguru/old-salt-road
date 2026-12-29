import { describe, expect, test } from 'vitest'
import { across, lost, near, reach, stage, unrouted, type Spot } from './parts-reach.ts'

const ground = (x: number, y: number): Spot => ({ x, y, z: 0 })
const homes: Record<string, Spot> = {
  shedA: ground(-0.75, 3.6),
  shedB: ground(0.9, 3.7),
  barracks: ground(-3.75, 4.4),
  sortHouse: ground(-1.2, 3.9),
  powderHouse: ground(3.4, 0),
}
describe('鉱山の建物', () => {
  test.each(Object.entries(homes))('%s はどの部屋と戸口へも歩いて届く', (name, from) => {
    expect(lost(name, from)).toEqual([])
    expect(unrouted(name, from)).toEqual([])
  })
  test('坑道の口は奥まで入れ、奥の壁で止まる', () => {
    const spots = reach(stage('minePortal'), ground(0, 2.5))
    expect(near(spots, ground(0, -1.8), 0.3)).toBe(true)
    expect(near(spots, ground(0, -2.7), 0.2)).toBe(false)
  })
  test('坑木の枠は通れ、倒れた支柱は幅 2.4 m の通路を塞ぐ', () => {
    for (const name of ['propFrame', 'propFrameWide'])
      expect(across(name, ground(-0.6, 1), ground(-0.6, -1), 0), name).toBe(true)
    const fallen = reach(stage('propFallen'), ground(0, 1.5), 1.2)
    expect(near(fallen, ground(0, -1.1), 0.3)).toBe(false)
  })
  test('足場は地面から台の端まで上がれ、橋へ続く', () => {
    const a = reach(stage('scaffoldA'), ground(-5.4, 0)),
      b = reach(stage('scaffoldB'), ground(3.6, 1.9))
    expect(near(a, { x: 1.6, y: 0, z: 2.4 }, 0.3)).toBe(true)
    expect(near(b, { x: 0.8, y: 0.6, z: 2.4 }, 0.3)).toBe(true)
    expect(near(b, { x: -0.4, y: -0.7, z: 4.7 }, 0.5), '見張り台').toBe(true)
    for (const part of ['scaffoldBridge', 'scaffoldRotten'])
      expect(across(part, { x: -2.3, y: 0, z: 2.4 }, { x: 2.3, y: 0, z: 2.4 })).toBe(true)
  })
  test('かごは手前から乗れ、櫓は手前から竪穴の縁まで寄れる', () => {
    const cage = reach(stage('liftCage'), ground(0, 2))
    expect(near(cage, { x: 0, y: -0.5, z: 0.1 }, 0.3)).toBe(true)
    expect(near(reach(stage('headframe'), ground(0, 3.4)), ground(0, 0.8), 0.3)).toBe(true)
  })
  test('梯子と桶の蓋へ登れる', () => {
    const shaft = reach(stage('ladderShaft'), ground(0, 1.6)),
      tank = reach(stage('bloodTank'), ground(-3, 0))
    expect(near(shaft, { x: 0, y: -0.9, z: 3 }, 0.3)).toBe(true)
    expect(near(tank, { x: -0.8, y: 0, z: 3.86 }, 0.3)).toBe(true)
  })
})
