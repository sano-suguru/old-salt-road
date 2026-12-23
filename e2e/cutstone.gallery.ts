import { test } from './turn'
import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import type { Camera } from '../src/view/paint'

test('川岸と坑口で岩の切り口を四方から見て一画素分動く', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const out = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { projection } = await import('../src/view/projection.ts')
    const { height } = await import('../src/world/elevation.ts')
    const { W, H } = await import('../src/view/pixels.ts')
    const { album, monitor } = await import('./frames.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 2 * W
    canvas.height = 2 * H
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const g = start(generate(518), 518, '工兵')
    const book = album(),
      pixels = monitor(gl)
    const log = []
    for (const [site, x, y, angle] of [
      ['river', 432.5, 417.5, 300],
      ['pit', 2499, 510.5, 210],
    ] as const) {
      Object.assign(g.player, { x, y })
      for (const [k, low] of [
        [12, true],
        [16, true],
        [24, false],
      ] as const) {
        const c: Camera = { x, y, k, low, alpha: 0, reveal: true, angle }
        const paint = () => {
          draw(g, c)
          return pixels()
        }
        const origin = paint()
        book.record(site + '-' + k + '-' + angle, gl, origin)
        const lens = projection(angle, k)
        const pos = lens.project(x, y, height(x, y))
        let drift = 0,
          shift = 0,
          turn = 0
        for (let i = 1; i <= 10; i++) {
          const at = i / 10
          const q = lens.unproject(at, -at, 0)
          c.x = x + q.x
          c.y = y + q.y
          const delta = lens.project(c.x, c.y, height(c.x, c.y))
          const dx = Math.round(delta.x) - Math.round(pos.x),
            dy = Math.round(pos.y) - Math.round(delta.y)
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) throw Error('一画素を越えて移動')
          if (dx && dy) shift++
          const next = paint()
          for (let row = Math.max(0, -dy); row < H - Math.max(0, dy); row++)
            for (let col = Math.max(0, -dx); col < W - Math.max(0, dx); col++)
              if (origin[(row + dy) * W + col + dx] !== next[row * W + col]) drift++
        }
        c.x = x
        c.y = y
        for (let i = 1; i <= 4; i++) {
          c.angle = (angle + i * 90) % 360
          const next = paint()
          if (i === 4) for (let j = 0; j < next.length; j++) if (next[j] !== origin[j]) turn++
          if (i < 4 && k === 24) book.record(site + '-' + k + '-' + c.angle, gl, next)
        }
        log.push({ site, k, low, turn, drift, shift })
      }
    }
    return { log, images: book.pairs }
  })
  console.log(JSON.stringify(out.log))
  await Promise.all(
    out.images.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(out.log.every((r) => !r.turn && !r.drift && r.shift)).toBe(true)
})
