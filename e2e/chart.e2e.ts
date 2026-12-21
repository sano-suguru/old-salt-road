import { expect, test } from '@playwright/test'
test('UI倍率125％で割り当てたキーから地図を開き、拡縮した後も同じ場所の印を消せる', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const click = async (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click()
  await click('設定')
  const scale = page.getByRole('slider', { name: '表示倍率' })
  await scale.press('End')
  for (let n = 0; n < 5; n++) {
    // oxlint-disable-next-line no-await-in-loop
    await scale.press('ArrowLeft')
  }
  await expect(scale).toHaveValue('125')
  await click('地図　M')
  await page.keyboard.press('g')
  await expect(page.getByRole('button', { name: '地図　G' })).toBeVisible()
  await click('戻る')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 25000 })
  await page.keyboard.press('g')
  const sheet = page.locator('.map canvas')
  await expect(sheet).toBeVisible()
  expect(
    await page.locator('.panel.map').evaluate((d) => d.scrollHeight - d.clientHeight),
  ).toBeLessThanOrEqual(1)
  const box = (await sheet.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.66, box.y + box.height * 0.62)
  const mark = async () =>
    page.mouse.click(box.x + box.width * 0.66, box.y + box.height * 0.62, { button: 'right' })
  await mark()
  expect(await page.evaluate(() => window.road.marks)).toHaveLength(1)
  await page.mouse.wheel(0, -100)
  await page.screenshot({ path: info.outputPath('chart.png') })
  await mark()
  expect(await page.evaluate(() => window.road.marks)).toHaveLength(0)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByText(/G 地図/)).toBeVisible()
})
