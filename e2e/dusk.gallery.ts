import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('20C　夜の林、雨の町、霧の堤で手元と相手の姿を残す', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const photos = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const { crowd, advance } = await import('./crowds.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const paint = pipeline(gl)
    let reference = false
    const draw = compose((...args) => {
      if (reference) args[16] = undefined
      paint(...args)
    })
    const luma = (v: number) =>
      ((v & 255) * 54 + ((v >>> 8) & 255) * 183 + ((v >>> 16) & 255) * 19) / 256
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
          const camera = { x, y, angle, k: 16, alpha: 0, low }
          reference = true
          draw(g, camera)
          const previous = readPixels(gl, 640, 360)
          const before = canvas.toDataURL().split(',')[1]!
          reference = false
          draw(g, camera)
          const rgba = readPixels(gl, 640, 360)
          let changed = 0,
            near = 0,
            lift = 0,
            gold = 0
          for (let i = 0; i < rgba.length; i++) {
            const a = previous[i]!,
              b = rgba[i]!
            if (a === b) continue
            if (luma(a) > luma(b) + 0.01) throw Error('外光で暗くなった')
            if ((a & 255) > 245 && ((a >>> 8) & 255) > 180 && ((a >>> 16) & 255) < 160) gold++
            changed++
            if (Math.abs((i % 640) - 320) < 48 && Math.abs(Math.floor(i / 640) - 192) < 28) {
              near++
              lift += luma(b) - luma(a)
            }
          }
          images.push({
            changed,
            near,
            lift: Math.round((lift / Math.max(1, near)) * 10) / 10,
            gold,
            before,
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
  for (const { id, colors, png, before, changed, near, lift, gold } of photos) {
    console.info(id, { changed, near, lift, gold })
    expect(near).toBeGreaterThan(40)
    expect(lift).toBeGreaterThan(2)
    expect(changed).toBeLessThan(640 * 360 * 0.08)
    expect(gold).toBe(0)
    await writeFile(info.outputPath(id + '-old.png'), Buffer.from(before, 'base64'))
    expect(colors).toBeGreaterThan(100)
    await writeFile(info.outputPath(id + '.png'), Buffer.from(png, 'base64'))
  }
})
