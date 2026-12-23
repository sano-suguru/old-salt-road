import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
test('アルブルック村での軽装、構え、着替えと再出発', async ({ page }, info) => {
  await page.goto('/e2e/poses.ts')
  const shots = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start, step } = await import('../tests/journey.ts')
    const { stack } = await import('../src/game/catalog.ts')
    const { kit } = await import('../tests/journey.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const canvas = document.createElement('canvas')
    canvas.height = 360
    canvas.width = 640
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const g = start(generate(518), 518, '従士')
    const aim = { ...g.spawn, x: g.spawn.x + 12 }
    const input = { x: 0, y: 0, guard: false, attack: false, run: false, push: false, aim }
    const photos: Record<string, string> = {}
    function shoot(key: string, angle: number, k: number) {
      const p = g.player
      const state = JSON.stringify(p)
      draw(g, { x: p.x, y: p.y, k, angle, low: false, alpha: 0, reveal: true })
      if (JSON.stringify(p) !== state || gl.getError()) throw Error('装備描画 ' + key)
      photos[key] = canvas.toDataURL().split(',')[1]!
    }
    for (const job of ['従士', '弓兵', '工兵', '修道騎士'] as const) {
      g.player = start(
        { spawn: g.spawn, actors: [], props: [], houses: [], roads: [] },
        518,
        job,
      ).player
      for (let i = 0; i < 12; i++) step(g, input)
      shoot(job, 30, 20)
      for (let i = 0; i < 18; i++) step(g, { ...input, guard: true })
      shoot(job + '構え', 120, 24)
    }
    const p = g.player
    p.items = kit('従士')
    p.job = '従士'
    p.items = p.items.filter((s) => s.slot !== 'armor')
    p.items.push(
      { ...stack('cap', 'helmet'), slot: 'head' },
      { ...stack('armor', 'mail'), slot: 'armor' },
    )
    step(g, input)
    shoot('鎖', 120, 24)
    p.items = kit('従士', true)
    step(g, input)
    shoot('粗衣', 120, 24)
    return photos
  })
  expect(Object.keys(shots)).toHaveLength(10)
  await Promise.all(
    Object.entries(shots).map(([key, body]) =>
      writeFile(info.outputPath(key + '.png'), Buffer.from(body, 'base64')),
    ),
  )
})

test('アルブルック村で鉄槌を運んで打つ', async ({ page }, info) => {
  await page.goto('/e2e/poses.ts')
  const frames = await page.evaluate(async () => {
    const { generate } = await import('../src/world/land.ts')
    const { start, step } = await import('../tests/journey.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { Motion } = await import('../src/view/motion.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const g = start(generate(518), 518, '修道騎士')
    const p = g.player,
      motion = new Motion()
    const aim = { x: p.x + 9, y: p.y, floor: p.floor }
    const result = []
    for (let tick = 1; tick <= 57; tick++) {
      motion.capture(g)
      step(g, {
        x: tick <= 27 ? 1 : 0,
        y: 0,
        run: false,
        attack: tick === 28,
        guard: false,
        push: false,
        aim,
      })
      if (tick <= 27 ? tick % 3 !== 0 : tick % 2 !== 1) continue
      if (tick <= 27 && !p.moving) throw Error('前進を妨げる障害')
      const at = motion.sample(p, 0)
      draw(g, { motion, x: at.x, y: at.y, k: 24, angle: 30, alpha: 0, reveal: true, low: false })
      if (gl.getError()) throw Error('鉄槌の描画')
      result.push({
        tick,
        wind: p.windup,
        sweep: p.combat?.swing?.elapsed,
        image: canvas.toDataURL().split(',')[1]!,
      })
    }
    return result
  })
  expect(frames.some((f) => f.wind)).toBe(true)
  expect(frames.some((f) => f.sweep)).toBe(true)
  await Promise.all(
    frames.map(({ tick, image }) =>
      writeFile(info.outputPath(String(tick) + '.png'), Buffer.from(image, 'base64')),
    ),
  )
})
