import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('08G　水を飲む、岸から誘う、引かれる、水馬が戻る音を区別する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { playEffect } = await import('../src/view/sound.ts')
    const { record, encode } = await import('./record.ts')
    const sounds = ['水を飲む', '石の着水音', '棒で水を打つ', '水しぶき', '着水音']
    const { ctx, count } = record(sounds.length * 2)
    // 音量と位置をそろえ、毎回同じ雑音バッファの位置から録音する。
    let t = 0
    Object.defineProperty(ctx, 'currentTime', { get: () => t })
    for (const sound of sounds) {
      playEffect(ctx, ctx.destination, sound, 0, 1)
      t += 2
    }
    const rendered = await ctx.startRendering()
    const mono = rendered.getChannelData(0)
    const stats = sounds.map((name, i) => {
      const samples = mono.subarray(i * 48000, (i + 1) * 48000)
      let energy = 0,
        variation = 0,
        peak = 0,
        last = 0
      for (let j = 1; j < samples.length; j++) {
        const value = samples[j]!
        energy += value ** 2
        variation += (value - samples[j - 1]!) ** 2
        peak = Math.max(peak, Math.abs(value))
        if (Math.abs(value) > 0.0005) last = j / 24000
      }
      return { name, peak, last, rough: variation / energy }
    })
    return { pcm: encode(rendered), stats, count: count() }
  })
  const audio = Buffer.from(result.pcm, 'base64')
  await writeFile(info.outputPath('river.pcm'), audio)
  console.log(result.stats)
  expect(result.count).toBe(5)
  // 開始位置の丸め差でもPCMは変わるため、有音時間と帯域の差を判定する。
  const [drink, stone, pole, pull, horse] = result.stats
  const order = [stone!, pole!, pull!, horse!, drink!]
  for (let i = 1; i < order.length; i++) {
    expect(order[i]!.last - order[i - 1]!.last).toBeGreaterThan(0.09)
  }
  // 1標本ごとの差分のエネルギーで、高い雫と低い着水を区別する。
  expect(stone!.rough).toBeGreaterThan(horse!.rough * 2)
  for (const part of result.stats) {
    expect(part.peak).toBeGreaterThan(0.1)
    expect(part.peak).toBeLessThan(0.75)
  }
})
