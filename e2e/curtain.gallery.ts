import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('16A　軍馬のいる西門で石垣の切れ目を歩いて抜ける', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start, step } = await import('../src/game/simulation.ts')
    const { compose } = await import('../src/view/scene.ts')
    const { pipeline } = await import('../src/view/batch.ts')
    const { monitor, album } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const lens = monitor(gl),
      draw = compose(pipeline(gl)),
      shots = album()
    const paths = []
    for (const side of [-1, 1]) {
      const g = start(valley518(), 518, '工兵'),
        p = g.player,
        horse = g.actors.find((a) => a.id === 'm2')!
      Object.assign(p, { x: 1459 + side * 7, y: 1530 - side * 0.8 })
      for (let i = 1; i <= 60; i++) {
        step(g, {
          aim: { ...p, y: p.y + side },
          x: 0,
          y: side,
          attack: false,
          push: false,
          guard: false,
          run: false,
        })
        if (i === 20 || i === 45 || i === 60) {
          const angle = side < 0 ? 30 : 210
          draw(g, { x: p.x, y: p.y, k: 24, angle, alpha: 0, low: side > 0 })
          shots.record((side < 0 ? 'north' : 'south') + i, gl, lens())
        }
      }
      paths.push({ x: p.x, y: p.y, hp: p.hp, horse: [horse.x, horse.y] })
    }
    return { pairs: shots.pairs, paths }
  })
  await Promise.all(
    result.pairs.map(({ name, inner }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
    ),
  )
  console.log(result.paths)
  expect(result.paths[0]!.y).toBeCloseTo(1526.4)
  expect(result.paths[1]!.y).toBeCloseTo(1533.6)
})
