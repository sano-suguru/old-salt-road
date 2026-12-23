import { writeFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

// 石橋村の初動を含め、井戸、湧水、果樹のある所から立ち位置を選ぶ。
test('水辺と果樹', async ({ page }, info) => {
  await page.goto('/e2e/frames.ts')
  const views = await page.evaluate(async () => {
    const { valley518 } = await import('../tests/valleyFixture.ts')
    const { start } = await import('../tests/journey.ts')
    const { createScene } = await import('../src/view/scene.ts')
    const { readPixels } = await import('./frames.ts')
    const { blocked } = await import('../src/world/space.ts')
    const { centre } = await import('../src/world/terrain.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 640
    canvas.height = 360
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })!
    const draw = createScene(gl)
    const g = start(valley518(), 518, '工兵')
    const photos = []
    for (const id of 'ABCDEF') {
      const town = g.props.filter((b) => b.id.startsWith(id + '-town-'))
      const spring = town.find((b) => b.name === '湧水')!
      const fruit = town.filter((b) => b.kind === 'apple').slice(2)
      const x = fruit.reduce((s, b) => s + b.x, 0) / fruit.length
      const y = fruit.reduce((s, b) => s + b.y, 0) / fruit.length
      const plots = [
        ['well', centre(id), 16],
        ['spring', { x: spring.x - 1.5, y: spring.y, floor: 0 }, 24],
        ['fruit', { x, y, floor: 0 }, 16],
      ] as const
      for (const [label, p, k] of plots) {
        const spot = [0, 0.75, -0.75, 1.5, -1.5, 2.25, -2.25, 3, -3]
          .map((dx) => ({ x: p.x + dx, y: p.y, floor: p.floor }))
          .find((v) => !blocked(g, v))
        if (!spot) throw Error(id + label)
        Object.assign(g.player, spot)
        draw(g, { ...spot, k, angle: 30, low: false, alpha: 0, reveal: true })
        const pixels = readPixels(gl, 640, 360)
        photos.push({
          name: id + '-' + label,
          colors: new Set(pixels).size,
          png: canvas.toDataURL().split(',')[1]!,
        })
      }
    }
    return photos
  })
  expect(views).toHaveLength(18)
  await Promise.all(
    views.map(({ name, colors, png }) => {
      expect(colors).toBeGreaterThan(100)
      return writeFile(info.outputPath(name + '.png'), Buffer.from(png, 'base64'))
    }),
  )
})

test('石橋村の湧水から畑の南を走り、収穫した木のそばで旅を再開する', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const shoot = async (label: string) => {
    await page.screenshot({ path: info.outputPath(label + '.png') })
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await seasoned(page)
  // ここからは操作だけで水を飲み、畑を抜け、果樹園まで行く。
  await page.evaluate(() => {
    const g = window.road
    const source = g.props.find((b) => b.id === 'D-town-1')!
    Object.assign(g.player, { x: source.x - 1.5, y: source.y, water: 55 })
  })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  await frames(1)
  await shoot('source')
  await page.keyboard.down('e')
  await frames(4)
  await page.keyboard.up('e')
  await expect(page.locator('#menu h3')).toHaveText(['湧水', '石　右奥', '石　手前'])
  await expect(
    page.getByRole('group', { name: '石　手前' }).getByRole('button', { name: '石を採る' }),
  ).toHaveCount(1)
  await shoot('drink')
  await click('その場で水を飲む')
  await frames(1)
  const water = await page.evaluate(() => window.road.player.water)
  expect(water).toBeGreaterThan(79)
  expect(water).toBeLessThanOrEqual(80)
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('s')
  await frames(15)
  await page.keyboard.up('s')
  await page.keyboard.down('a')
  await frames(33)
  await page.keyboard.up('a')
  await page.keyboard.up('ShiftLeft')
  await frames(1)
  await shoot('fruit')
  const crop = () =>
    page.evaluate(() => {
      const g = window.road
      const tree = g.props.find((b) => b.id === 'D-town-9')!
      return {
        x: g.player.x,
        y: g.player.y,
        ready: tree.ready,
        apples: g.player.items
          .filter((s) => s.item === 'apple')
          .reduce((sum, s) => sum + s.count, 0),
      }
    })
  const spot = await crop()
  console.log({ spot, water })
  await expect(page.locator('#prompt')).toContainText('リンゴ')
  const time = await page.evaluate(() => window.road.time)
  await page.keyboard.press('e')
  await frames(1)
  const prompt = page.locator('#prompt')
  const due = /次は2日目\s+14:\d{2}ごろ/
  await expect(prompt).toContainText(due)
  await shoot('bare')
  const stored = await crop()
  expect(stored).toEqual({ ...spot, ready: time + 86400, apples: spot.apples + 1 })
  await page.keyboard.press('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
  await page.keyboard.press('e')
  expect(await crop()).toEqual(stored)
  await expect(page.locator('#notice')).toContainText(due)
  await expect(prompt).not.toContainText(due)
  await shoot('return')
})
