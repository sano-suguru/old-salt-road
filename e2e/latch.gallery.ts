import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

for (const windowSide of [true, false]) {
  test('08D 猟師宅で聞く掛け金　' + (windowSide ? '窓の外' : '戸の外'), async ({ page }, info) => {
    await page.goto('/e2e/hazards.ts')
    const result = await page.evaluate(async (byWindow) => {
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { start, step } = await import('../src/game/simulation.ts')
      const { listen, unlock } = await import('../src/view/audio.ts')
      const { record, encode } = await import('./record.ts')
      // 猟師宅の裏木戸は横木を残し、窓と正面戸はそのまま。他の動物の声を除く。
      const land = valley518()
      land.actors = land.actors.filter((a) => a.name === '人狼')
      const g = start(land, 518, '従士')
      g.time = 20 * 3600
      Object.assign(g.player, byWindow ? { x: 461.5, y: 465 } : { x: 466, y: 469.3 })
      const { ctx, count } = record(7)
      unlock()
      Object.defineProperty(ctx, 'currentTime', { get: () => g.tick / 30 })
      const hear = () => listen(g, 30, 0.65, 0.3)
      hear()
      const notes: string[] = []
      let repeated = 0
      const input = {
        x: 0,
        y: 0,
        attack: false,
        guard: false,
        run: false,
        push: false,
        aim: g.player,
      }
      for (let tick = 0; tick < 200; tick++) {
        step(g, input)
        const before = count(),
          caption = hear(),
          current = count()
        if (current !== before) notes.push(g.tick + ' ' + caption)
        if (caption !== hear() || current !== count()) repeated++
      }
      const buffer = await ctx.startRendering()
      const level = (tick: number, begin: number, end: number) => {
        let power = 0
        const at = tick * 800 + Math.round(begin * 24000)
        const until = tick * 800 + Math.round(end * 24000)
        for (let ch = 0; ch < 2; ch++) {
          const samples = buffer.getChannelData(ch)
          for (let i = at; i < until; i++) power += samples[i]! ** 2
        }
        return Math.sqrt(power / (until - at) / 2)
      }
      const profile = (tick: number) => [
        level(tick, 0, 0.04),
        level(tick, 0.13, 0.17),
        level(tick, 0.19, 0.23),
        level(tick, 0.67, 0.8),
      ]
      return {
        pcm: encode(buffer),
        notes,
        repeated,
        played: count(),
        breath: profile(95),
        latch: profile(131),
      }
    }, windowSide)
    const { pcm, ...report } = result
    console.log(report)
    await writeFile(
      info.outputPath(windowSide ? 'window.pcm' : 'door.pcm'),
      Buffer.from(pcm, 'base64'),
    )
    expect(report.repeated).toBe(0)
    expect(report.played).toBe(report.notes.length)
    expect(report.notes).toContain(
      windowSide ? '131 右手前・掛け金が鳴る' : '131 右奥・掛け金が鳴る',
    )
    // 二打とも間の音量より6 dB以上強い。
    expect(Math.min(report.latch[0]!, report.latch[2]!)).toBeGreaterThan(report.latch[1]! * 2)
    if (windowSide) {
      expect(report.notes).toContain('95 右・窓の外の息')
      // 息の立ち上がりは緩く、金属二打のあとにも息ならまだ聞こえている。
      expect(report.breath[1]).toBeGreaterThan(report.breath[0]! * 1.3)
      expect(report.breath[3]).toBeGreaterThan(report.latch[3]! * 1.5)
    } else expect(report.notes).toContain('164 右奥・掛け金が外れる')
  })
}
