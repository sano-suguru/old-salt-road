import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('銅山から赤錆の浅瀬を渡り、四方から上流を見る', async ({ page }, info) => {
  test.slow()
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async (movie) => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { album, monitor } = await import('./frames.ts')
    const { water } = await import('../src/world/terrain.ts')
    const g = start(valley518(), 518, '従士'),
      p = g.player
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const book = album(),
      out = monitor(gl),
      draw = createScene(gl)
    const mark = g.props.find((b) => b.id === 'road-CF-2-cut-trace')!
    const x = Math.cos(mark.angle!),
      y = Math.sin(mark.angle!)
    Object.assign(p, { x: mark.x + 34 * x, y: mark.y + 34 * y })
    const aim = { x: mark.x + x * 90, y: mark.y + y * 90, floor: 0 }
    const visits = []
    const capture = (id: string, angle: number, k = 16, low = false) => {
      draw(g, { x: p.x, y: p.y, k, angle, low, alpha: 0, reveal: true })
      const image = out()
      book.record(id, gl, image)
      return image
    }
    const rocks = g.props.filter((b) => b.id.startsWith('road-CF-2-cut-edge'))
    let frame = 0
    for (const [name, d] of [
      ['north', 38],
      ['wade', 46],
      ['mid', 52],
      ['south', 60],
      ['dry', 73],
    ] as const) {
      while ((p.x - mark.x) * x + (p.y - mark.y) * y < d) {
        if (g.tick > 1000) throw Error('浅瀬で進めない')
        if (movie && g.tick === Math.ceil(55 + (frame * 30) / 8) && frame < 24) {
          capture('frame' + String(frame++).padStart(2, '0'), 30, 24)
        }
        step(g, { x, y, aim, run: false, push: false, attack: false, guard: false })
      }
      visits.push({
        name,
        x: p.x,
        y: p.y,
        tick: g.tick,
        wet: p.wet,
        water: water(p.x, p.y, g.template, g.generatorVersion),
      })
      const state = JSON.stringify(g)
      const one = capture(name, 30)
      if (name === 'north') capture('near', 210, 24)
      if (name === 'mid') {
        for (const angle of [120, 210, 300]) capture(name + angle, angle)
        capture('close', 30, 24)
        capture('far', 210, 20, true)
        const weather = g.weather
        g.weather = '雨'
        capture('rain', 120, 20, true)
        g.weather = weather
        const back = capture('back', 30)
        if (one.some((v, i) => back[i] !== v)) throw Error('回転後の差')
      }
      if (name === 'south') capture('low', 210, 20, true)
      if (JSON.stringify(g) !== state) throw Error('描画による世界の変化')
    }
    return { visits, rocks, pairs: book.pairs }
  }, Boolean(process.env.OSR_SMOKE))
  console.table(result.visits)
  console.table(result.rocks)
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(result.visits[2]?.water).toBe('ford')
  expect(result.visits[4]?.water).toBeUndefined()
  expect(result.visits[4]!.wet).toBeGreaterThan(0)
})
