import { expect, type Page } from '@playwright/test'
import { test } from './turn'

test('鐘の左右と余韻を実際に合成し、消音中や視点回転後も字幕は残す', async ({ page }) => {
  await page.route('**/audio-test.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>音声</title>' }),
  )
  await page.goto('/audio-test.html')
  const result = await page.evaluate(async () => {
    const path = '/src/view/audio.ts',
      source = '/src/view/sound.ts',
      fixture = '/tests/saveFixture.ts'
    const { listen, silence, unlock }: typeof import('../src/view/audio') = await import(path)
    const { playEffect }: typeof import('../src/view/sound') = await import(source)
    const { savedVillage }: typeof import('../tests/saveFixture') = await import(fixture)
    const ctx = new OfflineAudioContext(2, 48000, 24000)
    playEffect(ctx, ctx.destination, '前庭の鐘', -0.6, 1)
    const buffer = await ctx.startRendering()
    function energy(channel: number, offset: number) {
      return buffer
        .getChannelData(channel)
        .subarray(offset, offset + 12000)
        .reduce((sum, sample) => sum + sample * sample, 0)
    }
    const g = savedVillage()
    g.noises.push({ ...g.spawn, x: g.spawn.x - 3, tick: 0, name: '前庭の鐘', radius: 32 })
    const muted = listen(g, 30, 0, 0)
    unlock()
    const rotated = listen(g, 210, 1, 0.3)
    g.tick = 50
    const expired = listen(g, 30, 1, 0.3)
    silence()
    return {
      muted,
      rotated,
      expired,
      left: energy(0, 0),
      right: energy(1, 0),
      tail: energy(0, 36000),
    }
  })
  expect(result.muted).toBe('左奥・前庭の鐘')
  expect(result.rotated).toBe('右手前・前庭の鐘')
  expect(result.expired).toBe('')
  expect(result.left).toBeGreaterThan(result.right)
  expect(result.right).toBeGreaterThan(0)
  expect(result.tail).toBeGreaterThan(0)
  expect(result.tail).toBeLessThan(result.left / 10)
})

// 録音と、読み込み前に使う合成音の両方を同じ基準で確かめる。
const takes = [
  [true, '録音で、'],
  [false, '合成音で、'],
] as const
// 同じ条件で左右に一音ずつ割り当て、音量に依存しない高域の強さと減衰時間を比べる。
async function pair(page: Page, first: string, second: string, recorded: boolean) {
  const results = await page.evaluate(
    async ({ left, right, taped }) => {
      const source = '/src/view/sound.ts',
        tape = '/src/view/samples.ts'
      const { loadRecordings }: typeof import('../src/view/samples') = await import(tape)
      if (taped && !(await loadRecordings())) throw Error('録音を読めない')
      const { playEffect }: typeof import('../src/view/sound') = await import(source)
      const rate = 24000
      const ctx = new OfflineAudioContext(2, rate * 2, rate)
      playEffect(ctx, ctx.destination, left, -1, 1)
      playEffect(ctx, ctx.destination, right, 1, 1)
      const buffer = await ctx.startRendering()
      function measure(channel: number) {
        const samples = buffer.getChannelData(channel)
        let energy = 0,
          change = 0,
          last = 0,
          peak = 0
        for (let i = 1; i < samples.length; i++) {
          const sample = samples[i]!
          energy += sample * sample
          change += (sample - samples[i - 1]!) ** 2
          if (Math.abs(sample) > 0.0005) last = i / rate
          peak = Math.max(peak, Math.abs(sample))
        }
        return { roughness: change / energy, last, peak }
      }
      return [measure(0), measure(1)] as const
    },
    { left: first, right: second, taped: recorded },
  )
  for (const m of results) {
    expect(m.peak).toBeGreaterThan(0.1)
    expect(m.peak).toBeLessThan(1)
  }
  return results
}

for (const [recorded, by] of takes)
  test(by + '左から膜翼の低い二打、右から石の翼。滑空予告だけ先に終わる', async ({ page }) => {
    await page.route('**/wings-test.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>羽音</title>' }),
    )
    await page.goto('/wings-test.html')
    const [membrane, stone] = await pair(page, '翼をたたむ', '翼を広げる', recorded)
    expect(membrane.last).toBeGreaterThan(1.3)
    expect(membrane.last).toBeLessThan(1.6)
    expect(stone.last).toBeGreaterThan(0.72)
    expect(stone.last).toBeLessThan(0.9)
    expect(stone.roughness).toBeGreaterThan(membrane.roughness * 1.5)
  })

for (const [recorded, by] of takes)
  test(by + '着弾の材質、板の破壊、負傷、甲冑の予告と命中を聞き分ける', async ({ page }) => {
    await page.route('**/hits-test.html', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>打音</title>' }),
    )
    await page.goto('/hits-test.html')
    const [earth] = await pair(page, '土への着弾', '木への着弾', recorded)
    const [wood, stone] = await pair(page, '木への着弾', '石への着弾', recorded)
    const [iron, chip] = await pair(page, '鉄への着弾', '石肌が欠ける', recorded)
    const [knock, breakage] = await pair(page, '戸を叩く', '板が割れる', recorded)
    const [enemy, injury] = await pair(page, '肉を打つ', '負傷', recorded)
    const [hit, warning] = await pair(page, '甲冑が鳴る', '甲冑が軋む', recorded)
    const [guard, flesh] = await pair(page, '攻撃を受ける', '肉を打つ', recorded)
    const [fallen, pierced] = await pair(page, '甲冑が崩れる', '鉄への着弾', recorded)
    expect(fallen.last).toBeGreaterThan(1.26)
    expect(fallen.last).toBeLessThan(1.6)
    expect(fallen.last).toBeGreaterThan(pierced.last + 0.8)
    expect(guard.roughness).toBeGreaterThan(flesh.roughness * 1.5)
    expect(wood.roughness).toBeGreaterThan(earth.roughness * 1.15)
    expect(wood.last).toBeGreaterThan(earth.last + 0.06)
    expect(iron.roughness).toBeGreaterThan(wood.roughness * 2)
    expect(stone.roughness).toBeGreaterThan(iron.roughness * 1.1)
    expect(chip.last).toBeGreaterThan(stone.last + 0.1)
    expect(breakage.last).toBeGreaterThan(knock.last + 0.25)
    expect(injury.last).toBeGreaterThan(enemy.last + 0.1)
    expect(warning.last).toBeGreaterThan(hit.last + 0.5)
  })

for (const [recorded, by] of takes)
  test(by + '水車と鋸の往復、織機と滑車、門と水門で音色と長さを分ける', async ({ page }) => {
    await page.goto('/e2e/frames.ts')
    const [wheel, saw] = await pair(page, '水車', '製材台', recorded)
    const [loom, hoist] = await pair(page, '織機', '滑車', recorded)
    const [bolt, flood] = await pair(page, '閂', '水門', recorded)
    console.log({ wheel, saw, loom, hoist, bolt, flood })
    expect(wheel.last).toBeGreaterThan(1.8)
    expect(saw.last).toBeGreaterThan(1.8)
    expect(saw.roughness).toBeGreaterThan(wheel.roughness * 1.5)
    expect(loom.roughness).toBeGreaterThan(hoist.roughness)
    expect(flood.last).toBeGreaterThan(bolt.last * 2)
  })
