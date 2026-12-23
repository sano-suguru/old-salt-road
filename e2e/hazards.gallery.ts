import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('攻撃の向きと位置を消音・軽量・点滅なしで調べる', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const images = await page.evaluate(async () => {
    const { marks, warning } = await import('./hazards.ts')
    const { generate } = await import('../src/world/land.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { luma, readPixels } = await import('./frames.ts')
    const land = generate(518)
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    return marks.map((mark) => {
      const { a, g, angle, caption, windup } = warning(land, mark)
      const cam = {
        x: g.player.x,
        y: g.player.y,
        k: 24,
        alpha: 0,
        reveal: true,
        angle,
        low: true,
        flash: false,
        warnings: true,
      }
      if (mark[0] !== 12) g.weather = mark[0] % 2 ? '霧' : '雨'
      draw(g, { ...cam, warnings: false })
      const plain = readPixels(gl, 640, 360)
      draw(g, cam)
      const pixels = readPixels(gl, 640, 360)
      let visible = 0
      for (let i = 0; i < pixels.length; i++) if (luma(pixels[i]!) - luma(plain[i]!) > 40) visible++
      return {
        id: a.id,
        name: a.name,
        caption,
        windup,
        visible,
        image: canvas.toDataURL().split(',')[1]!,
      }
    })
  })
  expect(images).toHaveLength(12)
  console.table(
    images.map(({ id, name, caption, windup, visible }) => ({
      id,
      name,
      caption,
      windup,
      visible,
    })),
  )
  await Promise.all(
    images.map(({ id, image }) =>
      writeFile(info.outputPath(id + '.png'), Buffer.from(image, 'base64')),
    ),
  )
  // 木や背面の壁で予告色が消えたり、視線の縁だけが夜間の照明で暗くなったりしない。
  for (const scene of images) {
    const path = ['m1', 'm2', 'm12', 'm13', 'm15'].includes(scene.id)
    expect(scene.visible, scene.name).toBeGreaterThan(path ? 60 : 36)
  }
})
