import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('小刀の補修先を見分け、木盾を背に回して短弓へ戻す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = async (name: string) => {
    await page.clock.fastForward(40)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  await key('r')
  // 盾と予備の小刀を拾った直後。砥石は最後の一つで両方の補修には足りない。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const items = window.road.player.items
    items.find((s) => s.id === 'start-knife')!.wear = 20
    items.push(
      { ...stack('guard', 'shield'), slot: 'off' },
      { ...stack('spare', 'knife'), wear: 0 },
      stack('last', 'whetstone'),
    )
  })
  await key('Tab')
  await click('手仕事')
  await shot('bench')
  const choices = page.getByRole('button', { name: /^小刀を補修/ })
  await expect(choices).toHaveCount(2)
  expect
    .soft(await choices.allTextContents())
    .toEqual([
      expect.stringContaining('主手　耐久 20 → 40'),
      expect.stringContaining('袋6　破損 0 → 20'),
    ])
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('compact')
  expect(
    await choices.evaluateAll((rows) => rows.every((b) => b.scrollWidth <= b.clientWidth + 1)),
  ).toBe(true)
  await click('持ち物')
  await click('短弓')
  await expect(page.locator('.bag-info')).toContainText('両手に装備')
  await expect(page.locator('.bag-info')).toContainText('小刀→袋')
  await expect(page.locator('.bag-info')).toContainText('木盾→背')
  await shot('preview')
  await key('Escape')
  await key('r')
  await key('Tab')
  await shot('bow')
  expect(
    await page.evaluate(() => {
      const items = window.road.player.items
      return ['hand', 'off', 'back'].map((slot) => items.find((i) => i.slot === slot)?.item)
    }),
  ).toEqual(['bow', undefined, 'shield'])
  await click('手仕事')
  await page.getByRole('button', { name: /小刀を補修.*袋7.*破損/ }).click()
  await expect(page.locator('.bags')).toHaveCount(0)
  await page.keyboard.down('d')
  await page.clock.fastForward(135)
  await page.keyboard.up('d')
  await expect(page.locator('#notice')).toContainText('中断した')
  expect(
    await page.evaluate(() => window.road.player.items.find((i) => i.id === 'last')?.count),
  ).toBe(1)
})
