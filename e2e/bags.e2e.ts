import { expect, type Page } from '@playwright/test'
import { test } from './turn'

async function start(page: Page) {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  const action = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => action(name).click()
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  return { action, click }
}

test('表示125％で施療の備蓄を分けて取る。包帯を登録し、予備の麻服を作るに使う', async ({
  page,
}, info) => {
  const { click } = await start(page)
  // 調べる直前の位置を再現し、生成された収納の中身をそのまま操作する。
  await page.evaluate(() => {
    const g = window.road
    const chest = g.props.find((p) => p.id === 'D-reserves')!
    Object.assign(g.player, { x: chest.x, y: chest.y + 1, floor: chest.floor })
    // 手入れの済んだ得物では、一覧に補修が並ばない。
    for (const s of g.player.items) if (s.slot === 'hand') s.wear = 80
  })
  await page.clock.fastForward(40)
  await page.keyboard.press('e')
  const panel = page.locator('.bags')
  await expect(panel).toContainText('施療の備蓄')
  await click('包帯 ×2')
  await expect(panel.locator('.quantity')).toContainText('2')
  await click('一つ減らす')
  await expect(panel.locator('.quantity')).toContainText('1')
  await page.screenshot({ path: info.outputPath('split.png') })
  await click('取る')
  expect(
    await page.evaluate(() => {
      const g = window.road
      return [g.player.items, g.props.find((b) => b.id === 'D-reserves')!.items].map(
        (items) => items.find((s) => s.item === 'bandage')?.count,
      )
    }),
  ).toEqual([1, 1])
  await click('包帯')
  await click('2 パン')
  expect(await page.evaluate(() => window.road.quick[1])).toBe('bandage')
  await page.screenshot({ path: info.outputPath('register.png') })
  await click('作る')
  const cloth = page.getByRole('button', { name: /^布×3/ })
  await expect(cloth).toBeDisabled()
  await expect(cloth).toContainText('予備の麻服×1（1つ足りない）')
  await click('持ち物')
  await page
    .getByRole('button', { name: '麻服', exact: true })
    .last()
    .click({ modifiers: ['Shift'] })
  await click('作る')
  await expect(cloth).toBeEnabled()
  await expect(page.getByRole('button', { name: /^太矢/ })).toBeInViewport({ ratio: 0.99 })
  await page.screenshot({ path: info.outputPath('craft.png') })
  expect(await panel.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(
    1,
  )
  await cloth.click()
  await expect(panel).toHaveCount(0)
  await page.clock.fastForward(40)
  await expect(page.locator('#progress')).toContainText('布×3')
  await expect(page.locator('#notice')).not.toContainText('布×3')
  await page.screenshot({ path: info.outputPath('working.png') })
  expect(await page.evaluate(() => window.road.player.stamina)).toBe(100)
})

test('納屋で袋と長物を選んでも、装備先を確かめるまで移さない', async ({ page }, info) => {
  const { action, click } = await start(page)
  await page.evaluate(() => {
    const g = window.road
    const rack = g.props.find((b) => b.id === 'D-h1-33')!
    Object.assign(g.player, { x: rack.x, y: rack.y - rack.h / 2 - 0.4 })
  })
  await page.clock.fastForward(40)
  await page.keyboard.press('e')
  const panel = page.locator('.bags')
  const shift = (name: string) => action(name).click({ modifiers: ['Shift'] })
  const equipment = () =>
    page.evaluate(() =>
      Object.fromEntries(window.road.player.items.filter((s) => s.slot).map((s) => [s.slot, s.id])),
    )
  const original = await equipment()
  await expect(action('丈夫な袋')).toBeVisible()
  await shift('丈夫な袋')
  expect(await equipment()).toEqual(original)
  await expect(panel).toContainText('肩袋をここに預ける')
  await expect(panel).toContainText('もっと入る')
  await page.screenshot({ path: info.outputPath('exchange.png') })
  await click('背負い替える')
  expect((await equipment()).bag).toBeDefined()
  expect((await equipment()).bag).not.toBe(original.bag)
  await expect(panel.locator('.bag-list').last().locator('[data-id="start-bag"]')).toHaveCount(1)
  await shift('木盾')
  await shift('木盾')
  expect((await equipment()).back).toBeUndefined()
  await click('背に掛ける')
  expect((await equipment()).back).toBe(original.off)
  await shift('片手剣')
  await click('片手剣')
  expect((await equipment()).hand).toBeUndefined()
  await click('右手に持つ')
  expect((await equipment()).hand).toBe(original.hand)
})
