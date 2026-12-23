import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('夜の林、雨の町、霧の堤で手元と相手の姿を残す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const photos = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/pipeline.ts')
    const { crowd, advance } = await import('./crowds.ts')
    const { readPixels, luma } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = compose(pipeline(gl))
    const images = []
    for (const place of ['woods', 'town', 'levee', 'village', 'road'] as const) {
      const g = start(valley518(), 518, '従士')
      if (place === 'woods' || place === 'town') {
        const scene = crowd(g, place)
        const no = {
          x: 0,
          y: 0,
          run: false,
          attack: false,
          push: false,
          guard: false,
          aim: { ...g.player },
        }
        for (let i = 0; i < 90; i++) {
          advance(scene)
          step(g, no)
        }
      } else {
        g.time = 21 * 3600
        if (place === 'levee') {
          Object.assign(g.player, { x: 2554, y: 1610 })
          g.weather = '霧'
        }
        if (place === 'road') {
          Object.assign(g.player, { x: 503, y: 1460 })
          Object.assign(
            g.actors.find((a) => a.name === '元衛兵')!,
            { x: 506.25, y: 1460, floor: 0 },
          )
        }
      }
      const { x, y } = g.player
      const shots = place === 'woods' ? [30, 120, 210, 300] : [30]
      for (const angle of shots) {
        for (const low of [true, false]) {
          draw(g, { x, y, angle, k: 24, alpha: 0, reveal: true, low })
          const rgba = readPixels(gl, 640, 360)
          // 主人公と手元の明るさ、灯りも視界も届かない画面の隅の明るさ。
          let near = 0,
            far = 0,
            peak = 0
          for (let i = 0; i < rgba.length; i++) {
            const u = Math.abs((i % 640) - 320),
              v = Math.abs(Math.floor(i / 640) - 200)
            const light = luma(rgba[i]!)
            if (u < 40 && v < 40) {
              near += light / 6241
              peak = Math.max(peak, light)
            } else if (u > 280 && v > 120) far += light / (39 * 2 * 80)
          }
          images.push({
            near,
            far,
            peak,
            id: place + '-' + angle + '-' + Number(low),
            colors: new Set(rgba).size,
            png: canvas.toDataURL().split(',')[1]!,
          })
        }
      }
    }
    return images
  })
  expect(photos).toHaveLength(16)
  await Promise.all(
    photos.map(async ({ id, colors, png, near, far, peak }) => {
      console.info(id, { near, far, peak })
      // 足元と体は読み取れ、離れた暗がりは見通せない。
      expect(near, id).toBeGreaterThan(6)
      expect(peak, id).toBeGreaterThan(30)
      expect(far, id).toBeLessThan(near * 0.7)
      expect(colors, id).toBeGreaterThan(40)
      await writeFile(info.outputPath(id + '.png'), Buffer.from(png, 'base64'))
    }),
  )
})
