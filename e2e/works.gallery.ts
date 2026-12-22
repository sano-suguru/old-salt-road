import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('25　六地域の設備と織機で手を動かし、稼働音と受取を記録する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const list = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { workshop, jobs } = await import('./works.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const land = valley518()
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    function diff(a: Uint32Array, after: Uint32Array) {
      let changes = 0
      for (let x = 264; x < 376; x++)
        for (let y = 149; y < 241; y++) {
          if (a[y * canvas.width + x] !== after[y * canvas.width + x]) changes++
        }
      return changes
    }
    return jobs.map((job) => {
      const w = workshop(land, job)
      const { g, b, duration } = w
      const images: string[] = []
      const capture = () => {
        draw(g, { x: b.x, y: b.y, angle: 30, k: 24, alpha: 0, low: true })
        images.push(canvas.toDataURL().split(',')[1]!)
        return readPixels(gl, 640, 360)
      }
      const first = capture()
      w.start()
      w.advance(Math.floor(duration * 0.47))
      const middle = capture()
      w.advance(duration)
      const last = capture()
      return {
        key: job[0],
        finished: w.finish(),
        images,
        a: diff(first, middle),
        b: diff(middle, last),
        heard: w.heard.length,
        first: w.heard[0],
      }
    })
  })
  for (const { key, images, a, b, heard, first } of list) {
    console.log(key, a, b, heard, first)
    // oxlint-disable-next-line no-await-in-loop
    await Promise.all(
      images.map((png, i) =>
        writeFile(info.outputPath(key + i + '.png'), Buffer.from(png, 'base64')),
      ),
    )
  }
  for (const { key, a, b, heard, finished } of list) {
    expect(finished, key).toBe(true)
    expect(heard, key).toBeGreaterThan(0)
    expect(a, key).toBeGreaterThan(8)
    expect(b, key).toBeGreaterThan(8)
  }
})
