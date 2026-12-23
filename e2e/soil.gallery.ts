import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { projection } from '../src/view/projection'
import { withCaptions, test } from './turn'

test('教会西の段丘から土へ矢を射て坂下で拾う', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  const audio = await page.evaluateHandle(async () => {
    const { record, encode } = await import('../e2e/record.ts')
    const rec = record(1)
    rec.ctx.resume = () => Promise.resolve()
    return { ...rec, encode }
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  await page.getByLabel('環境音').press('Home')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const run = async (frames: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < frames; i++) await page.clock.fastForward(134)
  }
  const read = () =>
    page.evaluate(() => {
      const { player, props, noises, tick } = window.road
      const shaft = props.find((b) => b.shaft !== undefined)
      return {
        tick,
        x: player.x,
        y: player.y,
        arrows: player.items.filter((s) => s.item === 'arrow').reduce((n, s) => n + s.count, 0),
        stuck: shaft && [shaft.x, shaft.y],
        noise: noises.find((n) => n.name.includes('着弾'))?.name,
      }
    })
  // 段丘への移動のみ省略。弓兵の初期装備を使い、着弾後は歩いて坂を下る。
  await page.evaluate(() => Object.assign(window.road.player, { x: 582, y: 1492 }))
  await page
    .locator('canvas')
    .first()
    .evaluate((canvas) =>
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true })),
    )
  await run(2)
  // 画面は内部の2倍。構えると水平面でカーソルまでの2/3だけ視点が進む。
  const scale = 2 / (1 + 2 / 3)
  const pos = projection(30, 24).project(-2, 0, -0.85)
  await page.mouse.move(640 + pos.x * scale, 360 + pos.y * scale)
  await page.mouse.down({ button: 'right' })
  // 教会の前では画面が奥へ寄っている。構えて通常の画面へ戻るのを待つ。
  await run(30)
  await page.mouse.click(640 + pos.x * scale, 360 + pos.y * scale)
  await page.mouse.up({ button: 'right' })
  await run(1)
  console.log('飛翔', await page.evaluate(() => window.road.shots[0]))
  const recording = await audio.evaluateHandle(async ({ ctx }) => {
    const gate = ctx.suspend(0.24)
    const buffer = ctx.startRendering()
    await gate
    return { ctx, buffer }
  })
  await run(1)
  const hit = await read()
  const heard = await page.locator('#caption').textContent()
  console.log('着弾', hit, heard)
  await page.screenshot({ path: info.outputPath('hit.png') })
  const pcm = await recording.evaluate(async ({ ctx, buffer }, rec) => {
    await OfflineAudioContext.prototype.resume.call(ctx)
    return rec.encode(await buffer)
  }, audio)
  const bytes = Buffer.from(pcm, 'base64')
  await writeFile(info.outputPath('shot.pcm'), bytes)
  // 弦の後、0.24 秒から着弾音を鳴らす。字幕と同じ左の音が聞こえるか調べる。
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  let left = 0,
    right = 0
  for (let i = 2 * 6000; i < 2 * 9120; i += 2) {
    left += samples[i]! ** 2
    right += samples[i + 1]! ** 2
  }
  expect(left).toBeGreaterThan(right * 4)
  expect(right).toBeGreaterThan(0)
  await page.keyboard.down('a')
  await run(8)
  await page.keyboard.down('w')
  await run(4)
  await page.keyboard.up('w')
  await page.keyboard.up('a')
  await run(1)
  const prompt = await page.locator('#prompt').textContent()
  console.log('足元', await read(), prompt)
  await page.screenshot({ path: info.outputPath('shaft.png') })
  await page.keyboard.press('e')
  await run(1)
  const taken = await read()
  console.log('回収', taken)
  await page.screenshot({ path: info.outputPath('taken.png') })
  expect(heard).toBe('左奥・土への着弾')
  expect(prompt).toContain('矢を拾う')
  expect(hit.noise).toBe('土への着弾')
  expect(hit.arrows).toBe(5)
  expect(hit.stuck).toHaveLength(2)
  expect(taken.arrows).toBe(6)
  expect(taken.stuck).toBeUndefined()
})
