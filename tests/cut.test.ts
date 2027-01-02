import { describe, expect, it } from 'vitest'
import { hit } from '../src/art/bake.ts'
import {
  behind,
  cutaway,
  cutLimit,
  severed,
  blockers,
  footing,
  laid,
  poles,
  tighten,
} from '../src/render/cut.ts'
import { partOf } from '../src/world/site.ts'
import { village } from './sim-arena.ts'

const quarter = Math.PI / 6
describe('部屋の手前の壁と上の階を切る面', () => {
  const { site } = village()
  const two = site.houses.find(
    (h) => h.rooms.some((r) => r.z > h.item.z + 2) && h.rooms.some((r) => r.z < h.item.z + 1),
  )!
  const low = two.rooms.find((r) => r.z < two.item.z + 1)!,
    high = two.rooms.find((r) => r.z > two.item.z + 2)!
  it('下の部屋にいる時は、上の階の灯りを切り、同じ部屋の灯りを残す', () => {
    const { cut } = cutaway(low, quarter)
    expect(severed(cut, { x: high.cx, y: high.cy, z: high.z + 0.9 }, quarter)).toBe(true)
    expect(severed(cut, { x: low.cx, y: low.cy, z: low.z + 0.9 }, quarter)).toBe(false)
  })
  it('体の周りだけ手前へ寄せて切っても、奥の壁は抜かない', () => {
    const { cut, back } = cutaway(high, quarter)
    // 部屋の奥の隅で、手前の壁から離れた所に立つ。
    const [nx, ny] = [cut.nearA[0] + cut.nearB[0], cut.nearA[1] + cut.nearB[1]],
      x = high.cx + nx * 1,
      y = high.cy + ny * 1,
      hero = { x, y, z: high.z }
    const close = {
      ...cut,
      nearA: tighten(cut.nearA, hero, undefined),
      nearB: tighten(cut.nearB, hero, undefined),
      farA: back[0],
      farB: back[1],
    }
    // 手前の横にずれた所の、奥の壁の面。
    const side = { x: high.cx - cut.nearA[0], y: high.cy - cut.nearA[1] },
      k = back[1][2] - back[1][0] * side.x - back[1][1] * side.y + 0.2
    const wall = { x: side.x + back[1][0] * k, y: side.y + back[1][1] * k, z: high.z + 1.6 }
    expect(severed(close, wall, quarter)).toBe(false)
    expect(severed({ ...close, farA: cut.farA, farB: cut.farB }, wall, quarter)).toBe(true)
  })
  it('家を隠さない外の炎は残し、家の前に重なる物は切る', () => {
    const { cut } = cutaway(low, quarter),
      away = (m: number, z: number) => ({
        x: low.cx + Math.sin(quarter) * m,
        y: low.cy + Math.cos(quarter) * m,
        z: low.z + z,
      })
    expect(severed(cut, away(14, 1.3), quarter)).toBe(false)
    expect(severed(cut, away(8, 6), quarter)).toBe(true)
  })
  it('奥の壁の外へ出たら部屋の中を見せず、戸口と手前の壁の外では見せ続ける', () => {
    const { turn } = low.house.item,
      at = (u: number, v: number) => ({
        x: low.cx + u * Math.cos(turn) - v * Math.sin(turn),
        y: low.cy + u * Math.sin(turn) + v * Math.cos(turn),
      })
    for (const [u, v] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const out = (far: number) => at(u * (low.w / 2 + far), v * (low.d / 2 + far)),
        p = out(0.8),
        near = (p.x - low.cx) * Math.sin(quarter) + (p.y - low.cy) * Math.cos(quarter) > 0
      expect(behind(low, out(-0.5), quarter)).toBe(false)
      expect(behind(low, out(0.2), quarter)).toBe(false)
      expect(behind(low, p, quarter)).toBe(!near)
    }
  })
  it('狭くて高い部屋では、上るほど切る高さが上がり、天井は越えない', () => {
    const tower = { ...low, w: 4, d: 4, tall: 8 }
    const ceil = (z: number) => cutaway(tower, quarter, low.z + z).cut.ceil - low.z
    expect(ceil(0)).toBeLessThan(2.2)
    for (const z of [0.5, 2, 4]) {
      expect(ceil(z)).toBeGreaterThan(z + 1.9)
      expect(ceil(z)).toBeLessThan(z + 3)
    }
    expect(ceil(7.5)).toBeCloseTo(7.76)
    expect(cutaway(low, quarter, low.z + 1).cut.ceil).toBeCloseTo(low.z + low.tall - 0.24)
  })
})

it('街灯は空でも満ちても柱を薄く残し、建物や幅のある物には適用しない', () => {
  for (const part of ['lampBlood', 'lampEmpty', 'lampOld', 'lampOldEmpty'])
    expect(poles([{ part, size: 1 }])).toBe(true)
  expect(poles([{ part: 'lampBlood', size: 2 }])).toBe(false)
  for (const part of ['bloodTower', 'barrel', 'ladder'])
    expect(poles([{ part, size: 1 }])).toBe(false)
})

it('建物の端と街灯が重なる瞬間だけ街灯全体を消さない', () => {
  const lamp = { part: 'lampBlood', size: 1 }
  const shop = { part: 'physic', size: 1 }
  expect(poles([])).toBe(false)
  expect(blockers([shop, lamp])).toEqual([shop])
  expect(blockers([lamp, shop])).toEqual([shop])
  expect(blockers([lamp, lamp])).toEqual([lamp, lamp])
  expect(poles(blockers([lamp]))).toBe(true)
})

it('天幕を抜いても、中の地面に置いた荷と寝具は残し、背の高い物と上に載る物は一緒に外す', () => {
  const tent = { z: 6 }
  for (const part of ['travelPack', 'bedroll', 'bundle'])
    expect(laid({ part, size: 1, z: 6.1 }, tent)).toBe(true)
  expect(laid({ part: 'travelPack', size: 1, z: 7.2 }, tent)).toBe(false)
  for (const part of ['barrel', 'brazier']) expect(laid({ part, size: 1, z: 6 }, tent)).toBe(false)
})

it('砲座や攻城塔の脚が主人公と敵の間にあっても、奥の人の手前まで抜く', () => {
  for (const part of ['siegeStand', 'gunPit', 'fieldKitchen']) {
    const items = [{ part: 'barrel' }, { part }]
    for (const side of [1, -1]) {
      const h = { x: 0, y: side, z: 10 },
        f = { x: 0, y: -side, z: 10, tall: 0.3 }
      const cut = cutLimit(items, h, f, 0, 1)
      expect(cut.front).toBe(-1)
      expect(cut.low).toBeLessThan(f.z + f.tall)
      expect(cutLimit(items, h, undefined, 0, 1)).toEqual({ front: side, low: 10.7 })
      expect(cutLimit([{ part: 'barrel' }], h, f, 0, 1)).toEqual({ front: 1, low: 10.7 })
    }
  }
})
it('風よけの破れと砲架の両脇の通れない隙間にも、足元に横木と土嚢が残る', () => {
  for (const [name, x, y, z] of [
    ['fieldKitchen', 1.1, -1.14, 0.2],
    ['gunPit', -0.6, 1.12, 0.08],
    ['gunPit', 0.6, 1.12, 0.08],
  ] as const) {
    partOf(name).form(x, y, z)
    expect(hit.d, `${name}（${x}, ${y}）`).toBeLessThan(0)
  }
})

it('島中で足元を残す道具は、ぶつかる場所ごとに膝下まで形がある', () => {
  const parts = new Set(
    village()
      .site.items.filter(footing)
      .map((i) => i.part),
  )
  for (const name of ['gunPit', 'fieldKitchen', 'siegeStand']) expect(parts.has(name)).toBe(true)
  for (const name of ['rockBig', 'lampBlood', 'physic']) expect(parts.has(name)).toBe(false)
  for (const name of parts) {
    const { solids, form } = partOf(name)
    for (const b of solids!) {
      if (b.z0 >= 0.7 || b.z1 <= 0.2) continue
      const c = Math.cos(b.turn ?? 0),
        s = Math.sin(b.turn ?? 0)
      const visible = () => {
        for (let i = -4; i <= 4; i++)
          for (let j = -4; j <= 4; j++) {
            const x = (b.w * i) / 8,
              y = (b.d * j) / 8
            for (let z = 0.1; z < 0.7; z += 0.06) {
              form(b.x + x * c - y * s, b.y + x * s + y * c, z)
              if (hit.d <= 0) return true
            }
          }
        return false
      }
      expect(visible(), `${name}（${b.x}, ${b.y}）`).toBe(true)
    }
  }
})
