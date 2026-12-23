import type { Camera } from '../src/view/paint'
import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('薬棚へ進み、回転の前後と石壁沿いの一画素を比べる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start } = await import('../src/game/simulation.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { height } = await import('../src/world/elevation.ts')
    const { album, monitor } = await import('./frames.ts')
    const g = start(valley518(), 518, '修道騎士'),
      p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const book = album(),
      out = monitor(gl),
      draw = createScene(gl)
    const c = { x: 601.24, y: 1502, k: 24, angle: 30, low: false, alpha: 0, reveal: true }
    const capture = (id?: string) => {
      draw(g, c)
      const image = out()
      if (id) book.record(id, gl, image)
      return image
    }
    const { differences } = await import('./ward-pixels.ts')
    const drift = [],
      orbit = [],
      dusk = [],
      steps = [],
      fading = []
    for (const weather of ['晴れ', '霧'] as const) {
      g.weather = weather
      c.x = p.x = 601.24
      c.y = p.y = 1502
      g.time = 14 * 3600
      capture()
      c.y = p.y = 1497.5
      const base = capture(weather + '-shelf')
      for (const angle of [120, 210, 300]) {
        c.angle = angle
        capture()
      }
      c.angle = 30
      orbit.push(differences(base, capture(weather + '-return')))
      g.time = 19 * 3600
      const early = capture()
      g.time += 40
      const late = capture(weather + '-evening')
      fading.push(differences(early, late, 0, 0, 0))
      c.k = 12
      capture()
      c.k = 24
      dusk.push(differences(late, capture(weather + '-night')))
      const lens = projection(c.angle, c.k)
      c.y = p.y = 1498.501
      const origin = lens.project(c.x, c.y, height(c.x, c.y))
      const first = capture(weather + '-edge')
      for (let i = 1; i <= 10; i++) {
        const d = lens.unproject(i / 10, -i / 10, 0)
        c.x = p.x + d.x
        c.y = p.y + d.y
        const x = Math.round(origin.x + i / 10) - Math.round(origin.x)
        const y = Math.round(origin.y) - Math.round(origin.y - i / 10)
        const frame = capture(i === 10 ? weather + '-across' : undefined)
        drift.push(differences(first, frame, x, y))
      }
      c.x = p.x
      c.y = p.y
      const prior = capture()
      c.y = p.y = 1498.499
      steps.push(differences(prior, capture()))
    }
    return { orbit, drift, dusk, steps, fading, pairs: book.pairs }
  })
  console.log(JSON.stringify({ ...result, pairs: result.pairs.length }))
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(result.pairs).toHaveLength(12)
  // 視線の通る向きが変わる境では、見える範囲の縁だけが数十画素動く。
  for (const step of result.steps) expect(step.n).toBeLessThanOrEqual(60)
  for (const sunset of result.fading) expect(sunset.n).toBeGreaterThan(3000)
  expect(Math.max(...result.orbit.map((s) => s.n))).toBe(0)
  // 細い金具の端だけは、丸めの境で一画素ずれることがある。
  expect(Math.max(...[...result.drift, ...result.dusk].map((s) => s.n))).toBeLessThanOrEqual(12)
})

test('風雲の下で六地域の一画素、歩いてからの回転、木立の境を照合', async ({ page }) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { start } = await import('../src/game/simulation.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { height } = await import('../src/world/elevation.ts')
    const { monitor } = await import('./frames.ts')
    const g = start(valley518(), 518, '修道騎士'),
      p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const out = monitor(gl)
    const draw = createScene(gl)
    const { differences } = await import('./ward-pixels.ts')
    const results = []
    for (const [x, y, k, angle, low, label] of [
      [441, 469, 12, 30, true, '林'],
      [1478.3, 378, 16, 120, false, '砦'],
      [2504.5, 516.7, 24, 210, false, '坑口'],
      [588, 1507, 16, 300, true, '教会'],
      [1458, 1521, 12, 30, false, '町'],
      [2555, 1615, 16, 210, false, '葦原'],
      [518, 1509, 24, 120, false, '家'],
      [601.24, 1498.501, 12, 30, true, '薬棚'],
    ] as const) {
      const c: Camera = {
        x,
        y,
        k,
        angle,
        alpha: 0,
        reveal: true,
        low,
      }
      g.weather = '霧'
      g.time = 16 * 3600 - 110
      p.x = x
      p.y = y
      const lens = projection(angle, k)
      const origin = lens.project(x, y, height(x, y))
      const capture = () => {
        draw(g, c)
        return out()
      }
      const base = capture()
      const d = lens.unproject(1, -1, 0)
      c.x += d.x
      c.y += d.y
      const pixel = lens.project(c.x, c.y, height(c.x, c.y))
      const drift = differences(
        base,
        capture(),
        Math.round(pixel.x) - Math.round(origin.x),
        Math.round(origin.y) - Math.round(pixel.y),
      )
      c.x = p.x = x - 0.64
      c.y = p.y = y + 0.813
      const next = capture()
      c.angle = (c.angle + 90) % 360
      capture()
      c.angle = angle
      const returns = differences(next, capture())
      results.push({ label, drift, returns })
    }
    // 草木が軽量のときも、背景を作り直す境で葉の量が一斉に変わらない。
    const forest = []
    for (const x of [420, 444]) {
      const c = { x, y: x === 420 ? 460 : 469, k: 20, angle: 30, alpha: 0, reveal: true, low: true }
      p.y = c.y
      const read = (u: number) => {
        c.x = p.x = u
        draw(g, c)
        return out()
      }
      forest.push(differences(read(x - 0.00005), read(x + 0.00005)))
    }
    return { results, forest }
  })
  console.log('orbit ' + JSON.stringify(result))
  for (const { label, drift, returns } of result.results) {
    expect(drift.n, label).toBe(0)
    expect(returns.n, label).toBe(0)
  }
  for (const edge of result.forest) expect(edge.n).toBeLessThanOrEqual(60)
})
