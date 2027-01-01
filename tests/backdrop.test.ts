import { expect, it, vi } from 'vitest'
import { Backdrop, type Paint, type View } from '../src/render/backdrop.ts'
import type { Kit } from '../src/render/gl.ts'
import { tilt } from '../src/render/screen.ts'
import type { Item } from '../src/world/site.ts'

// 描き込む時刻だけを調べる。GPUへは送らない。
function setup() {
  const gl = {
    bindFramebuffer: vi.fn(),
    viewport: vi.fn(),
    enable: vi.fn(),
    scissor: vi.fn(),
    clearColor: vi.fn(),
    clear: vi.fn(),
    disable: vi.fn(),
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 描画先を作り、描画範囲を決める命令だけを受ける。
  const kit = { gl, plane: vi.fn(), target: vi.fn() } as unknown as Kit
  const shape = { lo: [-2, -1, 0], hi: [2, 1, 2] }
  const fill = vi.fn()
  const shade = vi.fn()
  const shadows = vi.fn()
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 部品の大きさと背景を描く命令だけを渡す。
  const paint = {
    surfaces: fill,
    shadows,
    atlas: { models: new Map([['beam', shape]]) },
  } as unknown as Paint
  const b = new Backdrop(kit, paint)
  Object.assign(b, { shade })
  const view: View = { layer: 1, key: 'one', k: 24, angle: 0, lit: false, tilt, cut: undefined }
  const camera = { x: 0, y: 0, z: 0, angle: 0, k: 24 }
  const draw = (t: number, want = view) => b.update(want, camera, [0, 0], t)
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
  shade.mockClear()
  return { b, fill, shade, draw, item, shadows, gl }
}
it('日影が変わるコマは離れた二か所の形を直してから影を一度だけ描く', () => {
  const { b, fill, shade, draw, item } = setup()
  b.stale = true
  b.mend({ ...item, x: -8 }, true)
  b.mend({ ...item, x: 8 }, true)
  draw(1.04)
  expect(fill).toHaveBeenCalledTimes(2)
  expect(shade).toHaveBeenCalledTimes(1)
  expect(fill.mock.invocationCallOrder[1]).toBeLessThan(shade.mock.invocationCallOrder[0]!)
  b.mend(item, true)
  draw(1.08)
  expect(shade).toHaveBeenCalledTimes(2)
})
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

it('倍率を変えるときは1コマに同じ面積ずつ描き、切り替える時にだけ影を描く', () => {
  const { b, fill, shade, draw } = setup()
  const next = { ...b.view!, k: 14, key: 'next' }
  expect(draw(1.033, next)).toBe(false)
  expect(fill).toHaveBeenCalledTimes(3)
  expect(draw(1.066, next)).toBe(false)
  expect(fill).toHaveBeenCalledTimes(6)
  expect(shade).not.toHaveBeenCalled()
  expect(b.view!.key).toBe('one')
  expect(b.busy).toBe(true)
  expect(draw(1.099, next)).toBe(true)
  expect(fill).toHaveBeenCalledTimes(8)
  expect(shade).toHaveBeenCalledExactlyOnceWith(0, next, { x: 0, y: 0 })
  expect(b.busy).toBe(false)
  expect(b.view).toBe(next)
})

it('日影の帯を塗り直している途中で向きが変わっても、新しい背景の影を全体にそろえる', () => {
  const { b, draw, shade } = setup()
  const next = { ...b.view!, angle: Math.PI / 2, key: 'turn' }
  b.bareAt = { x: 0, y: 0, key: 'wall/one' }
  expect(draw(1.016, next)).toBe(false)
  expect(draw(1.032, next)).toBe(false)
  b.stale = true
  expect(draw(1.048, next)).toBe(false)
  expect(shade).toHaveBeenCalledTimes(1)
  expect(draw(1.064, next)).toBe(true)
  expect(shade).toHaveBeenCalledTimes(2)
  expect(shade).toHaveBeenLastCalledWith(0, next, { x: 0, y: 0 })
  expect(b.bareAt).toBeUndefined()
  expect(b.busy).toBe(false)
})

it('準備中に地形が変わったら、映っている側はすぐに直し、次の背景は最初から描く', () => {
  const { b, fill, shade, draw, item } = setup()
  const next = { ...b.view!, key: 'next' }
  expect(draw(1.1, next)).toBe(false)
  b.mend(item, true)
  expect(draw(1.2, next)).toBe(false)
  expect(b.view!.key).toBe('one')
  expect(shade).toHaveBeenCalledExactlyOnceWith(0, b.view, { x: 0, y: 0 })
  expect(draw(1.3, next)).toBe(true)
  expect(fill.mock.calls.filter((args) => args[0] === next)).toHaveLength(14)
  expect(shade).toHaveBeenCalledTimes(2)
  expect(b.busy).toBe(false)
})

it('別の向きを途中で取りやめたら、前の絵を使い続け、次は塗りかけの面を使わない', () => {
  const { b, draw, shade } = setup()
  const next = { ...b.view!, key: 'turn', angle: Math.PI }
  draw(1.1, next)
  expect(draw(1.13)).toBe(false)
  expect(b.busy).toBe(false)
  expect(shade).not.toHaveBeenCalled()
  expect(draw(1.23, next)).toBe(false)
  expect(draw(1.33, next)).toBe(true)
  expect(shade).toHaveBeenCalledTimes(1)
})

it('日影と天井の図の外側を直しても、今見えている面の影を塗り直さない', () => {
  const { b, draw, shade, item, shadows } = setup()
  const out = { ...b.view!, layer: 0, key: 'out' }
  draw(1.2, out)
  shade.mockClear()
  shadows.mockClear()
  b.mend({ ...item, layer: 0, x: 200 })
  draw(1.5, out)
  expect(shadows).not.toHaveBeenCalled()
  expect(shade).not.toHaveBeenCalled()
  expect(b.busy).toBe(false)
  // 画面外でも、影の図に入る距離にある物は両方に反映する。
  b.mend({ ...item, layer: 0, x: 28 })
  draw(1.8, out)
  expect(shadows).toHaveBeenCalledTimes(2)
  expect(shade).toHaveBeenCalledTimes(1)
})

it('倍率を切り替える間に遠い地面が続けて届いても、同じ区画を描き直さない', () => {
  const { b, draw, fill } = setup()
  const next = { ...b.view!, key: 'next', k: 14 }
  expect(draw(1.1, next)).toBe(false)
  for (const y of [-16, -8, 0, 8]) b.relay(30, y, 8, 0, 3)
  expect(draw(1.2, next)).toBe(true)
  expect(fill.mock.calls.filter(([v]) => v === next)).toHaveLength(8)
})

it('今の画面の外でも、次の向きで地面が映る区画だけは重ねて予約する', () => {
  const { b, draw, fill } = setup()
  const next = { ...b.view!, key: 'turn', angle: Math.PI / 2, k: 14 }
  expect(draw(1.1, next)).toBe(false)
  // 今は右端の外、回転後は左下の描き終えた区画。
  b.relay(20, 3, 1, 0, 1)
  b.relay(21, 3, 1, 0, 1)
  expect(draw(1.2, next)).toBe(true)
  expect(fill.mock.calls.filter(([v]) => v === next)).toHaveLength(9)
})

it('透かして見せる地面は、その範囲に届く変化だけで捨てる', () => {
  const { b } = setup()
  const old = { x: 140, y: 0, key: 'wall/one' }
  b.bareAt = old
  b.relay(-8, 0, 1, 0, 1)
  expect(b.bareAt).toBe(old)
  b.relay(12, 0, 1, 0, 1)
  expect(b.bareAt).toBeUndefined()
})

it('主人公だけを透かす範囲に余白を残し、同じ位置でも広く透かす時は描き直す', () => {
  const { b, gl, fill, draw } = setup()
  gl.disable.mockClear()
  const shadeBare = vi.fn()
  Object.assign(b, { shadeBare })
  const plane = [0, 1, 0] as const
  const uncover = (x: number, wide: boolean) =>
    b.uncover(
      x,
      0,
      {
        mode: 2,
        nearA: plane,
        nearB: plane,
        farA: plane,
        farB: plane,
        faceA: plane,
        faceB: plane,
        low: 0,
        ceil: 1,
      },
      'wall',
      () => false,
      wide,
    )
  uncover(0, false)
  expect(gl.scissor).toHaveBeenLastCalledWith(78, 78, 164, 164)
  gl.scissor.mockClear()
  b.stale = true
  draw(1.3)
  expect(shadeBare).toHaveBeenCalledTimes(2)
  expect(gl.scissor).toHaveBeenLastCalledWith(78, 78, 164, 164)
  expect(gl.disable.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
    shadeBare.mock.invocationCallOrder.at(-1)!,
  )
  gl.disable.mockClear()
  uncover(13, false)
  expect(fill).toHaveBeenCalledTimes(1)
  uncover(14, false)
  expect(fill).toHaveBeenCalledTimes(2)
  uncover(14, true)
  expect(fill).toHaveBeenCalledTimes(3)
  expect(gl.scissor).toHaveBeenLastCalledWith(0, 0, 320, 320)
  expect(gl.disable).toHaveBeenCalledTimes(2)
})
