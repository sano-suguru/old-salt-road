import { expect } from '@playwright/test'
import { test } from './turn'

test('主手の小刀で麻服を裂き、背の片手剣を使い切らない', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const shot = async (name: string) => {
    await page.clock.fastForward(40)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 支給の剣を使い込んでから予備の麻服と小刀を拾った段階。工具を使う作業の表示も比べる。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const items = window.road.player.items
    items.find((s) => s.item === 'sword')!.wear = 1
    items.push(stack('knife', 'knife'), stack('spare', 'linen'), {
      ...stack('hammer', 'crudeMallet'),
      wear: 1,
    })
  })
  await page.keyboard.press('Tab')
  await click('小刀')
  await click('装備')
  await click('手仕事')
  const cloth = page.getByRole('button', { name: /^布×3/ })
  await expect(cloth).toBeEnabled()
  await shot('sword')
  expect.soft(await cloth.textContent()).toContain('小刀（主手 40→39）')
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('compact')
  expect
    .soft(
      await page
        .locator('.craft-list button')
        .evaluateAll((rows) =>
          rows.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
        ),
    )
    .toEqual([])
  await cloth.click()
  // 一度の更新は4 tickまで。90 tickで完了する。
  for (let i = 0; i < 24; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  await page.keyboard.press('Tab')
  await shot('result')
  expect(
    await page.evaluate(() => {
      const items = window.road.player.items
      return [
        items.find((s) => s.id === 'start-sword')?.wear,
        items.find((s) => s.id === 'knife')?.wear,
        items.find((s) => s.item === 'cloth')?.count,
        items.filter((s) => s.item === 'linen').length,
      ]
    }),
  ).toEqual([1, 39, 3, 1])
})
