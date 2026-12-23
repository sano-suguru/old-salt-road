import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { withCaptions, test } from './turn'

test('リスポーン時に死亡直前の鐘を再生せず、次の鐘だけを西から再生する', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem(
      'road-settings',
      JSON.stringify({ low: true, scale: 125, ambient: 0, effects: 75 }),
    ),
  )
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const audio = await page.evaluateHandle(async () => {
    const { record, encode } = await import('../e2e/record.ts')
    const { sound } = await import('../src/game/model.ts')
    const rec = record(1.6)
    rec.ctx.resume = () => Promise.resolve()
    return { ...rec, encode, sound }
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const caption = page.locator('#caption')
  const frame = () => page.clock.fastForward(70)
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await audio.evaluate(({ sound }) => {
    const g = window.road
    g.player.x -= 45
    sound(g, g.player, '屋根が落ちる', 22)
  })
  await frame()
  await expect(caption).toContainText('屋根が落ちる')
  await photo('fallen')
  const recording = await audio.evaluateHandle(async ({ ctx, sound }) => {
    const gate = ctx.suspend(0.32)
    const mix = ctx.startRendering()
    await gate
    const g = window.road
    Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
    // 最後に描画する前に届いた音。倒れる場所からは遠く、開始点からは近い。
    sound(g, { ...g.spawn, x: g.spawn.x + 2 }, '小鐘', 32)
    return { ctx, mix }
  })
  await frame()
  // 倒れた体を映す時間を過ぎると、次の弔い人を選ぶ画面になる。
  await page.clock.fastForward(2500)
  await page.clock.fastForward(2500)
  await expect(page.locator('#menu h2')).toHaveText('次の弔い人')
  await click('工兵')
  await click('村へ向かう')
  await frame()
  await photo('again')
  const previous = await caption.innerText()
  const heard = await audio.evaluate(({ count }) => ({
    voices: count(),
    x: window.road.player.x,
    history: window.road.noises.map((n) => n.name),
  }))
  // 30 tickの履歴が残っている間に手動保存。読み直した時も前の一打を出さない。
  await page.keyboard.press('Escape')
  await click('保存してタイトルへ')
  await expect(page.locator('#hud')).toBeHidden()
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await frame()
  const loaded = await caption.innerText()
  await photo('restored')
  await recording.evaluate(async ({ ctx }) => {
    const gate = ctx.suspend(0.9)
    await OfflineAudioContext.prototype.resume.call(ctx)
    await gate
  })
  await audio.evaluate(({ sound }) => {
    const g = window.road
    sound(g, { ...g.spawn, x: g.spawn.x - 2 }, '小鐘', 32)
  })
  await frame()
  await photo('new')
  const current = await caption.innerText()
  const voices = await audio.evaluate(({ count }) => count())
  const pcm = await recording.evaluate(async ({ ctx, mix }, rec) => {
    await OfflineAudioContext.prototype.resume.call(ctx)
    return rec.encode(await mix)
  }, audio)
  const bytes = Buffer.from(pcm, 'base64')
  await writeFile(info.outputPath('chime.pcm'), bytes)
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  function energy(start: number, end: number) {
    let left = 0,
      right = 0
    for (let i = Math.round(24000 * start) * 2; i < Math.round(24000 * end) * 2; i += 2) {
      left += samples[i]! ** 2
      right += samples[i + 1]! ** 2
    }
    return { left, right }
  }
  const old = energy(0.48, 0.86)
  const next = energy(0.98, 1.52)
  console.log({ previous, loaded, current, heard, voices, old, next })
  expect(heard.history).toContain('小鐘')
  expect(heard.history).toContain('屋根が落ちる')
  expect(heard.x).toBe(510)
  expect(previous).toBe('')
  expect(loaded).toBe('')
  expect(current).toBe('左奥・小鐘')
  expect(heard.voices).toBe(1)
  expect(voices).toBe(2)
  expect(old).toEqual({ left: 0, right: 0 })
  expect(next.left).toBeGreaterThan(next.right * 3)
  expect(next.right).toBeGreaterThan(0)
})
