import { expect, it, vi } from 'vitest'
import { Backdrop, type Paint, type View } from '../src/render/backdrop.ts'
import type { Kit } from '../src/render/gl.ts'
import { tilt } from '../src/render/screen.ts'
import type { Item } from '../src/world/site.ts'

// 描き込む時刻だけを調べる。GPUへは送らない。
function setup() {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 描画先を作る命令だけを受ける。
  const kit = { gl: {}, plane: vi.fn(), target: vi.fn() } as unknown as Kit
  const shape = { lo: [-2, -1, 0], hi: [2, 1, 2] }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 部品の大きさだけを渡す。
  const paint = { atlas: { models: new Map([['beam', shape]]) } } as unknown as Paint
  const b = new Backdrop(kit, paint)
  const fill = vi.fn()
  Object.assign(b, { fill })
  const view: View = { layer: 1, key: 'one', k: 24, angle: 0, lit: false, tilt, cut: undefined }
  const camera = { x: 0, y: 0, z: 0, angle: 0, k: 24 }
  const draw = (t: number) => b.update(view, camera, [0, 0], t)
  const item: Item = {
    layer: 1,
    id: 1,
    x: 0,
    y: 0,
    z: 0,
    size: 1,
    turn: 0,
    look: 0,
    lit: false,
    part: 'beam',
  }
  draw(1)
  fill.mockClear()
  return { b, fill, draw, item }
}
it.each([1, 2, 3, 4])('まとめて描くまでの%dコマ目でも、物が切り替わった所だけすぐに描く', (n) => {
  const { b, fill, draw, item } = setup()
  b.mend({ ...item, x: 7 })
  b.mend(item, true)
  b.mend({ ...item, x: 1 }, true)
  expect(draw(1 + n / 30)).toBe(false)
  expect(fill).toHaveBeenCalledTimes(1)
  expect(b.busy).toBe(true)
  draw(1.16)
  expect(fill).toHaveBeenCalledTimes(2)
  expect(b.busy).toBe(false)
})
it('広い範囲を使い切っても、同時に切り替わる離れた部分は待たない', () => {
  const { b, fill, draw, item } = setup()
  b.mend({ ...item, x: -12, size: 9 }, true)
  b.mend({ ...item, x: 11 }, true)
  b.mend({ ...item, x: 8, y: 7 })
  draw(1.16)
  expect(fill).toHaveBeenCalledTimes(2)
  expect(b.busy).toBe(true)
  draw(1.32)
  expect(fill).toHaveBeenCalledTimes(3)
  expect(b.busy).toBe(false)
})
it('画面外や別の階の変化では今の画面を塗り直さない', () => {
  const { b, fill, draw, item } = setup()
  b.mend({ ...item, x: 200 }, true)
  b.mend({ ...item, layer: 2 }, true)
  draw(1.04)
  expect(fill).not.toHaveBeenCalled()
  expect(b.busy).toBe(false)
})
