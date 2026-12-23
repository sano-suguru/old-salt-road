import { expect } from '@playwright/test'
import { test } from './turn'

test('前文は操作を止めず、最後の蜜蝋を使うと文章を挟んで同じ世界へ戻る', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('button', { name: '世界を選ぶ' }).click()
  await page.getByRole('button', { name: '新しい世界を作る' }).first().click()
  await page.getByLabel('シード').fill('518')
  await page.getByRole('button', { name: 'アルブルック村へ' }).click()
  const foreword = page.locator('#foreword')
  await expect(foreword).toContainText('最後の蜜蝋', { timeout: 25000 })
  const x = await page.evaluate(() => window.road.player.x)
  await page.keyboard.down('d')
  await expect
    .poll(() => page.evaluate((from) => Math.abs(window.road.player.x - from), x))
    .toBeGreaterThan(0.5)
  await page.keyboard.up('d')

  // 炉まで歩く手順は遠征の試験で扱う。ここでは到達後の操作から始める。
  await page.evaluate(() => {
    const g = window.road
    const tag = g.props.find((b) => b.id === 'under-D-n0')!
    g.actors = g.actors.filter((a) => a.floor >= 0)
    Object.assign(g.player, { x: tag.x, y: tag.y + 0.9, floor: -1 })
  })
  await page.keyboard.press('e')
  await expect(page.locator('#notice')).not.toBeEmpty()
  await page.keyboard.down('e')
  const light = page.getByRole('button', { name: /炉の中の者たち/ })
  await expect(light).toBeVisible()
  await page.keyboard.up('e')
  await light.click()
  await expect(page.locator('.epilogue')).toContainText('煙は途切れていた', { timeout: 30000 })
  const stopped = await page.evaluate(() => window.road.tick)
  await page.keyboard.press('w')
  expect(await page.evaluate(() => window.road.tick)).toBe(stopped)
  await page.getByRole('button', { name: '目を開ける' }).click()
  await expect(page.locator('#hud')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.road.tick)).toBeGreaterThan(stopped)
  expect(await page.evaluate(() => window.road.ending)).toEqual({ choice: 'furnace', seen: true })
  expect(errors).toEqual([])
})
