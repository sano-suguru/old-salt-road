import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { projection } from '../src/view/projection'
import { test } from './turn'

test('雨の納屋で松明を左手に持ち、軒から灯だけを出し入れする', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ effects: 0, ambient: 80 })),
  )
  await page.clock.install()
  await page.goto('/')
  const audio = await page.evaluateHandle(async () => {
    const { record, encode } = await import('../e2e/record.ts')
    const { loadRecordings } = await import('../src/view/samples.ts')
    if (!(await loadRecordings())) throw Error('録音を読めない')
    const { ctx } = record(2)
    ctx.resume = () => Promise.resolve()
    return { ctx, encode }
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const tick = () => page.clock.fastForward(135)
  const look = async (north: boolean) => {
    const aim = projection(30, 24).project(0, north ? -5 : 5, 0)
    await page.mouse.move(640 + 2 * aim.x, 360 + 2 * aim.y)
    await tick()
  }
  const shot = async (name: string) => {
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return page.evaluate(async () => {
      const { contacts } = await import('../src/game/contacts.ts')
      const { covered } = await import('../src/world/rain.ts')
      const g = window.road,
        p = g.player
      const light = p.items.find((s) => s.slot === 'off')
      return {
        tick: g.tick,
        sheltered: covered(g, p),
        heading: p.angle,
        right: p.items.find((s) => s.slot === 'hand')?.item,
        left: light?.item,
        lit: (light?.litUntil ?? 0) > g.time,
        smoke: contacts(g)
          .filter((t) => t.material === 'smoke')
          .map((t) => [t.x, t.y, t.z]),
      }
    })
  }
  // 松明の調達・登録と立ち位置だけ用意。向きと点火はマウスと数字キー。
  const eave = await page.evaluate(async () => {
    const { registerQuick, stack } = await import('../src/game/items.ts')
    const { uid } = await import('../src/game/model.ts')
    const { roofline } = await import('../src/game/roofline.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { covered } = await import('../src/world/rain.ts')
    const g = window.road,
      p = g.player
    // 隣の家の軒が重ならず、雨の当たる所まで一歩で出られる納屋を選ぶ。
    const spot = g.houses
      .filter((h) => h.id.startsWith('D-') && h.name === '納屋' && roofline(h).north)
      .flatMap((h) =>
        [0, 1, -1, 2, -2, 3, -3].map((n) => ({ edge: h.x + roofline(h).run, at: h.y + n })),
      )
      .find(
        ({ edge: x, at: y }) =>
          [-0.13, 0.16].every((d) => !blocked(g, { x: x + d, y, floor: 0 })) &&
          !covered(g, { x: x + 0.8, y, floor: 0 }),
      )
    if (!spot) throw Error('納屋の軒下に立てない')
    const { edge, at } = spot
    Object.assign(p, { x: edge - 0.13, y: at })
    Object.assign(g, { tick: 10800, time: 19 * 3600, weather: '晴れ', noises: [] })
    for (const i of [0, 1]) {
      const torch = stack(uid(g), 'torch')
      p.items.push(torch)
      registerQuick(g, i, torch.id)
    }
    return edge
  })
  await page.mouse.wheel(0, -100)
  await tick()
  await look(false)
  await page.keyboard.press('1')
  await tick()
  await page.evaluate(() => {
    window.road.weather = '雨'
  })
  await tick()
  const wet = await shot('wet')
  const recording = await audio.evaluateHandle(async ({ ctx }) => {
    const gate = ctx.suspend(1)
    const buffer = ctx.startRendering()
    await gate
    return { ctx, buffer }
  })
  await page.evaluate((x) => {
    window.road.player.x = x
  }, eave + 0.16)
  await tick()
  await look(true)
  await page.keyboard.press('2')
  await tick()
  const dry = await shot('dry')
  const pcm = await recording.evaluate(async ({ ctx, buffer }, rec) => {
    await OfflineAudioContext.prototype.resume.call(ctx)
    return rec.encode(await buffer)
  }, audio)
  const bytes = Buffer.from(pcm, 'base64')
  await writeFile(info.outputPath('rain.pcm'), bytes)
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  const rms = (second: number) =>
    Math.sqrt(
      samples
        .subarray(second * 48000 + 24000, second * 48000 + 48000)
        .reduce((sum, s) => sum + s * s, 0) / 24000,
    )
  await look(false)
  const turn = await shot('turn')
  console.log({ wet, dry, turn, inside: rms(0), outside: rms(1) })
  expect(wet).toMatchObject({
    tick: 10816,
    sheltered: true,
    lit: false,
    right: 'sword',
    left: 'torch',
  })
  expect(wet.smoke).toHaveLength(1)
  expect(wet.smoke[0]![0]).toBeGreaterThan(eave)
  expect(dry).toMatchObject({
    tick: 10828,
    sheltered: false,
    lit: true,
    right: 'sword',
    left: 'torch',
  })
  expect(dry.smoke).toHaveLength(1)
  expect(turn).toMatchObject({ tick: 10832, lit: false })
  expect(turn.smoke).toHaveLength(2)
  expect(rms(0)).toBeGreaterThan(0)
  expect(rms(1)).toBeGreaterThan(2 * rms(0))
})
