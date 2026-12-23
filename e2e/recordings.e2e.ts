import { expect } from '@playwright/test'
import { test } from './turn'

test('録音の取得に失敗しても合成音で鳴り、次の操作で読み直す', async ({ page }) => {
  let broken = true
  await page.route(/\.mp3$/, (route) => (broken ? route.abort() : route.continue()))
  await page.goto('/e2e/frames.ts')
  const peak = () =>
    page.evaluate(async () => {
      const { loadRecordings, recordings } = await import('../src/view/samples.ts')
      const { playEffect } = await import('../src/view/sound.ts')
      await loadRecordings()
      const ctx = new OfflineAudioContext(1, 24000, 24000)
      playEffect(ctx, ctx.destination, '呻き声', 0, 1)
      const data = (await ctx.startRendering()).getChannelData(0)
      return { recorded: !!recordings(), peak: data.reduce((m, v) => Math.max(m, Math.abs(v)), 0) }
    })
  const synthetic = await peak()
  expect(synthetic.recorded).toBe(false)
  expect(synthetic.peak).toBeGreaterThan(0.1)
  broken = false
  const recorded = await peak()
  expect(recorded.recorded).toBe(true)
  expect(recorded.peak).toBeGreaterThan(0.1)
})

test('同じ音を続けて鳴らしても波形が重ならず、予告は音量を保つ', async ({ page }) => {
  await page.goto('/e2e/frames.ts')
  const takes = await page.evaluate(async () => {
    const { loadRecordings } = await import('../src/view/samples.ts')
    const { playEffect } = await import('../src/view/sound.ts')
    await loadRecordings()
    const out: Record<string, { pcm: string; loud: number }[]> = {}
    for (const name of ['足音', '呻き声', '戸を叩く', '肉を打つ', '翼をたたむ']) {
      out[name] = []
      for (let i = 0; i < 8; i++) {
        const ctx = new OfflineAudioContext(1, 48000, 24000)
        playEffect(ctx, ctx.destination, name, 0, 1, 'stone', 0)
        // oxlint-disable-next-line no-await-in-loop
        const data = (await ctx.startRendering()).getChannelData(0)
        out[name].push({
          pcm: data.subarray(0, 4000).join(),
          loud: 10 * Math.log10(data.reduce((sum, v) => sum + v * v, 0)),
        })
      }
    }
    return out
  })
  for (const [name, list] of Object.entries(takes)) {
    expect(new Set(list.map((v) => v.pcm)).size, name).toBe(8)
    const loud = list.map((v) => v.loud)
    expect(Math.max(...loud) - Math.min(...loud), name).toBeLessThan(7)
  }
})

test('追われている夜でも予告は環境音から10 dB以上浮き、振り切れない', async ({ page }) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    const { attackVoice } = await import('../src/game/combat.ts')
    const { sound } = await import('../src/game/model.ts')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const { record } = await import('./record.ts')
    await loadRecordings()
    const names = ['歩く死者', '這う死者', '走る死者', '元衛兵', '死んだ猟犬', '黒騎士', '人狼']
    const { ctx } = record(3 + names.length * 3)
    unlock()
    const g = savedVillage()
    g.time = 22 * 3600
    const at = { ...g.spawn, x: g.spawn.x - 5 }
    g.actors = [
      {
        ...at,
        home: at,
        hp: 60,
        items: [],
        angle: 0,
        id: 'a1',
        name: '歩く死者',
        combat: { quarry: 'player' },
      },
    ]
    Object.defineProperty(ctx, 'currentTime', { get: () => g.tick / 30 })
    for (; g.tick < (3 + names.length * 3) * 30 - 1; g.tick++) {
      const turn = (g.tick - 90) / 90
      if (turn >= 0 && Number.isInteger(turn)) sound(g, at, attackVoice(names[turn]!)!, 9)
      listen(g, 30, 0.75, 0.3)
    }
    const mix = await ctx.startRendering()
    const sides = [mix.getChannelData(0), mix.getChannelData(1)]
    const rms = (a: number, b: number) =>
      10 *
      Math.log10(
        sides.reduce(
          (sum, s) => sum + s.subarray(a * 24000, b * 24000).reduce((t, v) => t + v * v, 0),
          0,
        ) /
          ((b - a) * 48000),
      )
    return {
      bed: rms(1.5, 2.9),
      omens: names.map((name, i) => ({
        name,
        above: rms(3 + i * 3, 3.4 + i * 3) - rms(2.4 + i * 3, 2.95 + i * 3),
      })),
      peak: Math.max(...sides.map((s) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0))),
    }
  })
  console.log(result)
  expect(result.bed).toBeGreaterThan(-55)
  expect(result.bed).toBeLessThan(-28)
  expect(result.peak).toBeLessThan(0.99)
  for (const { name, above } of result.omens) expect(above, name).toBeGreaterThan(10)
})
