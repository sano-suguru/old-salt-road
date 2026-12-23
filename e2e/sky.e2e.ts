import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
test('同じ晴れの石橋で予兆の雲が動き、抽選を過ぎると陰が抜ける', async ({ page }, info) => {
  await page.goto('/src/view/scene.ts')
  const frames = await page.evaluate(async () => {
    const sim = '/src/game/simulation.ts',
      land = '/src/world/land.ts',
      scene = '/src/view/scene.ts'
    const { generate }: typeof import('../src/world/land') = await import(land)
    const { start }: typeof import('../src/game/simulation') = await import(sim)
    const { createScene }: typeof import('../src/view/scene') = await import(scene)
    const g = start(generate(518), 518, '従士')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const c = { x: 568, y: 1511, k: 24, angle: 30, alpha: 0, low: false }
    Object.assign(g.player, { x: c.x, y: c.y })
    return [320, 172, 110, 0].map((left) => {
      g.time = 16 * 3600 - left
      draw(g, c)
      const data = new Uint8Array(640 * 360 * 4)
      gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, data)
      let sum = 0
      for (let i = 0; i < data.length; i += 4) sum += data[i]!
      return { left, sum, error: gl.getError(), png: canvas.toDataURL().split(',')[1]! }
    })
  })
  for (const f of frames) expect(f.error).toBe(0)
  expect(frames).toHaveLength(4)
  const before = frames[0]!.sum,
    first = frames[1]!.sum,
    second = frames[2]!.sum,
    after = frames[3]!.sum
  // 4分余りで日が傾く分だけ暗くなる。
  expect(Math.abs(after / before - 1)).toBeLessThan(0.015)
  expect(first).toBeLessThan(0.98 * after)
  expect(second).toBeLessThan(0.99 * after)
  expect(first).not.toBe(second)
  await Promise.all(
    frames.map((f) =>
      writeFile(info.outputPath('bank' + f.left + '.png'), Buffer.from(f.png, 'base64')),
    ),
  )
})
