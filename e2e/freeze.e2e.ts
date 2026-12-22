import { expect } from '@playwright/test'
import { test } from './turn'

test('P01・P06　停止中に画面を縮小して戻しても、水面と雨は同じ一枚のまま', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 川岸で粒子と水面が動く一枚を作る。実転送の直後だけ表示バッファを読む。
  const reads = await page.evaluateHandle(async () => {
    const { viewport, W, H } = await import('../src/view/pixels.ts')
    const { internal, readPixels } = await import('../e2e/frames.ts')
    const g = window.road
    const { addProp } = await import('../src/world/space.ts')
    g.weather = '雨'
    Object.assign(g.player, { x: 555, y: 1510 })
    const torch = g.props.find((b) => b.kind === 'torch')!
    addProp(g, { ...torch, x: 554, y: 1509, id: 'pause-torch', floor: 0 })
    const gl = document.querySelector<HTMLCanvasElement>('#world')!.getContext('webgl2')!
    const blit = gl.blitFramebuffer.bind(gl)
    const results: number[][] = []
    let first: Uint32Array | undefined
    gl.blitFramebuffer = (...args) => {
      blit(...args)
      if (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)) return
      const source = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
      if (!(source instanceof WebGLFramebuffer)) throw Error('内部画面がない')
      const v = viewport(gl.drawingBufferWidth, gl.drawingBufferHeight)!
      first ??= internal(gl, source)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null)
      const pixels = readPixels(gl, v.width, v.height)
      let differences = 0
      for (let y = 0; y < v.h; y++)
        for (let x = 0; x < v.w; x++)
          if (
            pixels[(y + v.glY) * v.width + v.x + x] !==
            first[Math.floor(y / v.scale) * W + Math.floor(x / v.scale)]
          )
            differences++
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
      results.push([v.width, v.height, v.scale, differences])
    }
    return { results, size: () => [first?.length, W * H], variety: () => new Set(first).size }
  })
  await page.clock.fastForward(135)
  await page.keyboard.press('Escape')
  const stopped = await page.evaluate(() => window.road.tick)
  expect(await reads.evaluate((r) => r.variety())).toBeGreaterThan(100)
  expect(await reads.evaluate((r) => r.size())).toEqual([230400, 230400])
  const size = async (width: number, height: number) => {
    await page.setViewportSize({ width, height })
    await page.clock.fastForward(1000)
    await expect(page.locator('#world')).toHaveAttribute('width', String(width))
    expect(await page.evaluate(() => window.road.tick)).toBe(stopped)
  }
  await size(640, 360)
  await page.screenshot({ path: info.outputPath('small.png') })
  await size(630, 350)
  await expect(page.locator('#warning')).toContainText('640×360')
  await size(1367, 769)
  await page.screenshot({ path: info.outputPath('odd.png') })
  await size(1280, 720)
  expect(await reads.evaluate((r) => r.results)).toEqual([
    [1280, 720, 2, 0],
    [640, 360, 1, 0],
    [1367, 769, 2, 0],
    [1280, 720, 2, 0],
  ])
  await click('再開')
  await page.clock.fastForward(135)
  expect(await page.evaluate(() => window.road.tick)).toBeGreaterThan(stopped)
})
