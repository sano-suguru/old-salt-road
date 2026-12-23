import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('雨の浅瀬で足を止め、屋根の下で戸越しに鉄輪を聞く', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const report = await page.evaluate(async () => {
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { sound } = await import('../src/game/model.ts')
    const { record, encode } = await import('./record.ts')
    const { ctx, count } = record(14)
    unlock()
    const g = savedVillage()
    const p = g.player
    Object.assign(p, { x: 557, y: 1540 })
    g.weather = '雨'
    listen(g, 30, 0.65, 0.3)
    const cues: string[] = []
    const tick = [13, 23, 26, 39, 52, 59, 65, 78, 91, 125, 160, 190, 220, 235, 259]
    const wait = tick.map((t) => ctx.suspend(t / 30))
    const mix = ctx.startRendering()
    const door = { ...g.props[0]!, id: 'gate', name: '木戸', kind: 'door' as const, open: true }
    for (const [i, t] of tick.entries()) {
      // oxlint-disable-next-line no-await-in-loop
      await wait[i]
      // 浅瀬の六歩は通常の30 Hz更新。その後は自作の屋根と戸を置いた音響検査用の地点。
      while (g.tick < t && g.tick < 90) {
        step(g, { x: 1, y: 0, aim: p, run: false, guard: false, attack: false, push: false })
      }
      g.tick = t
      if (t === 59) sound(g, { ...p, x: p.x - 7 }, '蹄が地面を掻く', 12)
      if (t === 125) {
        Object.assign(p, g.spawn)
        Object.assign(door, { x: p.x + 1, w: 0.2 })
        g.props = [door, { ...door, id: 'shelter', name: '屋根', kind: 'roof', x: p.x, w: 2, h: 2 }]
      }
      if (t === 160 || t === 190 || t === 220) {
        door.open = t === 160
        sound(g, { ...p, x: p.x + 2 }, '鉄輪が鳴る', 9)
      }
      if (t === 235) g.props[1]!.hp = 0
      const muted = t === 220
      const read = () => listen(g, 30, muted ? 0 : 0.65, muted ? 0 : 0.3)
      cues.push(read())
      read()
      // oxlint-disable-next-line no-await-in-loop
      await ctx.resume()
    }
    return { pcm: encode(await mix), played: count(), cues }
  })
  const pcm = Buffer.from(report.pcm, 'base64')
  await writeFile(info.outputPath('ford.pcm'), pcm)
  const { played, cues } = report
  expect(played).toBe(9)
  expect(cues.slice(0, 5)).toEqual(Array(5).fill('足元・水音'))
  expect(cues.slice(5, 8)).toEqual(Array(3).fill('左奥・蹄が地面を掻く'))
  expect(cues.slice(10, 13)).toEqual(Array(3).fill('右手前・鉄輪が鳴る'))
  // ステレオPCMの左右差、強さ、1標本ずつの差の強さ（高域の目安）。
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 2)
  function measure(a: number, b: number) {
    let left = 0,
      right = 0,
      variation = 0
    const start = Math.round(a * 24000) * 2,
      end = Math.round(b * 24000) * 2
    for (let i = start; i < end; i += 2) {
      left += samples[i]! ** 2
      right += samples[i + 1]! ** 2
      variation += (samples[i + 1]! - samples[i - 1]!) ** 2
    }
    return {
      db: 10 * Math.log10((left + right) / (end - start) / 32767 ** 2),
      pan: 10 * Math.log10(right / left),
      highs: 10 * Math.log10(variation / right),
    }
  }
  const outside = measure(3.75, 4.15),
    roof = measure(4.8, 5.25)
  const horse = measure(1.97, 2.13),
    open = measure(5.35, 5.62),
    closed = measure(6.35, 6.62)
  console.log({ outside, roof, horse, open, closed })
  expect(roof.db).toBeLessThan(outside.db - 6)
  expect(horse.pan).toBeLessThan(-4)
  expect(closed.pan).toBeGreaterThan(4)
  expect(closed.db).toBeLessThan(open.db - 5)
  expect(closed.highs).toBeLessThan(open.highs - 3)
  expect(measure(7.72, 7.8).db).toBeLessThan(-95)
  // 以前は4秒ごとに同じ雨の波形が繰り返され、左右の波形も一致していた。
  function correlation(offset: number) {
    let x = 0,
      y = 0,
      xy = 0
    for (let i = 9 * 48000; i < 10 * 48000; i += 2) {
      const a = samples[i]!,
        b = samples[i + offset]!
      x += a * a
      y += b * b
      xy += a * b
    }
    return xy / Math.sqrt(x * y)
  }
  expect(Math.abs(correlation(1))).toBeLessThan(0.85)
  expect(Math.abs(correlation(4 * 48000))).toBeLessThan(0.2)
})

test('近づく死者と巡回する軍馬の足運びを聞き、敵の聴覚には戻さない', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { record, encode } = await import('./record.ts')
    const { ctx, count } = record(8)
    unlock()
    function yard(horse: boolean) {
      const g = savedVillage()
      g.props = []
      g.time = 22 * 3600
      const at = { ...g.spawn, x: g.spawn.x + (horse ? 6 : -6) }
      g.actors = [
        {
          ...at,
          home: at,
          hp: 60,
          items: [],
          angle: 0,
          id: 'a1',
          name: horse ? '首のない軍馬' : '歩く死者',
        },
      ]
      return g
    }
    // 毎tickで止めずに、同じ録音に8秒分の発音時刻を予約する。
    const g = yard(false)
    Object.defineProperty(ctx, 'currentTime', { get: () => g.tick / 30 })
    listen(g, 30, 0.65, 0.3)
    const notes: string[] = []
    const sounds = new Set<string>()
    for (let i = 1; i < 240; i++) {
      if (i === 120) g.actors = yard(true).actors
      step(g, { x: 0, y: 0, aim: g.player, run: false, guard: false, attack: false, push: false })
      for (const n of g.noises) sounds.add(n.name)
      const before = count()
      const cue = listen(g, 30, 0.65, 0.3)
      listen(g, 30, 0.65, 0.3)
      if (count() > before) notes.push(i + ':' + cue)
    }
    return {
      pcm: encode(await ctx.startRendering()),
      played: count(),
      notes,
      sounds: Array.from(sounds),
    }
  })
  const { played, notes, sounds } = result
  console.log({ played, notes, sounds })
  await writeFile(info.outputPath('steps.pcm'), Buffer.from(result.pcm, 'base64'))
  expect(played).toBe(notes.length)
  expect(notes.filter((v) => v.endsWith('左奥・足を引きずる'))).toHaveLength(5)
  expect(notes.join()).toContain('呻き声')
  expect(notes.filter((v) => v.endsWith('右手前・蹄の音'))).toHaveLength(9)
  expect(sounds).toEqual(['呻き声', '負傷'])
})
