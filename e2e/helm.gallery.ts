import { expect } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { test } from './turn'

test('08C　砦の戦いを再生して、甲冑の崩れ方と長柄斧を四方から見る', async ({ page }, info) => {
  const source = await readFile('coverage/expedition/knight.json', 'utf8')
  const animate = process.env.OSR_HELM === '1'
  await page.goto('/e2e/frames.ts')
  const outcome = await page.evaluate(
    async ({ saved, movie }) => {
      const { challenge } = await import('../tests/gate.ts')
      const { parse } = await import('../src/save/check.ts')
      const { step } = await import('../src/game/simulation.ts')
      const { createScene } = await import('../src/view/scene.ts')
      const { listen, unlock } = await import('../src/view/audio.ts')
      const { record, encode } = await import('./record.ts')
      function battle() {
        const g = parse(saved)
        const knight = g.actors.find((a) => a.name === '黒騎士')!
        const next = () =>
          step(
            g,
            knight.hp
              ? challenge(g.player, knight)
              : {
                  x: 0,
                  y: 0,
                  run: false,
                  guard: false,
                  attack: false,
                  push: false,
                  aim: knight,
                },
          )
        return { g, knight, next }
      }
      const trial = battle()
      for (let i = 0; i < 2300 && trial.knight.hp && trial.g.player.hp; i++) trial.next()
      if (trial.knight.hp || !trial.g.player.hp) throw Error('砦の決着前に中断')
      const death = trial.g.tick
      const { g, knight, next } = battle()
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 360
      const draw = createScene(
        canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!,
      )
      const shots: { name: string; png: string }[] = []
      function snap(name: string, angle = 30, k = 24, low = false) {
        draw(g, { x: g.player.x, y: g.player.y, k, angle, alpha: 0, low })
        shots.push({ name, png: canvas.toDataURL().split(',')[1]! })
      }
      let sampled = false
      while (g.tick < death - 30) {
        if (!sampled && knight.windup === 30) sampled = true
        if (
          sampled &&
          knight.windup &&
          [30, 16, 8, 4].includes(knight.windup) &&
          !shots.some((shot) => shot.name === 'strike')
        )
          snap('swing-' + knight.windup)
        if (
          sampled &&
          (knight.cooldown === 33 || knight.cooldown === 60) &&
          !shots.some((shot) => shot.name === 'strike')
        )
          snap('strike')
        next()
      }
      if (g.tick > death - 30) throw Error('戦いが一秒に満たない')
      const { ctx, count } = record(3)
      unlock()
      const cues = new Set<string>()
      const read = () => {
        const cue = listen(g, 30, 0.72, 0.29)
        if (cue) cues.add(cue)
      }
      const events: string[] = []
      read()
      const stops = Array.from({ length: 89 }, (_, i) => ctx.suspend((i + 1) / 30))
      const mix = ctx.startRendering()
      for (let i = 0; i < 90; i++) {
        if (i) {
          // oxlint-disable-next-line no-await-in-loop
          await stops[i - 1]
          next()
          read()
          // oxlint-disable-next-line no-await-in-loop
          await ctx.resume()
        }
        if (movie) snap('roll-' + String(i).padStart(3, '0'))
        const offset = g.tick - death
        if ([-1, 0, 4, 8, 13, 18, 22, 29, 35, 47, 59].includes(offset)) snap('pose-' + offset)
        if (offset === -1 || offset === 59)
          for (const angle of [30, 120, 210, 300])
            for (const k of [12, 16, 24])
              snap((offset === -1 ? 'up' : 'down') + '-' + angle + '-' + k, angle, k, k === 12)
        for (const n of g.noises) if (n.tick === g.tick) events.push(offset + ' ' + n.name)
      }
      const axe = knight.items.find((s) => s.item === 'poleaxe')!
      const state = {
        death,
        hp: knight.hp,
        wear: axe.wear,
        survived: g.player.hp,
        x: knight.x,
        y: knight.y,
      }
      const pcm = encode(await mix)
      knight.items = knight.items.filter((s) => s !== axe)
      snap('taken')
      return { shots, state, pcm, events, cues: [...cues], voices: count() }
    },
    { saved: source, movie: animate },
  )
  const { shots, pcm, ...report } = outcome
  console.log(report)
  await Promise.all(
    shots.map(({ name, png }) =>
      writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64')),
    ),
  )
  await writeFile(info.outputPath('helm.pcm'), Buffer.from(pcm, 'base64'))
  expect(report.state.hp).toBe(0)
  expect(report.state.survived).toBeGreaterThan(0)
  expect(report.state.wear).toBeGreaterThan(0)
  expect(report.events.filter((name) => name.endsWith(' 甲冑が崩れる'))).toEqual(['0 甲冑が崩れる'])
  const before = shots.find((shot) => shot.name === 'down-30-24')!
  const after = shots.find((shot) => shot.name === 'taken')!
  expect(before.png).not.toBe(after.png)
  expect(report.voices).toBeGreaterThan(0)
})
