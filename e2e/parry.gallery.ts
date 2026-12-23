import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('短弓が黒騎士の肩をかすめる時の正面と横', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const poses = await page.evaluate(async () => {
    const { createScene } = await import('../src/view/scene.ts')
    const { room, foe, input, spawn } = await import('../tests/ranks.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { kit } = await import('../src/game/catalog.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const images = []
    for (const front of [true, false]) {
      const enemy = foe('guard', '黒騎士', 6, 0.32)
      Object.assign(enemy, { hp: 30, stun: 80, angle: front ? Math.PI : -Math.PI / 2 })
      const g = room(enemy)
      g.player.items = kit('弓兵')
      g.player.job = '弓兵'
      for (let i = 0; i < 42; i++) {
        step(g, { ...input, guard: i <= 17, attack: i === 17 })
        if (i !== 16 && i !== 41) continue
        draw(g, {
          x: spawn.x + 3,
          y: spawn.y,
          k: 24,
          angle: 30,
          low: false,
          alpha: 0,
          reveal: true,
          aim: input.aim,
        })
        images.push({
          key: (front ? 'front' : 'flank') + (i === 16 ? '-aim' : ''),
          hp: enemy.hp,
          image: canvas.toDataURL().split(',')[1]!,
        })
      }
    }
    return images
  })
  await Promise.all(
    poses.map((entry) =>
      writeFile(info.outputPath(entry.key + '.png'), Buffer.from(entry.image, 'base64')),
    ),
  )
  expect(poses.map((row) => row.hp)).toEqual([30, 19, 30, 0])
})
