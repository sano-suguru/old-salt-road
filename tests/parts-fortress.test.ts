import { describe, expect, it } from 'vitest'
import { fortress } from '../src/art/parts/fortress.ts'
import { yard, type Spot } from './footing.ts'

// 部品ごとの、歩き始める地面と、部屋のほかに届くべき所。
// rooms は、中央に床のない部屋で代わりに調べる所。skip は隣の部品からだけ入る部屋。
const goals: Record<
  string,
  { from: Spot; to?: readonly Spot[]; rooms?: Record<string, Spot>; skip?: readonly string[] }
> = {
  curtainWallBroken: { from: [0.4, 6, 0], to: [[0.4, -6, 0]] },
  curtainStair: { from: [-6, -2, 0], to: [[3.5, -1.8, 6]] },
  towerRound: {
    from: [0, 7, 0],
    to: [
      [3.6, 0, 6],
      [-3.6, 0, 6],
      [0, 4.4, 3],
      [0, -2.5, 9],
    ],
  },
  towerSquare: {
    from: [0.6, -6, 0],
    to: [
      [2.9, 0, 6],
      [-2.9, 0, 6],
    ],
  },
  gatehouse: {
    from: [0, -6, 0],
    to: [
      [0, 6, 0],
      [4.7, 0, 6],
      [-4.7, 0, 6],
    ],
  },
  keepA: {
    from: [0, 8, 0],
    rooms: { '2階の回廊': [3.6, 0, 3.2] },
    to: [
      [4.6, 1.5, 0],
      [-4.6, -1.5, 3.2],
    ],
  },
  keepB: { from: [1.4, 7, 0], skip: ['控えの間', '城主の部屋'] },
  keepC: { from: [-7, -0.2, 0], to: [[1, -1, 6.4]] },
  garrison: { from: [-2.9, 7, 0], to: [[6.4, -0.9, 0]] },
  chapelBone: { from: [0, 8, 0], to: [[0, -4, 0.3]] },
  stableFort: { from: [-1.2, 6, 0] },
  drawbridge: { from: [0, 5, 0], to: [[0, -4, 0]] },
  eyeDoor: { from: [0, 4, 0], to: [[0, -4, 0]] },
}
describe('城塞の部品', () => {
  for (const [name, part] of Object.entries(fortress)) {
    const goal = goals[name]
    if (part.rooms) it(`${name} は歩き始めの場所が決まっている`, () => expect(goal).toBeDefined())
    if (!goal) continue
    it(`${name} の部屋と通り道へ歩いて届く`, () => {
      const near = yard([part]).walk(goal.from)
      for (const r of part.rooms ?? [])
        if (!goal.skip?.includes(r.name))
          expect(near(goal.rooms?.[r.name] ?? [r.x, r.y, r.z]), r.name).toBeLessThan(1.3)
      for (const t of goal.to ?? []) expect(near(t), t.join()).toBeLessThan(0.4)
    })
  }
  for (const [name, part] of Object.entries(fortress))
    it(`${name} の寸法が決まりに収まる`, () => {
      for (const r of part.rooms ?? []) expect(r.tall, r.name).toBeGreaterThanOrEqual(2.5)
      for (const g of part.gaps ?? [])
        if (g.kind === 'door' || g.kind === 'gate') {
          expect(g.w).toBeGreaterThanOrEqual(0.95)
          expect(g.h).toBeGreaterThanOrEqual(2)
        }
      for (const n of part.nooks ?? [])
        for (const g of part.gaps ?? [])
          if (g.kind !== 'window' && Math.abs(g.z - n.z) < 0.6)
            expect(Math.hypot(g.x - n.x, g.y - n.y)).toBeGreaterThan(1.2)
    })
  it('本丸の三つの部品を続けて歩ける', () => {
    const near = yard([fortress.keepA!], [fortress.keepB!, 10, 0], [fortress.keepC!, -10, 0]).walk(
      [0, 8, 0],
      20,
    )
    for (const [part, x] of [
      ['keepB', 10],
      ['keepC', -10],
    ] as const)
      for (const r of fortress[part]!.rooms!)
        expect(near([r.x + x, r.y, r.z]), r.name).toBeLessThan(1.3)
    expect(near([-10, 0, 6.4])).toBeLessThan(0.4)
  })
  it('円い広間の床から張り出しへ上がれる', () => {
    const turn = Math.PI / 6
    const near = yard(
      [fortress.socketStair!],
      [fortress.socketLedge!, 0, 0, turn],
      [fortress.socketWall!, 0, 0, turn],
    ).walk([0, 0, 0], 14)
    expect(near([Math.cos(turn) * 10.1, Math.sin(turn) * 10.1, 3])).toBeLessThan(0.4)
  })
  it('城壁の上を角と塔へ続けて歩ける', () => {
    const near = yard(
      [fortress.curtainWall!],
      [fortress.curtainStair!],
      [fortress.curtainCorner!, 6, 0],
      [fortress.towerSquare!, -7.1, 0],
    ).walk([-6, -5, 0])
    expect(near([0, 0, 6])).toBeLessThan(0.4)
    expect(near([6, -1.5, 6])).toBeLessThan(0.4)
    expect(near([-6, 0.5, 6])).toBeLessThan(0.4)
  })
})
