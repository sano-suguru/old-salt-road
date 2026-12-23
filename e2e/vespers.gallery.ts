import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { withCaptions, test } from './turn'

test('施療棟で休み、4回の更新が一画面に重なっても前庭と格子下の鐘を一打ずつ聞く', async ({
  page,
}, info) => {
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
    const { loadRecordings } = await import('../src/view/samples.ts')
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const rec = record(3.2)
    rec.ctx.resume = () => Promise.resolve()
    return { ...rec, encode }
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frame = () => page.clock.fastForward(135)
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('522')
  await click('修道騎士')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  // 位置と時刻を合わせる。18時45分の1 tick前から、巻き上げ、落下、小鐘まで進める。
  await page.evaluate(() => {
    const g = window.road
    Object.assign(g.player, { x: 602.2, y: 1501 })
    g.time = 18.75 * 3600 - 0.8
  })
  await frame()
  await page.keyboard.press('e')
  await click('うたた寝する')
  // 8倍速で240 tickは1秒。実時間の待ちに依存しないよう、録音側の時計を別に進める。
  const recording = await audio.evaluateHandle(async ({ ctx }) => {
    const gate = ctx.suspend(0.16)
    const mix = ctx.startRendering()
    await gate
    return { ctx, mix }
  })
  const advance = async (frames: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < frames; i++) await frame()
  }
  const shot = async (name: string) => {
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return audio.evaluate(({ count }) => {
      const g = window.road
      return {
        caption: document.querySelector('#caption')?.textContent,
        voices: count(),
        tick: g.tick,
        rest: g.player.rest,
        bell: g.props.find((b) => b.id === 'D-bell')!.stage,
        chime: g.props.find((b) => b.id === 'D-chime')!.ready,
      }
    })
  }
  // 1124 tick目が巻き上げ後、1126 tick目が前庭の鐘。次の一画面は32 tick後。
  await advance(35)
  const wait = await shot('wait')
  await frame()
  const first = await shot('front')
  await recording.evaluate(async ({ ctx }) => {
    const gate = ctx.suspend(1.16)
    await OfflineAudioContext.prototype.resume.call(ctx)
    await gate
  })
  await advance(7)
  const second = await shot('below')
  await advance(10)
  const reading = await shot('reading')
  await advance(2)
  const end = await shot('after')
  const pcm = await recording.evaluate(async ({ ctx, mix }, rec) => {
    await OfflineAudioContext.prototype.resume.call(ctx)
    return rec.encode(await mix)
  }, audio)
  const bytes = Buffer.from(pcm, 'base64')
  await writeFile(info.outputPath('vespers.pcm'), bytes)
  // 二打目には一打目の低い余韻も重なる。二つの録音の強い部分音（293 Hz、3055 Hz）を別々に拾い、
  // 同じ鐘が二度鳴っても見抜く。
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  const level = (from: number, hz: number, channel: number) => {
    let x = 0,
      y = 0
    const start = Math.round(from * 24000)
    for (let i = 0; i < 12000; i++) {
      const value = samples[(start + i) * 2 + channel]!
      const phase = (2 * Math.PI * hz * i) / 24000
      x += value * Math.cos(phase)
      y += value * Math.sin(phase)
    }
    return Math.hypot(x, y) / 12000
  }
  for (const [from, base, other] of [
    [0.2, 292.5, 3054.5],
    [1.2, 3054.5, 292.5],
  ] as const) {
    const left = level(from, base, 0)
    const right = level(from, base, 1)
    expect(right).toBeGreaterThan(0)
    expect(left).toBeGreaterThan(2 * right)
    expect(left).toBeGreaterThan(2 * level(from, other, 0))
  }
  expect(wait).toMatchObject({ caption: '', voices: 0, tick: 1124, bell: 2 })
  expect(first).toMatchObject({ caption: '左奥・前庭の鐘', voices: 1, tick: 1156, bell: 3 })
  expect(second).toMatchObject({
    caption: '左奥・格子下の小鐘',
    voices: 2,
    tick: 1380,
    bell: 0,
    chime: 69072,
  })
  expect(reading).toMatchObject({ caption: '左奥・格子下の小鐘', voices: 2, tick: 1700 })
  expect(end).toMatchObject({ caption: '', voices: 2 })
})
