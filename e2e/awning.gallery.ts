import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('飛行中の影は斜面と軒をまたぎ、隠した屋根の下へ落ちない', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const images = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { mat } = await import('../src/view/palette.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl)
    let omit = false
    const draw = compose((frame) => {
      const batch = frame.air
      if (omit)
        for (let i = 0; i < batch.count * 28; i += 28)
          if (batch.data[i + 3] === mat.beastShadow)
            for (let j = 0; j < 28; j += 7) batch.data[i + j + 2] = -100
      render(frame)
    })
    const g = start(generate(518), 518, '従士')
    const hut = g.houses.find((h) => h.id === 'B-h2')!
    const wing = g.actors.find((a) => a.name === 'ワイバーン')!
    Object.assign(wing, { x: hut.x, y: hut.y, z: 8, moving: true, angle: Math.PI / 2 })
    g.time = 15 * 3600
    const results = []
    for (const id of ['roof', 'room', 'edge']) {
      Object.assign(g.player, { x: hut.x, y: hut.y + (id === 'roof' ? 10 : 0) })
      if (id === 'edge') wing.y += hut.h / 2
      const camera = { x: hut.x, y: hut.y, angle: 30, k: 24, low: true, alpha: 0, reveal: true }
      omit = false
      draw(g, camera)
      const a = readPixels(gl, 640, 360)
      const png = canvas.toDataURL().split(',')[1]!
      omit = true
      draw(g, camera)
      const b = readPixels(gl, 640, 360)
      const changed = a.reduce((sum, v, i) => sum + Number(v !== b[i]), 0)
      results.push({ id, changed, png, house: hut.name })
    }
    return results
  })
  await Promise.all(
    images.map(({ id, changed, png, house }) => {
      console.log(id, house, changed)
      return writeFile(info.outputPath(id + '.png'), Buffer.from(png, 'base64'))
    }),
  )
  expect(images[0]!.changed).toBeGreaterThan(40)
  expect(images[1]!.changed).toBe(0)
  expect(images[2]!.changed).toBeGreaterThan(40)
})
