import { expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import type { Land } from '../src/game/model'
import { test } from './turn'

for (const seed of [518, 0])
  test('道の両側の被害　種' + seed, async ({ page }, info) => {
    test.slow()
    await page.goto('/e2e/frames.ts')
    const prior = process.env.OSR_PRIOR
      ? await readFile(process.env.OSR_PRIOR + '/original-' + seed + '.json', 'utf-8')
      : ''
    const pictures = await page.evaluate(
      async ({ world, old }) => {
        const { generate } = await import('../src/world/land.ts')
        const { start } = await import('../src/game/simulation.ts')
        const { blocked } = await import('../src/world/space.ts')
        const { createScene } = await import('../src/view/scene.ts')
        const canvas = document.createElement('canvas')
        canvas.width = 640
        canvas.height = 360
        const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
        const draw = createScene(gl)
        const frames = []
        const x = world === 518 ? 468 : 466,
          y = world === 518 ? 1510 : 490
        const land: Land = old ? JSON.parse(old) : generate(world)
        const g = start(land, world, '従士')
        Object.assign(g.player, { x: x + 8, y, angle: Math.PI })
        if (blocked(g, g.player)) throw Error('通りの東から歩けない')
        for (const angle of [120, 210]) {
          draw(g, {
            x: g.player.x,
            y: g.player.y,
            k: 24,
            angle,
            low: false,
            alpha: 0,
            reveal: true,
          })
          frames.push({ name: world + '-' + angle, image: canvas.toDataURL().split(',')[1]! })
        }
        return frames
      },
      { world: seed, old: prior },
    )
    expect(pictures).toHaveLength(2)
    await Promise.all(
      pictures.map(({ name, image }) =>
        writeFile(info.outputPath(name + '.png'), Buffer.from(image, 'base64')),
      ),
    )
  })
