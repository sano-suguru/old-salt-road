import { expect } from '@playwright/test'
import { writeFile } from 'node:fs/promises'
import { test } from './turn'

test('クプファー鉱山の巻き上げ場を地上と坑道から見る', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const result = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { workshop, jobs } = await import('./works.ts')
    const { W } = await import('../src/view/pixels.ts')
    const { album, monitor } = await import('./frames.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { parse } = await import('../src/save/check.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl),
      pixels = monitor(gl),
      roll = album()
    const w = workshop(valley518(), jobs[2])
    const { g, b } = w
    const lower = g.props.find((q) => q.name === b.name && q.floor !== b.floor)!
    function shot(name: string, world: typeof g, top: boolean) {
      const box = top ? b : lower
      const before = world.player
      // 観察中だけ工兵とカメラを移す。見守る階で到着時刻を変えない。
      world.player = { ...before, x: box.x + 1.25, y: box.y, floor: box.floor }
      draw(world, { x: box.x, y: box.y, angle: 30, k: 24, low: true, alpha: 0, reveal: true })
      const data = pixels()
      roll.record((top ? 'upper-' : 'lower-') + name, gl, data)
      world.player = before
      return data
    }
    function pair(name: string, world = g) {
      return [shot(name, world, true), shot(name, world, false)]
    }
    function changes(a: Uint32Array[], other: Uint32Array[]) {
      return a.map((frame, i) => {
        let count = 0
        for (let y = 140; y < 240; y++)
          for (let x = 275; x < 365; x++) {
            const j = y * W + x
            if (frame[j] !== other[i]![j]) count++
          }
        return count
      })
    }
    const before = pair('waiting')
    w.start()
    w.advance(187)
    const halfway = pair('moving')
    const restored = pair('read', parse(JSON.stringify(g)))
    w.advance(374)
    const near = pair('arriving')
    const owners = [b.items.length, lower.items.length]
    w.advance(375)
    const after = pair('done')
    return {
      images: roll.pairs,
      heard: w.heard,
      finished: w.finish(),
      owners: [...owners, b.items.length, lower.items.length],
      moved: changes(before, halfway),
      saved: changes(halfway, restored),
      arrived: changes(near, after),
    }
  })
  const { images, ...report } = result
  console.log(JSON.stringify(report))
  await Promise.all(
    images.flatMap(({ name, inner, outer }) => [
      writeFile(info.outputPath(name + '.png'), Buffer.from(inner, 'base64')),
      writeFile(info.outputPath(name + '-2x.png'), Buffer.from(outer, 'base64')),
    ]),
  )
  expect(report.heard).toEqual([
    { tick: 0, radius: 8 },
    { tick: 375, radius: 8 },
  ])
  expect(report.finished).toBe(true)
  expect(report.owners).toEqual([1, 0, 0, 1])
  expect(report.saved).toEqual([0, 0])
  expect(report.moved.every((n) => n > 8)).toBe(true)
  expect(report.arrived.every((n) => n > 8)).toBe(true)
})

test('巻き上げ場から丸太八本を送り、釘一本の超過も区別する', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frame = () => page.clock.fastForward(134)
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((q) => q.name === '巻き上げ場' && !q.floor)!
    Object.assign(g.player, { x: b.x + 1.25, y: b.y, angle: Math.PI })
    b.stage = 1
    b.items = Array.from({ length: 8 }, (_, i) => stack('timber-' + i, 'log'))
    b.items.push(stack('last-nail', 'nail'))
  })
  const open = async () => {
    await page.keyboard.down('e')
    await frame()
    await frame()
    await frame()
    await frame()
    await page.keyboard.up('e')
  }
  await frame()
  await open()
  const send = page.getByRole('button', { name: /向こうの箱に送る/ })
  await expect(send).toBeVisible()
  console.log(await send.textContent(), await send.isEnabled())
  await page.screenshot({ path: info.outputPath('heavy.png') })
  await expect(send).toContainText('40.02')
  await expect(send).toBeDisabled()
  await expect(send).toContainText('0.02 kg超える')
  await click('中身を見る')
  await expect(page.locator('.bags')).toContainText('40.02 kg / 40 kg')
  await page.screenshot({ path: info.outputPath('box.png') })
  await page.locator('button[data-id="last-nail"]').click({ modifiers: ['Shift'] })
  await page.keyboard.press('Escape')
  await open()
  await expect(send).toBeEnabled()
  await expect(send).toContainText('40 / 40 kg')
  await page.screenshot({ path: info.outputPath('full.png') })
  await send.click()
  await frame()
  expect(
    await page.evaluate(() => {
      const g = window.road
      const b = g.props.find((q) => q.name === '巻き上げ場' && !q.floor)!
      return [
        b.items.length,
        !!b.ready,
        g.player.items.filter((s) => s.item === 'nail').reduce((n, s) => n + s.count, 0),
      ]
    }),
  ).toEqual([8, true, 5])
})
