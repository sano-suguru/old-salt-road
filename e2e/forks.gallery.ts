import { expect } from '@playwright/test'
import { test } from './turn'
import { writeFile } from 'node:fs/promises'

test('分岐と合流の道標を四方から見る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const shots = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start } = await import('../tests/journey.ts')
    const { rise } = await import('../src/world/elevation.ts')
    const { nearby } = await import('../src/world/space.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const { projection } = await import('../src/view/projection.ts')
    const g = start(generate(518), 518, '従士')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    return g.roads.slice(-8, -1).flatMap(({ points }) =>
      points.flatMap((point) => {
        Object.assign(g.player, point)
        const post = nearby(g, point, 3).find((b) => b.id.endsWith('-sign'))!
        return [30, 120, 210, 300].map((angle) => {
          const camera = { x: point.x, y: point.y, angle, k: 24, low: true, alpha: 0, reveal: true }
          draw(g, camera)
          const pixels = readPixels(gl, 640, 360),
            png = canvas.toDataURL().split(',')[1]!
          post.hp = 0
          draw(g, camera)
          const blank = readPixels(gl, 640, 360)
          post.hp = 1
          // 地面に続く足跡や小径脇の積み石が残っても、それだけを道標と数えない。
          const center = projection(angle, camera.k).project(
            post.x - point.x,
            post.y - point.y,
            1.36 + rise(g, point, post),
          )
          let area = 0
          for (let y = -15; y <= 15; y++)
            for (let x = -10; x <= 10; x++) {
              const index = (179 - Math.round(center.y) + y) * 640 + 320 + Math.round(center.x) + x
              if (pixels[index] !== blank[index]) area++
            }
          return { id: post.id, angle, png, area }
        })
      }),
    )
  })
  expect(shots).toHaveLength(56)
  await Promise.all(
    shots.map(({ id, angle, png, area }) => {
      console.log(id, angle, area)
      return writeFile(info.outputPath(id + '-' + angle + '.png'), Buffer.from(png, 'base64'))
    }),
  )
  for (const { id, area } of shots) expect(area, id).toBeGreaterThan(100)
})
test('北へ分かれる獣道で石の道標を読み、画面を回す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(() => {
    const { player, props } = window.road
    const b = props.find((t) => t.id === 'road-DA-1-sign')!
    const trace = props.find((t) => t.id === 'road-DA-1-trace')!
    Object.assign(player, { x: b.x * 0.7 + trace.x * 0.3, y: b.y * 0.7 + trace.y * 0.3 })
  })
  await page.clock.fastForward(134)
  await expect(page.locator('#prompt')).toContainText('石の道標を読む')
  await page.keyboard.press('e')
  await page.clock.fastForward(134)
  await page.screenshot({ path: info.outputPath('read.png') })
  await expect(page.locator('#notice')).toContainText('北の獣道は徒歩')
  const arrows = () =>
    page.locator('#notice i').evaluateAll((rows) =>
      rows.map((el) => {
        const m = new DOMMatrix(getComputedStyle(el).transform)
        return [m.a, m.b]
      }),
    )
  const first = await arrows()
  expect(first).toHaveLength(3)
  expect(first[1]![0]!).toBeGreaterThan(first[2]![0]! + 0.3)
  await page.keyboard.press('f')
  await page.clock.fastForward(134)
  await page.screenshot({ path: info.outputPath('turn.png') })
  const next = await arrows()
  expect(next[1]![1]!).toBeGreaterThan(0)
  expect(next[2]![1]!).toBeGreaterThan(0)
  expect(next[1]![1]!).toBeGreaterThan(next[2]![1]! + 0.1)
})
