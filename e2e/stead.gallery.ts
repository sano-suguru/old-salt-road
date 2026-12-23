import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('井戸から見える農家、運び出した轍、泥の裏庭', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const views = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const g = start(valley518(), 518, '従士')
    const photos = []
    const angles = [30, 120, 210, 300]
    for (const [name, x, y, k, around] of [
      ['rack', 564, 431, 24, [30]],
      ['inside', 511, 1502, 24, [210]],
      ['well', 510, 1510, 16, angles],
      ['front', 515.8, 1508, 24, [30]],
      ['yard', 514.4, 1496, 24, [210]],
      ['ruts', 524.9, 1508, 24, [30]],
      ['barn', 523, 1511, 24, [210]],
      ['raid', 497.5, 1508, 24, [30]],
      ['fields', 474, 1510, 20, [30, 210]],
    ] as const) {
      Object.assign(g.player, { x, y })
      for (const angle of around) {
        draw(g, { x, y, k, angle, low: false, alpha: 0, reveal: true })
        const pixels = readPixels(gl, 640, 360)
        photos.push({
          name: name + '-' + angle,
          colors: new Set(pixels).size,
          png: canvas.toDataURL().split(',')[1]!,
        })
      }
    }
    return photos
  })
  expect(views).toHaveLength(13)
  await Promise.all(
    views.map(({ name, colors, png }) => {
      expect(colors).toBeGreaterThan(100)
      return writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64'))
    }),
  )
})
