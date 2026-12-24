import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { withCaptions, test } from './turn'

test('堤の溺死者が振りかぶったときに保存し、声と字幕を読み直す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const audio = await page.evaluateHandle(async () => {
    const { record, encode } = await import('../e2e/record.ts')
    const rec = record(2)
    // 再開操作による unlock で録音の時計が先走らないよう、出力先の再開だけを手動にする。
    rec.ctx.resume = () => Promise.resolve()
    return { ...rec, encode }
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const save = async () => {
    await page.keyboard.press('Escape')
    await click('保存してタイトルへ')
    await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
    const old = await page.evaluateHandle(() => window.road)
    await click('続きから')
    await expect.poll(() => old.evaluate((g) => window.road !== g), { timeout: 30000 }).toBe(true)
    await page.clock.fastForward(36)
  }
  const take = async (name: string) => {
    const text = await page.locator('#caption').textContent()
    const played = await audio.evaluate(({ count }) => count())
    await page.screenshot({ path: info.outputPath(name + '.png') })
    const state = await page.evaluate(() => {
      const g = window.road
      return {
        tick: g.tick,
        hp: g.player.hp,
        windup: g.actors.find((a) => a.name === '溺死者' && Math.abs(a.x - g.player.x) < 2)?.windup,
      }
    })
    console.log(name, text, played, state)
    return { text, played, ...state }
  }
  await click('設定')
  await page.getByLabel('環境音').press('Home')
  await click('軽量描画　切')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const start = await audio.evaluate(({ count }) => count())
  // 入り江から堤への追跡だけを省く。発声・構え・打撃はゲームの固定更新。
  const windup = await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    Object.assign(g.player, { x: 2504.5, y: 1607 })
    const a = g.actors
      .filter((actor) => actor.name === '溺死者')
      .toSorted((one, two) => one.x - two.x)[0]!
    Object.assign(a, { x: 2503.5, y: 1607 })
    for (let i = 0; i < 40 && !a.windup; i++)
      step(g, { x: 0, y: 0, aim: g.player, guard: false, run: false, attack: false, push: false })
    return a.windup
  })
  expect(windup).toBe(17)
  await page.clock.fastForward(100)
  const live = await take('live')
  const recording = await audio.evaluateHandle(async ({ ctx }) => {
    const gate = ctx.suspend(0.45)
    const buffer = ctx.startRendering()
    await gate
    return { ctx, buffer }
  })
  await save()
  const restored = await take('restored')
  const pcm = await recording.evaluate(async ({ ctx, buffer }, rec) => {
    await OfflineAudioContext.prototype.resume.call(ctx)
    return rec.encode(await buffer)
  }, audio)
  await writeFile(info.outputPath('shore.pcm'), Buffer.from(pcm, 'base64'))
  // 一描画あたりの固定更新の上限に合わせて4回進める。
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 4; i++) await page.clock.fastForward(134)
  const hit = await take('hit')
  await save()
  const done = await take('done')
  expect(live.text).toBe('左・呻き声')
  expect(live.played).toBe(start + 1)
  expect(restored.played).toBe(live.played)
  expect(restored.text).toBe(live.text)
  expect(Math.floor(hit.hp)).toBe(87)
  expect(hit.text).toBe('自分・負傷')
  expect(done.text).toBe(hit.text)
  expect(done.text).not.toContain('呻き声')
})

test('倒れたトロールが警告の二打目を鳴らさない', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { record, encode } = await import('./record.ts')
    const { listen, unlock } = await import('../src/view/audio.ts')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const { sound } = await import('../src/game/model.ts')
    const { wound } = await import('../src/game/strikes.ts')
    const { ctx, count } = record(1.5)
    unlock()
    const g = savedVillage()
    g.props = []
    listen(g, 30, 0.65, 0)
    const a = g.actors[0]!
    Object.assign(a, {
      x: g.player.x - 3,
      name: 'トロール',
      hp: 60,
      windup: 60,
      combat: { special: 'warn' },
    })
    sound(g, a, '棒が地面を叩く', 12)
    const before = listen(g, 30, 0.65, 0)
    const wait = ctx.suspend(0.3)
    const mix = ctx.startRendering()
    await wait
    g.tick += 9
    wound(g, a, 100, g.player, true)
    const after = listen(g, 30, 0.65, 0)
    await ctx.resume()
    return { pcm: encode(await mix), before, after, played: count() }
  })
  const pcm = Buffer.from(result.pcm, 'base64')
  await writeFile(info.outputPath('troll.pcm'), pcm)
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 2)
  function rms(a: number, b: number) {
    const part = samples.subarray(a * 48000, b * 48000)
    return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length) / 32767
  }
  const first = rms(0, 0.3),
    second = rms(0.68, 0.98)
  console.log(result.before, result.after, result.played, first, second)
  expect(result.before).toBe('左奥・棒が地面を叩く')
  expect(result.after).toBe('')
  expect(result.played).toBe(1)
  expect(first).toBeGreaterThan(0.001)
  expect(second).toBe(0)
})

test('鉄槌で中断した敵の音声を再生せず、命中音は再生する', async ({ page }) => {
  await page.goto('/e2e/frames.ts')
  const heard = await page.evaluate(async () => {
    const { record } = await import('./record.ts')
    const { listen, restoreAudio, unlock } = await import('../src/view/audio.ts')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const { step } = await import('../src/game/simulation.ts')
    const { kit } = await import('../tests/journey.ts')
    const { count } = record(1)
    unlock()
    const g = savedVillage()
    g.props = []
    g.player.items = kit('修道騎士')
    g.player.job = '修道騎士'
    const a = g.actors[0]!
    Object.assign(a, { x: g.player.x - 1, hp: 60, stun: 12 })
    const read = () => ({ text: listen(g, 30, 0.65, 0), voices: count() })
    const initial = read()
    for (let i = 0; i < 12; i++) {
      step(g, { aim: a, x: 0, y: 0, attack: i === 0, push: false, guard: false, run: false })
      read()
    }
    const before = read()
    // 直前に別の一撃を受けて振り向き、鉄槌が当たる更新で構え始める。
    a.hit = 6
    step(g, { aim: a, x: 0, y: 0, attack: false, push: false, guard: false, run: false })
    const events = g.noises.filter((n) => n.tick === g.tick).map((n) => n.name)
    const hit = read()
    const copy = structuredClone(g)
    restoreAudio(copy, 30)
    const loaded = { text: listen(copy, 30, 0.65, 0), voices: count() }
    return { initial, before, events, hit, loaded }
  })
  console.log(heard)
  expect(heard.initial.voices).toBe(0)
  expect(heard.before.voices).toBe(1)
  expect(heard.events).toEqual(['首が鳴る', '呻き声', '肉を打つ'])
  expect(heard.hit).toEqual({ text: '左・肉を打つ', voices: 3 })
  expect(heard.loaded).toEqual(heard.hit)
})
