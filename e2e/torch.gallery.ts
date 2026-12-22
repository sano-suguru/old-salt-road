import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('20B　戸を閉じた夜の炉と左手の松明', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const scenes = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { mat } = await import('../src/view/palette.ts')
    const { readPixels } = await import('./frames.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const render = pipeline(gl)
    let sparks = 0,
      opaque = 0
    const draw = compose((...args) => {
      const [p, stop] = args
      sparks = 0
      opaque = 0
      for (let i = 0; i < p.count; i++) {
        if (p.data[i * 28 + 3] === mat.wick) {
          if (i < stop) opaque++
          else sparks++
        }
      }
      render(...args)
    })
    const g = start(valley518(), 518, '従士'),
      p = g.player
    const h = g.houses.find((b) => b.id === 'D-h0')!
    const oven = g.props.find((b) => b.kind === 'hearth' && b.house === h.id)!
    g.time = 23 * 3600
    g.weather = '霧'
    oven.fuel = g.time + 900
    p.angle = Math.PI / 2
    p.items = p.items.filter((s) => s.slot !== 'off')
    const results = []
    for (const label of ['closed', 'inside', 'held', 'turn', 'rain']) {
      Object.assign(p, { x: h.x, y: h.y + (label === 'closed' ? h.h / 2 + 1 : 0) })
      if (label === 'held')
        p.items.push({ ...stack('pine', 'torch'), slot: 'off', litUntil: g.time + 3600 })
      if (label === 'rain') g.weather = '雨'
      g.tick = 57
      draw(g, { x: p.x, y: p.y, angle: label === 'turn' ? 210 : 30, k: 24, alpha: 0, low: false })
      const pixels = readPixels(gl, 640, 360)
      let core = 0
      for (let y = 135; y < 164; y++)
        for (let x = 300; x < 340; x++) {
          const color = pixels[(359 - y) * 640 + x]!
          if ((color & 255) > 221 && ((color >> 8) & 255) > 159 && ((color >> 16) & 255) < 180)
            core++
        }
      results.push({ label, opaque, sparks, core, png: canvas.toDataURL().split(',')[1]! })
    }
    return results
  })
  await Promise.all(
    scenes.map(({ label, opaque, sparks, core, png }) => {
      console.log(label, opaque, sparks, core)
      return writeFile(info.outputPath(label + '.png'), Buffer.from(png, 'base64'))
    }),
  )
  for (const s of scenes) expect(s.opaque, s.label).toBe(0)
  expect(scenes[2]!.core).toBeGreaterThan(scenes[1]!.core + 2)
  expect(scenes[2]!.sparks).toBe(scenes[1]!.sparks + 1)
})
