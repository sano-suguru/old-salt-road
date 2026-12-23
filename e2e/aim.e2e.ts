import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'

test('荷揚げ場の軒で弓を引き、床と空中を撃ち分ける', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  const target = await page.evaluate(() => {
    const { player, actors } = window.road
    Object.assign(player, { x: 1560, y: 1613 })
    const a = actors.find((actor) => actor.name === 'ガーゴイル' && actor.x > 1500)!
    return { x: a.x - player.x, y: a.y - player.y, z: a.z! + 1, id: a.id }
  })
  async function run(steps: number) {
    // 低速のソフトウェア描画でも、入力を保持したまま4tickずつ進める。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < steps; i++) await page.clock.fastForward(134)
  }
  await run(2)
  // 構え中の視点はカーソルと射手の間の四割。
  const pos = projection(30, 24).project(target.x, target.y, target.z)
  await page.mouse.move(640 + pos.x * 1.2, 360 + pos.y * 1.2)
  await page.mouse.down({ button: 'right' })
  await page.keyboard.down('Alt')
  await run(6)
  const release = async () => {
    await page.mouse.down()
    await page.mouse.up()
    await page.clock.fastForward(35)
    return page.evaluate(() => window.road.shots[0]?.dz)
  }
  const hp = () => page.evaluate((id) => window.road.actors.find((a) => a.id === id)?.hp, target.id)
  expect(await release()).toBe(0)
  await run(12)
  expect(await hp()).toBe(62)
  await page.keyboard.up('Alt')
  await run(2)
  await page.screenshot({ path: info.outputPath('aim.png') })
  // Qを押し、まだ回転前の画面で胴からカーソルが外れた瞬間に放つ。
  // 同じ描画中に右を離し、もう一度カーソルを動かす。
  await page.keyboard.press('q')
  await page.mouse.move(40, 40)
  await page.mouse.down()
  await page.mouse.up()
  await page.mouse.up({ button: 'right' })
  await page.mouse.move(40, 500)
  await page.clock.fastForward(35)
  expect(await page.evaluate(() => window.road.shots[0]?.dz)).toBeGreaterThan(0)
  await run(4)
  expect(await hp()).toBeLessThan(62)
})

test('弓を引いて旋回した最初の画面でも照準と発射が同じ方向', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  await page.mouse.move(840, 360)
  await page.mouse.down({ button: 'right' })
  await page.keyboard.down('Alt')
  // 弓を安定させてから映像だけを高頻度で更新する。実機速度とは区別する。
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 5; i++) await page.clock.fastForward(134)
  const control = await page.evaluateHandle(async () => {
    const { Paint } = await import('../src/view/paint.ts')
    const { mat } = await import('../src/view/palette.ts')
    let next: FrameRequestCallback
    let time = performance.now() + 134
    // ゲームの次回の描画を預かり、指定した時刻に一枚ずつ出す。
    const request = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (fn) => {
      if (fn.name !== 'frame') return request(fn)
      next = fn
      return 0
    }
    let mark: { angle: number; x: number; y: number; k: number } | undefined
    const sprite: typeof Paint.prototype.sprite = Reflect.get(Paint.prototype, 'sprite')
    Paint.prototype.sprite = function (x, y, z, w, h, c, m, uv) {
      if (!mark && c === 0xffecb9 && m === mat.warning) {
        const p = window.road.player
        const dx = x - p.x,
          dy = y - p.y
        mark = {
          angle: Math.round((Math.atan2(this.sin, this.cos) * 180) / Math.PI),
          x: dx * this.cos - dy * this.sin,
          y: dx * this.sin + dy * this.cos,
          k: this.k,
        }
      }
      sprite.call(this, x, y, z, w, h, c, m, uv)
    }
    const read = () => ({ mark, tick: window.road.tick })
    return (ms: number) => {
      mark = undefined
      next((time += ms))
      return read()
    }
  })
  await page.clock.fastForward(134)
  const advance = (rate: number) => control.evaluate((draw, hz) => draw(1000 / hz), rate)
  const start = await advance(30)
  await page.keyboard.press('f')
  const turn = await advance(30)
  await page.screenshot({ path: info.outputPath('first.png') })
  const second = await advance(30)
  await page.screenshot({ path: info.outputPath('second.png') })
  await page.keyboard.press('q')
  const fast = [await advance(120), await advance(120), await advance(120), await advance(120)]
  await page.screenshot({ path: info.outputPath('back.png') })
  // wheel の配送と描画の順番も固定する。
  await page
    .locator('#world')
    .evaluate((canvas) =>
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true })),
    )
  const zoom = await advance(30)
  await page.mouse.down()
  await page.mouse.up()
  await advance(30)
  const shot = await page.evaluate(() => window.road.shots[0])
  for (const frame of fast) expect(frame.mark?.angle).toBe(frame.tick === second.tick ? 120 : 30)
  expect(start.mark?.angle).toBe(30)
  expect(turn).toMatchObject({ tick: start.tick + 1, mark: { angle: 120 } })
  expect(fast[3]).toMatchObject({ tick: second.tick + 1, mark: { angle: 30 } })
  expect(zoom.mark?.k).toBe(32)
  for (const frame of [start, turn, second, ...fast, zoom]) {
    expect(frame.mark?.x).toBeCloseTo(0.55, 2)
    expect(frame.mark?.y).toBeCloseTo(0, 2)
  }
  expect(shot?.dx).toBeCloseTo(Math.cos(Math.PI / 6), 2)
  expect(shot?.dy).toBeCloseTo(-0.5, 2)
})
