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

test('20D　揺れる灯の中心は固定、縁は隣の一段まで。床を横に送っても模様は同じ', async ({
  page,
}) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { pipeline } = await import('../src/view/batch.ts')
    const { Paint } = await import('../src/view/paint.ts')
    const { Occlusion } = await import('../src/view/lighting.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { readPixels } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = pipeline(gl)
    const fixed = new Paint(),
      moving = new Paint()
    const mask = new Occlusion()
    mask.dirty = true
    mask.reach.fill(255)
    const lens = projection(30, 16)
    const numbers = []
    for (const background of [true, false]) {
      function sample(strength: number, offset: number) {
        const { x, y } = lens.unproject(offset, 0, 0)
        const c = { x, y, angle: 30, k: 16, alpha: 0, low: false }
        moving.start(c, 0)
        fixed.start(c, 0)
        const receiver = background ? fixed : moving
        receiver.ground(0, 0, 0, 24, 24, 0xa0a0a0)
        moving.lamp(0, 0, 0.35, strength)
        draw(
          moving,
          moving.count,
          c,
          [0.2, 0.2, 0.2],
          0,
          moving.lamps,
          0,
          offset ? undefined : fixed,
          0,
          0,
          0,
          0,
          mask,
        )
        return readPixels(gl, 640, 360)
      }
      const low = sample(-0.5, 0),
        high = sample(-1.5, 0),
        shift = sample(-1.5, 7)
      let core = 0,
        changed = 0,
        max = 0,
        slide = 0
      const levels = new Set<number>()
      for (let y = 125; y < 235; y++)
        for (let x = 240; x < 400; x++) {
          const i = y * 640 + x
          const delta = Math.abs((high[i]! & 255) - (low[i]! & 255))
          const r = Math.hypot(x - 319.5, (y - 179.5) / 0.573576) / 16
          if (r < 2 && delta) core++
          if (r > 2.6) levels.add(high[i]! & 255)
          if (delta) changed++
          max = Math.max(max, delta)
          if (high[i] !== shift[i - 7]) slide++
        }
      numbers.push({
        background,
        core,
        changed,
        max,
        slide,
        levels: [...levels].toSorted((a, b) => a - b),
      })
    }
    return numbers
  })
  console.log(result)
  for (const r of result) {
    expect(r.core).toBe(0)
    expect(r.changed).toBeGreaterThan(30)
    expect(r.max).toBeLessThanOrEqual(20)
    expect(r.levels.length).toBe(5)
    expect(r.slide).toBe(0)
  }
})
