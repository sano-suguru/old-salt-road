import { expect, it } from 'vitest'
import { margin } from '../src/view/batch'
import { trim } from '../src/view/horizon'
import { H, W } from '../src/view/pixels'
import { Paint } from '../src/view/paint'
import { projection } from '../src/view/projection'

const x = 2510.35,
  y = 1530.5
function setup(angle: number, k: number) {
  const p = new Paint()
  p.start({ x, y, k, angle, low: false, alpha: 0 }, 0)
  const at = (u: number, v: number, z = 0) => {
    const r = projection(angle, k).unproject(u, v, z)
    return { x: r.x + x, y: r.y + y }
  }
  return { p, at }
}

it('20 遠い面だけを除き、上端だけ見える木や角の余白を四方から残す', () => {
  for (const angle of [30, 120, 210, 300])
    for (const k of [12, 16, 24]) {
      const { p, at } = setup(angle, k)
      const b = H / 2 + margin,
        r = W / 2 + margin
      const a = at(0, b + 32),
        left = at(-r, -b),
        right = at(r, b)
      const out = at(0, b + 9)
      p.ground(out.x, out.y, 0, 0.1, 0.1, 1)
      p.ground(left.x, left.y, 0, 1, 1, 2)
      p.sprite(a.x, a.y, 0, 1, 5, 3)
      p.ground(out.x, out.y, 0, 0.1, 0.1, 4)
      p.ground(out.x, out.y, 0, 0.1, 0.1, 5)
      p.ground(right.x, right.y, 0, 1, 1, 6)
      p.ground(x, y, 0, 3, 3, 7)
      const old = p.data.slice()
      trim(p, x, y, margin)
      const kept = Array.from({ length: p.count }, (_, i) => p.data[i * 28 + 4])
      expect(kept).toEqual([2, 3, 6, 7])
      for (const [i, id] of kept.entries()) {
        expect(p.data.subarray(i * 28, i * 28 + 28)).toEqual(old.subarray((id! - 1) * 28, id! * 28))
      }
    }
})

it('20 塔の上部が画面外でも、地面に落ちる影と影の縁を省かない', () => {
  const { p, at } = setup(30, 16)
  const b = H / 2 + margin
  const top = at(0, -b - 40, 8)
  p.ground(top.x, top.y, 8, 1, 1, 1)
  // 影のテクスチャ外周は範囲外の距離でも参照する。
  p.ground(Math.round(x / 3) * 3 + 48, y, 0, 0.4, 0.4, 2)
  const a = at(0, b + 40)
  p.ground(a.x, a.y, 0, 0.5, 0.5, 3)
  trim(p, x, y, margin)
  expect(p.count).toBe(2)
  expect(p.data[4]).toBe(1)
  expect(p.data[32]).toBe(2)
})
