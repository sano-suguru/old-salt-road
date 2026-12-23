import { readFile, writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('工兵がアルブルック村南西の農家で薪を運び、炉を使う', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const source = process.env.OSR_PILE_OLD
  const result = await page.evaluate(
    async (old) => {
      const { start } = await import('../tests/journey.ts')
      const { reach } = await import('../src/ui/interact.ts')
      const { parse } = await import('../src/save/check.ts')
      const { valley518 } = await import('../tests/valleyFixture.ts')
      const { carryFuel, farm } = await import('../tests/woodpile.ts')
      const { createScene } = await import('../src/view/scene.ts')
      const { album, monitor } = await import('./frames.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
      const book = album(),
        out = monitor(gl),
        draw = createScene(gl)
      const initial = old ? parse(old) : start(valley518(), 518, '工兵')
      const end = carryFuel(initial, (label, g) => {
        const { x, y } = g.player
        const selected = reach(g)[0]
        if (!old && label !== 'fire' && selected?.id !== farm + '-fuel')
          throw Error('短押しの対象 ' + selected?.id)
        const focus = selected && 'kind' in selected ? selected : undefined
        const capture = (name: string, angle = 30, k = 24, low = false) => {
          draw(g, { x, y, k, angle, low, alpha: 0, reveal: true, ...(focus ? { focus } : {}) })
          book.record(name, gl, out())
        }
        if (label === 'yard') {
          for (const angle of [30, 210]) {
            draw(g, { x, y, k: 24, angle, low: false, alpha: 0, reveal: true })
            book.record('still' + angle, gl, out())
          }
        }
        capture(label)
        for (const angle of [120, 210, 300]) capture(label + angle, angle)
        if (label === 'yard') capture('low', 30, 20, true)
      })
      return {
        pairs: book.pairs,
        fuel: end.props.find((b) => b.house === farm && b.kind === 'hearth')?.fuel,
        time: end.time,
        tick: end.tick,
        version: end.generatorVersion,
      }
    },
    source ? await readFile(source, 'utf8') : '',
  )
  await Promise.all(
    result.pairs.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  console.log(result.version, result.tick, result.time, result.fuel)
  if (!source) {
    expect(result.fuel).toBe(result.time + 7200)
    const frame = (label: string) => result.pairs.find((p) => p.name === label)!.inner
    // 薪置きは家の裏にある。家に隠れない方位で、本数の違いを見分ける。
    const clear = ['', '120', '210', '300'].filter(
      (angle) => new Set(['yard', 'half', 'empty'].map((s) => frame(s + angle))).size === 3,
    )
    expect(clear.length).toBeGreaterThanOrEqual(2)
    for (const angle of clear) expect(frame('half' + angle) === frame('return' + angle)).toBe(true)
  }
})

test('薪を選び、本数を分けて預け、タイトルから同じ薪置きを開く', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (id: string) => page.screenshot({ path: info.outputPath(id + '.png') })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.evaluate(async () => {
    const { visitYard } = await import('../tests/woodpile.ts')
    visitYard(window.road)
  })
  await page.mouse.wheel(0, -100)
  await page.clock.fastForward(120)
  await expect(page.locator('#prompt')).toContainText('薪置き')
  await shot('target')
  await key('e')
  await expect(page.locator('.bags')).toContainText('薪置き')
  await click('薪 ×2')
  await click('取る')
  await click('薪 ×2')
  await click('一つ減らす')
  await shot('split')
  await click('預ける')
  await key('Escape')
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await key('e')
  await expect(page.locator('.bags')).toContainText('薪置き')
  await expect(page.getByRole('button', { name: '薪', exact: true })).toHaveCount(2)
  await shot('loaded')
})
