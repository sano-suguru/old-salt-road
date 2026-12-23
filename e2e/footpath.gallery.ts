import { expect } from '@playwright/test'
import { test } from './turn'

test('短い寄り道から戻っても、歩いた場所から24 mまでの地形を残す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const sheet = page.locator('.map canvas')
  const record = async (name: string, fixed = false) => {
    if (!fixed) await page.keyboard.press('m')
    await expect(sheet).toBeVisible()
    await page.screenshot({ path: info.outputPath(name + '.png') })
    const data = await page.evaluate((anchored) => {
      const center = anchored ? { x: 510, y: 1510 } : window.road.player
      const g = window.road
      const h = g.houses.find((s) => s.id === 'D-h11')!
      const ctx = document.querySelector<HTMLCanvasElement>('.map canvas')!.getContext('2d')!
      const sample = (x: number, y: number) => {
        const px = ctx.getImageData(
          Math.round(780 + (x - center.x) * 16) - 3,
          Math.round(440 + (y - center.y) * 16) - 3,
          7,
          7,
        )
        let tile = 0
        for (let i = 0; i < px.data.length; i += 4)
          if (
            px.data[i]! >= 100 &&
            px.data[i]! < 140 &&
            px.data[i + 1]! <= 100 &&
            px.data[i + 2]! < 70
          )
            tile++
        return tile
      }
      return {
        x: g.player.x,
        y: g.player.y,
        h,
        points: g.visited.length,
        tiles: sample(535, 1517),
        far: sample(540, 1517),
      }
    }, fixed)
    console.log(name, data)
    await page.keyboard.press('Escape')
    return data
  }
  async function walk(key: string) {
    await page.keyboard.down(key)
    for (let i = 0; i < 17; i++) {
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(135)
    }
    await page.keyboard.up(key)
    await page.clock.fastForward(135)
  }
  const start = await record('start')
  // 同じ縮尺・中心で紙面を表示したまま歩く。照準、固定更新、移動の入力は通常どおり。
  await page.keyboard.press('m')
  await walk('d')
  const live = await record('live', true)
  expect(live.tiles).toBeGreaterThan(30)
  expect(live.far).toBe(0)
  const east = await record('east')
  await walk('a')
  const back = await record('back')
  expect(Math.hypot(east.x - start.x, east.y - start.y)).toBeGreaterThan(4)
  expect(Math.hypot(back.x - start.x, back.y - start.y)).toBeLessThan(0.2)
  expect(start.tiles).toBe(0)
  expect(Math.hypot(535 - east.x, 1517 - east.y)).toBeLessThan(24)
  expect(Math.hypot(540 - east.x, 1517 - east.y)).toBeGreaterThan(24)
  expect(east.tiles).toBeGreaterThan(30)
  expect(back.tiles).toBeGreaterThan(30)
  expect(back.far).toBe(0)
  await page.keyboard.press('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  const resumed = await record('again')
  expect(resumed.tiles).toBeGreaterThan(30)
  expect(resumed.far).toBe(0)
})
