import { expect, test } from '@playwright/test'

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
