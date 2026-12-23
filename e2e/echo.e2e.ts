import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'
import ecology from '../data/ecology.json' with { type: 'json' }

test('砦で降下予告中に振り向くと羽音の左右が字幕とともに変わる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.addInitScript(() => {
    // 出力先をオフラインにし、実機の描画速度にかかわらず同じ時点で向き直る。
    Object.assign(window, {
      AudioContext: class extends OfflineAudioContext {
        constructor() {
          super(2, 48000, 24000)
          Object.assign(window, { recording: this })
        }
      },
    })
  })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  await page.getByLabel('環境音').press('Home')
  await page.getByLabel('効果音').press('Home')
  await click('軽量描画　切')
  await click('音の字幕　切')
  await page.reload()
  await click('設定')
  await expect(page.getByLabel('効果音')).toHaveValue('0')
  await expect(page.getByLabel('環境音')).toHaveValue('0')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  // 村からの余韻を混ぜず、効果音だけを75%にする。
  await page.keyboard.press('Escape')
  await click('設定')
  const effects = page.getByLabel('効果音')
  await effects.press('End')
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 5; i++) await effects.press('ArrowLeft')
  await expect(effects).toHaveValue('75')
  await expect(page.getByLabel('環境音')).toHaveValue('0')
  await click('戻る')
  await click('再開')
  const at = await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const g = window.road
    Object.assign(g.player, { x: 1480, y: 380 })
    g.time = 15 * 3600
    const wing = g.actors.find((a) => a.name === 'ワイバーン')!
    for (let i = 0; i < 450 && wing.combat?.flight?.phase !== 'warn'; i++)
      step(g, { x: 0, y: 0, aim: g.player, attack: false, guard: false, push: false, run: false })
    // 発生した降下音だけを録る。
    g.noises = g.noises.filter((n) => n.name === '翼をたたむ' && n.tick === g.tick)
    return { n: g.noises, windup: wing.windup }
  })
  expect(at.windup).toBe(48)
  expect(at.n).toHaveLength(1)
  await page.clock.fastForward(35)
  const caption = page.locator('#caption')
  const before = await caption.textContent()
  await page.screenshot({ path: info.outputPath('front.png') })
  const recording = await page.evaluateHandle(async () => {
    if (!('recording' in window) || !(window.recording instanceof OfflineAudioContext))
      throw Error('録音開始')
    const ctx = window.recording
    const gate = ctx.suspend(0.45)
    const buffer = ctx.startRendering()
    await gate
    return { buffer, ctx }
  })
  // 約0.45秒の予告を見てから、同じ固定更新で二度右旋回する。
  await page.clock.fastForward(134)
  await page.clock.fastForward(134)
  await page.clock.fastForward(134)
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  await page.clock.fastForward(35)
  const after = await caption.textContent()
  await page.screenshot({ path: info.outputPath('back.png') })
  await page.keyboard.press('Tab')
  await page.clock.fastForward(35)
  await expect(page.locator('#danger')).toHaveText('左手前・翼をたたむ')
  await page.screenshot({ path: info.outputPath('danger.png') })
  const { first, last, pcm } = await recording.evaluate(async ({ buffer, ctx }) => {
    await ctx.resume()
    const mix = await buffer
    const left = mix.getChannelData(0),
      right = mix.getChannelData(1)
    function balance(start: number, end: number) {
      const energy = (samples: Float32Array) =>
        samples
          .subarray(start * ctx.sampleRate, end * ctx.sampleRate)
          .reduce((sum, s) => sum + s * s, 0)
      return 10 * Math.log10(energy(right) / energy(left))
    }
    const bytes = new Int16Array(mix.length * 2)
    for (let i = 0; i < mix.length; i++) {
      bytes[2 * i] = Math.round(left[i]! * 32767)
      bytes[2 * i + 1] = Math.round(right[i]! * 32767)
    }
    let binary = ''
    const data = new Uint8Array(bytes.buffer)
    for (let i = 0; i < data.length; i += 8192)
      binary += String.fromCharCode(...data.subarray(i, i + 8192))
    return { first: balance(0.08, 0.4), last: balance(0.55, 1.25), pcm: btoa(binary) }
  })
  await writeFile(info.outputPath('turn.pcm'), Buffer.from(pcm, 'base64'))
  console.log({ before, after, first, last })
  expect(before).toBe('右奥・翼をたたむ')
  expect(after).toBe('左手前・翼をたたむ')
  expect(first).toBeGreaterThan(3)
  expect(last).toBeLessThan(-3)
})

test('人型四種と怪物十二種の予告音を録音し、消音中の方向字幕と照合する', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const roster = [
    '歩く死者',
    '這う死者',
    '走る死者',
    '元衛兵',
    ...ecology.species.map((a) => a.name),
  ]
  const results = await page.evaluate(async (names) => {
    const { attackVoice } = await import('../src/game/combat.ts')
    const { playEffect } = await import('../src/view/sound.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const { listen } = await import('../src/view/audio.ts')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    // 1回の合成で音ごとに別チャンネルへ送り、風音用のバッファも使い回す。
    const ctx = new OfflineAudioContext(names.length, 48000, 24000)
    const channels = ctx.createChannelMerger(names.length)
    channels.connect(ctx.destination)
    const cues = names.map((name, i) => {
      const cue = attackVoice(name)
      if (!cue) throw Error(name)
      const g = savedVillage()
      g.noises.push({ ...g.spawn, x: g.spawn.x - 2, name: cue, radius: 9, tick: 0 })
      const text = listen(g, 30, 0, 0, true)
      const lane = ctx.createGain()
      lane.connect(channels, 0, i)
      playEffect(ctx, lane, cue, 0, 1)
      return { name, cue, text }
    })
    const mix = await ctx.startRendering()
    return cues.map(({ name, cue, text }, i) => {
      const samples = mix.getChannelData(i)
      let peak = 0,
        energy = 0
      for (const v of samples) {
        peak = Math.max(peak, Math.abs(v))
        energy += v * v
      }
      const bytes = new Uint8Array(Int16Array.from(samples, (v) => Math.round(v * 32767)).buffer)
      let binary = ''
      for (let j = 0; j < bytes.length; j += 8192)
        binary += String.fromCharCode(...bytes.subarray(j, j + 8192))
      return { name, cue, text, peak, energy, pcm: btoa(binary) }
    })
  }, roster)
  await writeFile(
    info.outputPath('voices.pcm'),
    Buffer.concat(results.map((r) => Buffer.from(r.pcm, 'base64'))),
  )
  expect(new Set(results.map((r) => r.cue)).size).toBe(16)
  expect(new Set(results.map((r) => r.pcm)).size).toBe(16)
  for (const { name, cue, text, peak, energy } of results) {
    console.log(name, cue, peak.toFixed(3), (10 * Math.log10(energy / 24000)).toFixed(1))
    expect(text).toBe('左奥・' + cue)
    expect(peak).toBeGreaterThan(0.1)
    expect(peak).toBeLessThan(1)
  }
})
