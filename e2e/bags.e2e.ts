import { expect, test } from '@playwright/test'
test('表示125％で施療の備蓄を分けて取る。包帯を登録し、予備の麻服を手仕事に使う', async ({
  page,
}, info) => {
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
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  // 調べる直前の位置を再現し、生成された収納の中身をそのまま操作する。
  await page.evaluate(() => {
    const g = window.road
    const chest = g.props.find((p) => p.id === 'D-reserves')!
    Object.assign(g.player, { x: chest.x, y: chest.y + 1, floor: chest.floor })
  })
  await page.clock.fastForward(40)
  await page.keyboard.press('e')
  const panel = page.locator('.bags')
  await expect(panel).toContainText('施療の備蓄')
  await click('包帯 ×2')
  await expect(panel).toContainText('移動後 10.7 kg')
  await click('一つ減らす')
  await expect(panel).toContainText('移動後 10.6 kg')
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
  await click('手仕事')
  const cloth = page.getByRole('button', { name: /^布×3/ })
  await expect(cloth).toBeDisabled()
  await expect(cloth).toContainText('予備の麻服×1（あと1）')
  await click('持ち物')
  await page
    .getByRole('button', { name: '麻服', exact: true })
    .last()
    .click({ modifiers: ['Shift'] })
  await click('手仕事')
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
  expect(await page.evaluate(() => window.road.player.stamina)).toBe(100)
})
