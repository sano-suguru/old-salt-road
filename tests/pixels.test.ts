import assert from 'node:assert/strict'
import {
  W,
  H,
  viewport,
  pointer,
  snap,
  anchorDelta,
  screen,
  relative,
  poseHz,
  frame,
  limit,
  present,
} from '../src/view/pixels.ts'
import { expect, test, vi } from 'vitest'
import { palette, samples } from '../data/swatches.json'

const approx = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, [a, b].join(' != '))
const color = (u: number, w: number) => 1 + ((u + 3 * w) % 251)
const cases = [
  [640, 360, 1, 0, 0],
  [1280, 720, 2, 0, 0],
  [1366, 768, 2, 43, 24],
  [1920, 1080, 3, 0, 0],
  [2560, 1440, 4, 0, 0],
  [3440, 1440, 4, 440, 0],
  [3840, 2160, 6, 0, 0],
  [1367, 769, 2, 43, 24],
]
test.each(cases)('%i×%i の表示領域、入力座標、整数倍転送', (width, height, n, x, y) => {
  const v = viewport(width, height)!
  assert.deepEqual([v.scale, v.x, v.y], [n, x, y])
  assert.equal(v.glY, height - y - H * n)
  const box = { left: 0, top: 0, width, height }
  for (const [a, b] of [
    [x - 1, y],
    [x, y - 1],
    [x + v.w, y],
    [x, y + v.h],
  ] as const)
    assert.equal(pointer(v, box, a, b), null)
  for (const ratio of [1, 1.25, 1.5, 2]) {
    const css = { left: 12, top: 35, width: width / ratio, height: height / ratio }
    for (const [u, w] of [
      [0.5, 0.5],
      [639.5, 359.5],
      [320, 180],
      [3.25, 177.5],
    ] as const) {
      const p = pointer(v, css, 12 + (x + u * n) / ratio, 35 + (y + w * n) / ratio)!
      approx(p.x, u)
      approx(p.y, w)
    }
  }
  // 展開側と参照側を分け、縦横がずれる場合、余白が残る場合を検出する。
  const cols = W,
    rows = H
  const out = new Uint8Array(width * height)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      for (let r = 0; r < n; r++) {
        const begin = (v.y + n * j + r) * width + v.x + n * i
        out.fill(color(i, j), begin, begin + n)
      }
    }
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const u = Math.floor((i - x) / n),
        w = Math.floor((j - y) / n)
      const expected = u >= 0 && u < cols && w >= 0 && w < rows ? color(u, w) : 0
      if (out[j * width + i] !== expected) assert.fail('pixel block')
    }
  // 実GPUを使わずに転送の引数を記録する。
  const blitFramebuffer = vi.fn<WebGL2RenderingContext['blitFramebuffer']>()
  present(
    {
      drawingBufferWidth: width,
      drawingBufferHeight: height,
      DRAW_FRAMEBUFFER: 0x8ca9,
      READ_FRAMEBUFFER: 0x8ca8,
      SCISSOR_TEST: 0x0c11,
      DITHER: 0x0bd0,
      COLOR_BUFFER_BIT: 0x4000,
      COLOR_ATTACHMENT0: 0x8ce0,
      NEAREST: 0x2600,
      bindFramebuffer: vi.fn(),
      disable: vi.fn(),
      colorMask: vi.fn(),
      clearColor: vi.fn(),
      clear: vi.fn(),
      readBuffer: vi.fn(),
      blitFramebuffer,
      viewport: vi.fn(),
    },
    {},
  )
  expect(blitFramebuffer).toHaveBeenCalledExactlyOnceWith(
    0,
    0,
    640,
    360,
    x,
    height - y - n * 360,
    x + n * 640,
    height - y,
    16384,
    9728,
  )
})

test('内部解像度に満たない領域では描画しない', () => {
  for (const [w, h] of [
    [0, 0],
    [639, 360],
    [640, 359],
    [NaN, 720],
  ] as const)
    assert.equal(viewport(w, h), null)
})

test('カメラの丸めは全レイヤーで共通にし、補正前の座標に戻せる', () => {
  assert.equal(snap(-1.5), -1)
  for (let j = -200; j <= 200; j++) {
    const c = j / 10,
      p = 53.125
    const a = screen(p - c, c, 320)
    approx(a, 320 + p - snap(c))
    approx(relative(a, c, 320), p - c)
    for (const k of [12, 16, 24]) {
      const delta = anchorDelta(a)
      const bottom = a + delta
      assert.ok(Number.isInteger(bottom))
      for (let layer = 1; layer < 28; layer++) {
        const dz = (layer * k * Math.cos((35 * Math.PI) / 180)) / 16
        approx(a - dz + delta - bottom, -dz)
      }
    }
  }
})

test('描画速度にかかわらず同じ時刻に同じコマを選ぶ', () => {
  for (const hz of Object.values(poseHz))
    for (const fps of [30, 60, 120]) {
      for (let f = 0; f < 10 * fps; f++) {
        const ticks = (f * 30) / fps
        const t = Math.floor(ticks)
        assert.equal(frame(t, ticks - t, hz, 1000), Math.floor((f * hz) / fps))
      }
    }
  assert.equal(frame(30, 0, 12, 4), 0)
  assert.equal(frame(30, 0, 12, 4, false), -1)
  assert.equal(frame(7, 0.5, 12, 4, false), 3)
})

test('低画質の装飾上限は通常画質以下', () => {
  const low: Record<string, number> = limit.low
  for (const [key, normal] of Object.entries(limit.normal)) {
    const value = low[key]
    assert.ok(value !== undefined && value <= normal, key)
  }
})

test('画素見本5枚の寸法と色を確認する', () => {
  const colors: Record<string, string> = palette
  assert.equal(samples.length, 5)
  for (const [, rows] of samples) {
    assert.ok(Array.isArray(rows))
    assert.equal(rows.length, 16)
    for (const row of rows) {
      assert.equal(row.length, 16)
      for (const token of row) if (token !== '.') assert.match(colors[token] ?? '', /^[0-9a-f]{6}$/)
    }
  }
})
