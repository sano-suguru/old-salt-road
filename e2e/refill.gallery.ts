import { expect } from '@playwright/test'
import { test } from './turn'

test('井戸で汚水の入った革袋を選び直す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const shot = async (name: string) => {
    await page.clock.fastForward(60)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const p = window.road.player
    Object.assign(
      p.items.find((i) => i.item === 'flask')!,
      { water: 2, dirty: true },
    )
    p.items.push({ ...stack('spare', 'flask'), water: 2, dirty: true })
  })
  const water = () =>
    page.evaluate(() =>
      window.road.player.items
        .filter((i) => i.item === 'flask')
        .map((i) => [i.id, i.water, i.dirty]),
    )
  const before = await water()
  await page.keyboard.down('a')
  await page.keyboard.down('w')
  for (let i = 0; i < 10; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  const show = async () => {
    await page.keyboard.down('e')
    for (let i = 0; i < 4; i++) {
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(135)
    }
    await page.keyboard.up('e')
    await expect(page.getByRole('heading', { name: '井戸' })).toBeVisible()
  }
  await page.keyboard.press('e')
  await shot('short')
  expect(await water()).toEqual(before)
  await show()
  const supply = page.getByRole('button', { name: '革袋に水をくむ' })
  await expect(supply).toBeDisabled()
  await expect(supply).toHaveAccessibleDescription('水を足せる袋がない')
  await shot('well')
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('small')
  const items = page.getByRole('button', { name: /汚水.*捨て/ })
  expect(await items.count()).toBe(2)
  expect(
    await items.evaluateAll((bs) =>
      bs.every(
        (b) =>
          b.clientWidth >= b.scrollWidth - 1 && b.getBoundingClientRect().bottom <= innerHeight,
      ),
    ),
  ).toBe(true)
  await page.keyboard.press('Escape')
  expect(await water()).toEqual(before)
  await show()
  await items.last().click()
  await shot('clean')
  expect(await water()).toEqual([before[0], ['spare', 4, false]])
  await page.keyboard.press('Tab')
  await shot('bag')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(page.locator('#hud')).toBeHidden()
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  expect(await water()).toEqual([before[0], ['spare', 4, false]])
})
