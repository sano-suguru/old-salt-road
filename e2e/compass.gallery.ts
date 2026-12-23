import { expect } from '@playwright/test'
import { test } from './turn'

declare global {
  interface Window {
    lens?: [number, number, number, number]
  }
}

test('北を上に置いた地図に画面奥の移動を示す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  // 描画に渡した向きと倍率を、最後の一枚から控える。
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const names = new WeakMap<WebGLUniformLocation, string>()
    // oxlint-disable-next-line typescript/unbound-method
    const { getUniformLocation: locate, uniform4f: send } = gl
    gl.getUniformLocation = function (program, name) {
      const at = locate.call(this, program, name)
      if (at) names.set(at, name)
      return at
    }
    gl.uniform4f = function (at, x, y, z, w) {
      if (at && names.get(at) === 'projection') window.lens = [x, y, z, w]
      send.call(this, at, x, y, z, w)
    }
  })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  const scale = page.getByRole('slider', { name: '表示倍率' })
  await scale.press('End')
  for (let i = 0; i < 5; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await scale.press('ArrowLeft')
  }
  await expect(scale).toHaveValue('125')
  await click('上　W')
  await page.keyboard.press('ArrowUp')
  await click('右回転　F')
  await page.keyboard.press('v')
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await page.keyboard.press('m')
  const within = async () => {
    const panel = page.locator('.panel.map')
    const size = await panel.evaluate((d) => {
      const lines = Array.from(d.querySelectorAll('.top > *'), (e) => {
        const b = e.getBoundingClientRect()
        return b.y + b.height / 2
      })
      return Math.max(
        d.scrollWidth - d.clientWidth,
        d.scrollHeight - d.clientHeight,
        Math.max(...lines) - Math.min(...lines),
      )
    })
    expect(size).toBeLessThanOrEqual(1)
  }
  await within()
  await expect(page.locator('.map-heading kbd')).toHaveText('ArrowUp')
  await expect(page.locator('.map-turn')).toContainText('Q・V')
  await shot('village')
  await click('遠く')
  await expect(page.locator('.map-heading strong')).toHaveText('北北西')
  await shot('valley')
  await page.setViewportSize({ width: 640, height: 360 })
  await click('現在地')
  await shot('small')
  await within()
  await click('地下')
  await within()
  await click('地上')
  await page.setViewportSize({ width: 1280, height: 720 })
  // リサイズ直後の描画を一度終え、次の移動に合わせる。
  await page.clock.fastForward(45)
  // 読み取るのは転送画面の方位・倍率と、見出し・紙面に出た矢印。照準や人物の向きは使わない。
  const check = async (i: number, name: string, k: number) => {
    // 倍率ごとに一度だけ開き直し、残る三方向は紙面を動かさずに回す。
    if (i > 0) await page.keyboard.press('v')
    if (i % 4 === 0) await page.keyboard.press('m')
    const start = await page.evaluate(() => {
      const { x, y } = window.road.player
      return { x, y, tick: window.road.tick }
    })
    await page.keyboard.down('ArrowUp')
    // 最初の1～2 tickだけ。更新前後で向きが変わった場合は移動ベクトルが傾く。
    await page.clock.fastForward(45)
    await page.keyboard.up('ArrowUp')
    const data = await page.evaluate(() => {
      const p = window.road.player
      const svg = document.querySelector<SVGSVGElement>('.map-heading svg')!
      const t = new DOMMatrix(getComputedStyle(svg).transform)
      const lens = window.lens
      if (!lens) throw Error('描画の投影がない')
      const size = lens[2]
      const view = (360 + Math.round((Math.atan2(-lens[1], lens[0]) * 180) / Math.PI)) % 360
      const ctx = document.querySelector<HTMLCanvasElement>('.map canvas')!.getContext('2d')!
      const pixels = ctx.getImageData(2 * (733 - 36), 2 * (67 - 36), 144, 144).data
      let dx = 0,
        dy = 0
      for (let j = 0; j < pixels.length; j += 4) {
        if (pixels[j] !== 24 || pixels[j + 1] !== 72 || pixels[j + 2] !== 76) continue
        dx += ((j / 4) % 144) - 71.5
        dy += Math.floor(j / 4 / 144) - 71.5
      }
      if (dx === 0 && dy === 0) throw Error('方位盤の矢印が見えない')
      return {
        x: p.x,
        y: p.y,
        tick: window.road.tick,
        size,
        view,
        head: Math.atan2(t.b, t.a),
        ink: Math.atan2(dy, dx),
      }
    })
    expect(data.size).toBe(k)
    expect(data.view).toBe(30 + 90 * (i % 4))
    expect([1, 2]).toContain(data.tick - start.tick)
    await expect(page.locator('.map-heading strong')).toHaveText(name)
    if (i === 1) await shot('turn')
    const angle = Math.atan2(data.y - start.y, data.x - start.x)
    expect(Math.hypot(data.x - start.x, data.y - start.y)).toBeGreaterThan(0.06)
    expect(data.head).toBeCloseTo(angle, 5)
    expect(Math.abs(data.ink - angle)).toBeLessThan(0.02)
    if (i % 4 === 3) await page.keyboard.press('m')
  }
  await page.keyboard.press('m')
  const zoom = (deltaY: number) =>
    page
      .locator('#world')
      .evaluate(
        (canvas, y) =>
          canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: y, cancelable: true })),
        deltaY,
      )
  // 地図を開く直前と開いたままの回転を、10 tick待たず最初の画面から実歩行と照合する。
  let i = 0
  await zoom(100)
  // oxlint-disable no-await-in-loop
  for (const k of [20, 24, 32]) {
    if (k !== 20) await zoom(-100)
    for (const name of ['北北西', '西南西', '南南東', '東北東']) await check(i++, name, k)
  }
  // oxlint-enable no-await-in-loop
  await page.keyboard.press('Escape')
  await click('設定')
  await click('上　ArrowUp')
  await page.keyboard.press('w')
  await click('右回転　V')
  await page.keyboard.press('f')
  await click('戻る')
  await click('再開')
  await page.keyboard.press('q')
  await page.keyboard.press('m')
  await page.clock.fastForward(55)
  await expect(page.locator('.map-heading kbd')).toHaveText('W')
  await expect(page.locator('.map-heading strong')).toHaveText('南南東')
  await expect(page.locator('.map-turn')).toContainText('Q・F')
  await shot('south')

  // 640×360でも長いキー名と地下の見出しが同時に読める。
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await click('設定')
  await click('上　W')
  await page.keyboard.press('MediaTrackPrevious')
  await click('左回転　Q')
  await page.keyboard.press('ArrowLeft')
  await click('右回転　F')
  await page.keyboard.press('ArrowRight')
  await click('戻る')
  await click('再開')
  await page.evaluate(() => {
    const spot = { x: 1545, y: 1598, floor: -1 }
    window.road.visited.push(spot)
    window.road.marks.push({ ...spot })
  })
  await page.keyboard.press('m')
  await click('次の印')
  await page.setViewportSize({ width: 640, height: 360 })
  await expect(page.locator('.map-heading kbd')).toHaveText('MediaTrackPrevious')
  await expect(page.locator('.map h2')).toContainText('商人の地下倉')
  await shot('long')
  await within()
  const atlas = page.locator('.map canvas')
  const print = () => atlas.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const before = await print()
  await expect(page.locator('.map-turn')).toContainText('ArrowLeft・ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await page.clock.fastForward(45)
  await expect(page.locator('.map-heading strong')).toHaveText('西南西')
  expect((await print()) === before).toBe(false)
  await page.keyboard.press('ArrowRight')
  await page.clock.fastForward(45)
  await expect(page.locator('.map-heading strong')).toHaveText('南南東')
  expect((await print()) === before).toBe(true)
})
