import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('門楼と見張り塔の手前に立ち、上層の陰でも輪郭で位置が分かる', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const photos = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../src/game/simulation.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { surveyor, overlap } = await import('./visibility.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = surveyor(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const g = start(valley518(), 518, '工兵')
    const pictures = []
    for (const h of g.houses.filter((b) => b.name === '門楼' || b.name === '塔')) {
      for (const angle of [30, 120, 210, 300]) {
        const a = (angle * Math.PI) / 180
        const shop = h.id === 'E-h41' && angle === 120
        const d = h.id === 'B-h1' ? 11.9 : 13.4
        const x = shop ? 1566.86 : h.x - Math.sin(a) * d
        const y = shop ? 1527.62 : h.y - Math.cos(a) * d
        Object.assign(g.player, { x, y })
        if (blocked(g, g.player)) continue
        const k = shop ? 24 : 20
        const camera = { x, y, k, angle, alpha: 0, reveal: true, low: false }
        const frame = draw(g, camera)
        const png = canvas.toDataURL().split(',')[1]!
        const background = draw(g, camera, true)
        const { body, hidden, face, covered } = overlap(k, frame, background, frame, background)
        pictures.push({ id: h.id, k, angle, visible: body - hidden, head: face - covered, png })
      }
    }
    return pictures
  })
  console.table(photos.map(({ id, k, angle, visible, head }) => ({ id, k, angle, visible, head })))
  await Promise.all(
    photos.map(({ id, angle, png }) =>
      writeFile(info.outputPath(id + '-' + angle + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  expect(photos.length).toBeGreaterThan(15)
  expect(photos.some(({ id, angle }) => id === 'E-h41' && angle === 120)).toBe(true)
  for (const { visible, head, k } of photos) {
    // 覆われても、網目の輪郭が半分の画素に残る。
    expect(head).toBeGreaterThan(k * k * 0.03)
    expect(visible).toBeGreaterThan(k * k * 0.17)
  }
})
