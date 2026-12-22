import { expect, test } from '@playwright/test'

test('割り当てできないキーを断り、済んだ操作の案内を消し、武器の消耗を伝える', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  for (const key of ['Control', 'Meta']) {
    // oxlint-disable-next-line no-await-in-loop
    await click('押し返す　Space')
    // oxlint-disable-next-line no-await-in-loop
    await page.keyboard.press(key)
    // oxlint-disable-next-line no-await-in-loop
    await expect(page.getByText(/このキーは使えません/)).toHaveCount(1)
  }
  await click('押し返す　Space')
  await page.keyboard.press('g')
  await expect(page.getByRole('button', { name: '押し返す　G' })).toBeVisible()
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  await page.keyboard.press('b')
  await page.keyboard.press('Escape')
  await page.keyboard.press('g')
  await page.evaluate(() => {
    const p = window.road.player
    p.items.find((s) => s.slot === 'hand')!.wear = 3
    Object.assign(p, { x: 507.5, y: 1509 })
  })
  await expect(page.locator('#hint')).toContainText('操作一覧')
  await page.keyboard.press('e')
  await expect(page.locator('#hint')).toHaveText('')
  await expect(page.locator('#state')).toContainText('残り3回')
  const done = await page.evaluate(() => JSON.parse(localStorage.getItem('road-settings')!).seen)
  expect(done).toEqual(expect.arrayContaining(['build', 'push', 'actions']))
  await page.screenshot({ path: info.outputPath('wear.png') })
})
