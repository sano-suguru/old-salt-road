import { expect } from '@playwright/test'
import { test } from './turn'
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
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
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
test('農家で休み、家と地下に別々の印を付ける。別階から壊れた帰還先を見直す', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  await page.evaluate(() => {
    const g = window.road
    const bed = g.props.find((b) => b.house === 'D-h0' && b.kind === 'bed')!
    Object.assign(g.player, { x: bed.x - 1, y: bed.y })
    // 戸を閉めた農家で次の目視更新に進む。
    g.tick += 59 - (g.tick % 60)
  })
  await page.clock.fastForward(135)
  async function action(name: string) {
    await page.keyboard.down('e')
    await page.clock.fastForward(135)
    await page.clock.fastForward(135)
    await page.clock.fastForward(135)
    await page.clock.fastForward(135)
    await page.keyboard.up('e')
    await click(name)
  }
  await action('ここを帰還先にする')
  await action('うたた寝する')
  await page.keyboard.press('m')
  await expect(page.locator('.map-live')).toContainText('休息中')
  const sheet = page.locator('.map canvas')
  const mark = () => sheet.click({ button: 'right' })
  await click('家')
  await mark()
  await expect(page.locator('.map').getByRole('status')).toContainText('家の印を付けた')
  await click('地下')
  await click('危険')
  await mark()
  expect(await page.evaluate(() => window.road.marks.map((m) => [m.kind, m.floor]))).toEqual([
    ['家', 0],
    ['危険', -1],
  ])
  await page.evaluate(() => {
    const g = window.road
    g.props.find((b) => b.id === g.player.bed)!.hp = 0
    if (g.player.rest <= 0) throw Error('休息を始められなかった')
  })
  // 休息の中断で8倍速から戻る。定期更新の10 tickを待たず、次の描画で地図も追いつく。
  await page.clock.fastForward(35)
  expect(await page.evaluate(() => window.road.player.rest)).toBe(0)
  await page.screenshot({ path: info.outputPath('chart-wake.png') })
  await expect(page.locator('.map-live')).not.toContainText('休息中')
  await expect(page.locator('.map-home')).toContainText('破損')
  await click('帰還先')
  await expect(page.getByRole('button', { name: '地上' })).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: info.outputPath('chart-shelter.png') })
})
