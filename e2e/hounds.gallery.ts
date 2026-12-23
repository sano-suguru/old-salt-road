import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('両側から近づく猟犬。最初の吠え声、走る鉄輪、身を縮める予告', async ({ page }, info) => {
  await page.goto('/e2e/hazards.ts')
  const result = await page.evaluate(async () => {
    const { start, step } = await import('../src/game/simulation.ts')
    const { at } = await import('../src/world/terrain.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { record, encode } = await import('./record.ts')
    const actors = [510, 530].map((x, i) => {
      const home = at(x, 1510)
      return {
        x,
        y: home.y,
        floor: home.floor,
        home,
        id: 'm' + (i + 7),
        name: '死んだ猟犬',
        hp: 30,
        items: [],
        angle: i * Math.PI,
      }
    })
    const g = start({ spawn: at(520, 1510), actors, props: [], roads: [], houses: [] }, 518, '従士')
    g.time = 14 * 3600
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const draw = createScene(
      canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
    )
    const { ctx, count } = record(5)
    unlock()
    Object.defineProperty(ctx, 'currentTime', { get: () => g.tick / 30 })
    const hear = () => listen(g, 30, 0.75, 0.25)
    hear()
    let repeated = 0
    const notes: string[] = []
    const barks: number[] = []
    const hits: number[] = []
    const frames: { tick: number; image: string }[] = []
    for (let i = 1; i <= 142; i++) {
      step(g, { x: 0, y: 0, aim: g.player, run: false, guard: false, attack: false, push: false })
      for (const n of g.noises) {
        if (n.tick !== i) continue
        if (n.name === '吠え声') barks.push(i)
        if (n.name === '負傷') hits.push(i)
      }
      const before = count()
      const cue = hear()
      const played = count()
      if (played > before) notes.push(i + ' ' + cue)
      if (hear() !== cue || played !== count()) repeated++
      if (i === 48 || i === 95) {
        draw(g, {
          x: g.player.x,
          y: g.player.y,
          k: 24,
          angle: 30,
          low: true,
          alpha: 0,
          reveal: true,
        })
        frames.push({ tick: i, image: canvas.toDataURL().split(',')[1]! })
      }
    }
    const buffer = await ctx.startRendering()
    // 1 tickは800標本。各発音から145 msの左右の二乗和を比較する。
    const balance = [1, 18, 33, 48, 63, 78, 88, 119].map((tick) => {
      const energy = (channel: number) =>
        buffer
          .getChannelData(channel)
          .subarray(tick * 800, tick * 800 + 3480)
          .reduce((sum, v) => sum + v * v, 0)
      return 10 * Math.log10(energy(0) / energy(1))
    })
    return { pcm: encode(buffer), notes, frames, barks, hits, balance, repeated, played: count() }
  })
  const { pcm, frames, ...report } = result
  await writeFile(info.outputPath('hounds.pcm'), Buffer.from(pcm, 'base64'))
  await Promise.all(
    frames.map((f) => writeFile(info.outputPath(f.tick + '.png'), Buffer.from(f.image, 'base64'))),
  )
  console.log(report)
  expect(report.repeated).toBe(0)
  expect(report.barks).toEqual([1])
  expect(report.hits).toEqual([102, 133])
  expect(report.played).toBe(report.notes.length)
  expect(report.balance.map((db) => Math.sign(db))).toEqual([-1, 1, -1, 1, -1, 1, -1, 1])
  expect(Math.min(...report.balance.map(Math.abs))).toBeGreaterThan(3)
  expect(report.notes.filter((n) => n.includes('首輪の音'))).toHaveLength(5)
  expect(report.notes.filter((n) => n.includes('鉄輪が鳴る'))).toHaveLength(2)
})
