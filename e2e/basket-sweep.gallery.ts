import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('巨人の攻撃予告、命中、待機姿勢への復帰を検証する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async (film) => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { pos } = await import('../src/game/model.ts')
    const { generate } = await import('../src/world/land.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { record, encode } = await import('./record.ts')
    const land = generate(518)
    const a = land.actors.find((b) => b.id === 'm3')!
    const g = start({ ...land, actors: [a] }, 518, '従士')
    const p = g.player
    Object.assign(p, { x: 591, y: 1499, floor: a.floor })
    a.angle = Math.atan2(p.y - a.y, p.x - a.x)
    g.time = 21 * 3600
    g.weather = '霧'
    const input = { x: 0, y: 0, aim: pos(a), attack: false, run: false, guard: false, push: false }
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const shots: { name: string; png: string }[] = []
    const events: string[] = []
    const cues = new Set<string>()
    const angle = 210
    const capture = (name: string, facing = angle, k = 24) => {
      draw(g, { x: p.x, y: p.y, k, angle: facing, alpha: 0, reveal: true, low: true, flash: false })
      shots.push({ name, png: canvas.toDataURL().split(',')[1]! })
    }
    const { ctx, count } = record(3)
    unlock()
    const stops = Array.from({ length: 89 }, (_, i) => ctx.suspend((i + 1) / 30))
    listen(g, angle, 0.73, 0.27)
    const mix = ctx.startRendering()
    const changes: number[] = []
    let first = -1,
      strike = -1,
      returned = -1
    for (let i = 0; i < 90; i++) {
      if (i) {
        // oxlint-disable-next-line no-await-in-loop
        await stops[i - 1]
        const before = p.hp
        step(g, input)
        if (p.hp < before) changes.push(g.tick)
        const cue = listen(g, angle, 0.73, 0.27)
        if (cue) cues.add(cue)
        // oxlint-disable-next-line no-await-in-loop
        await ctx.resume()
      }
      if (a.windup === 36 && first < 0) first = g.tick
      if (a.cooldown === 48) strike = g.tick
      if (strike > 0 && !a.cooldown && returned < 0) returned = g.tick
      if (film) capture('roll-' + String(i).padStart(3, '0'))
      if ((a.windup && [36, 18, 2].includes(a.windup)) || a.cooldown === 48)
        for (const view of [30, 120, 210, 300]) capture('arm-' + (a.windup ?? 0) + '-' + view, view)
      if (a.windup === 18 || a.windup === 2)
        for (const view of [30, 120, 210, 300]) capture('far-' + a.windup + '-' + view, view, 12)
      for (const n of g.noises) if (n.tick === g.tick) events.push(g.tick + ' ' + n.name)
    }
    return {
      shots,
      cues: [...cues],
      events,
      first,
      strike,
      returned,
      hp: p.hp,
      changes,
      voices: count(),
      pcm: encode(await mix),
    }
  }, !!process.env.OSR_BASKET)
  const { shots, pcm, ...report } = result
  console.log(report)
  await Promise.all(
    shots.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  await writeFile(info.outputPath('sweep.pcm'), Buffer.from(pcm, 'base64'))
  expect(report.first).toBeGreaterThan(0)
  expect(report.strike).toBe(report.first + 36)
  expect(report.returned).toBe(report.strike + 48)
  expect(report.changes).toEqual([report.strike])
  expect(Math.floor(report.hp)).toBe(71)
  expect(report.voices).toBeGreaterThan(0)
  expect(report.cues.join(' ')).toContain('左奥・籠が軋む')
})
