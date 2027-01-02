import { expect, test, type Page } from '@playwright/test'
import { frames, startUI, watch } from './play.ts'

// 照準だけを黒い画面に出し、中央から右、下、左、上へ伸びる線の画素を読む。
async function arms(page: Page, x: number, y: number) {
  const png = (await page.screenshot()).toString('base64')
  return page.evaluate(
    async ([src, mx, my]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${src}`
      await image.decode()
      const c = document.createElement('canvas')
      c.width = image.width
      c.height = image.height
      const p = c.getContext('2d')!
      p.drawImage(image, 0, 0)
      const k = image.width / innerWidth,
        dot = Math.round(window.app.play!.view().scale),
        // 照準の中央に当たる、景色の1画素の左上。
        left = Math.round(mx * k) - Math.floor(dot / 2),
        top = Math.round(my * k) - Math.floor(dot / 2)
      const line = (dx: number, dy: number) => {
        const out: number[][] = []
        for (let far = 1; far < 11 * dot; far++)
          for (let side = -2 * dot; side < 3 * dot; side++) {
            // 左と上は、中央の画素の反対の端から数える。
            const along = dx + dy > 0 ? dot - 1 + far : -far
            const u = dx ? along : side,
              v = dx ? side : along
            const [r, g, b] = p.getImageData(left + u, top + v, 1, 1).data
            out.push([r!, g!, b!])
          }
        return out
      }
      const lines = [line(1, 0), line(0, 1), line(-1, 0), line(0, -1)]
      const bright = lines[0]!.filter((q) => q[0]! > 100).length
      return { lines, dot, bright }
    },
    [png, x, y] as const,
  )
}

test('照準の4本の線は、どの画面でも同じ太さと濃さで映り、敵に重ねた時と弓を引いた時に閉じる', async ({
  page,
}) => {
  const bad = watch(page)
  await startUI(page)
  await page.addStyleTag({
    content: 'canvas.world, .hud > :not(.reticle) { visibility: hidden !important }',
  })
  const cdp = await page.context().newCDPSession(page)
  for (const [width, height, deviceScaleFactor] of [
    [1280, 720, 1],
    [1600, 900, 1],
    [1920, 1080, 1],
    [1536, 864, 1.25],
    [1280, 720, 1.5],
    [1280, 720, 2],
  ] as const) {
    const name = `${width}x${height} ${deviceScaleFactor}倍`
    // oxlint-disable-next-line no-await-in-loop -- 1つの画面の大きさを順に変える。
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile: false,
    })
    // oxlint-disable-next-line no-await-in-loop -- 上と同じ。
    await page.mouse.move(401, 203)
    // oxlint-disable-next-line no-await-in-loop -- 上と同じ。
    await frames(page, 4)
    // oxlint-disable-next-line no-await-in-loop -- 上と同じ。
    const { lines, dot, bright } = await arms(page, 401, 203)
    expect(bright, name).toBe(3 * dot * dot)
    for (const line of lines.slice(1)) expect(line, name).toEqual(lines[0])
  }
  // 世界を止め、敵に重ねた時と弓を引いた時の隙間を、景色の画素で測る。
  const gaps = await page.evaluate(async () => {
    const play = window.app.play!,
      { hero } = play.game.state,
      { reticle } = window.app.hud
    play.advance = () => {}
    const gap = async (target: typeof play.target, power?: number) => {
      play.target = target
      if (power === undefined) delete hero.act
      else hero.act = { name: 'draw', t: 0, beat: [24, 1, 1], struck: [], power }
      await new Promise<void>((ok) =>
        requestAnimationFrame(() => requestAnimationFrame(() => ok())),
      )
      const css = parseFloat(reticle.style.getPropertyValue('--gap'))
      return (css * devicePixelRatio) / play.view().scale
    }
    return {
      usual: await gap(undefined),
      caught: await gap('body'),
      loose: await gap(undefined, 0),
      drawn: await gap(undefined, 1),
    }
  })
  await page.mouse.move(1279, 4)
  await page.evaluate(() => {
    window.app.play!.target = 'head'
  })
  const head = page.locator('.reticle b')
  await expect(head).toHaveText('頭')
  await expect(head).toBeInViewport({ ratio: 1 })
  await page.mouse.move(2, 719)
  await page.evaluate(() => {
    window.app.play!.target = 'leg'
  })
  await expect(head).toHaveText('脚')
  await expect(head).toBeInViewport({ ratio: 1 })
  expect(gaps.caught).toBeLessThan(gaps.usual)
  expect(gaps.loose).toBeGreaterThan(gaps.usual)
  expect(gaps.drawn).toBeLessThan(gaps.usual)
  expect(bad).toEqual([])
})
