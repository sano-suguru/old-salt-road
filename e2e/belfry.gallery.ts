import { expect } from '@playwright/test'
import { withCaptions, test } from './turn'

test('閉じた正門の外で引き綱を引き、前庭と格子下に鐘を響かせる', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await withCaptions(page)
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 584.85, y: 1509.05 })
  })
  await page.keyboard.down('w')
  await page.keyboard.down('d')
  for (let i = 0; i < 5; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  await page.keyboard.up('w')
  await page.keyboard.up('d')
  await shot('pull')
  expect(await page.locator('#prompt').textContent()).toContain('鐘楼の引き綱')
  await page.keyboard.press('e')
  await click('引き綱を引いて鐘を鳴らす')
  await page.clock.fastForward(135)
  await shot('rings')
  await expect(page.locator('#caption')).toContainText('右奥・前庭の鐘')
  const heard = await page.evaluate(() => {
    const g = window.road
    return {
      gate: g.props.find((b) => b.name === '教会の正門')!.open,
      known: g.discoveries,
      sounds: g.noises.filter((n) => n.name.includes('鐘')),
    }
  })
  expect(heard.gate).toBe(false)
  expect(heard.known).toContain('D-cord')
  expect(heard.known).not.toContain('D-bell')
  expect(heard.sounds).toMatchObject([
    { name: '前庭の鐘', floor: 0 },
    { name: '頭上の鐘', floor: -1 },
  ])
  await page.keyboard.press('f')
  await page.clock.fastForward(135)
  await shot('reverse')
  await expect(page.locator('#caption')).toContainText('右手前・前庭の鐘')
  await page.keyboard.press('e')
  await click('引き綱を引いて鐘を鳴らす')
  await page.clock.fastForward(135)
  expect(await page.evaluate(() => window.road.notice)).toContain('まだ鐘が揺れている')
  await page.keyboard.press('m')
  await expect(page.locator('.map canvas')).toBeVisible()
  await shot('map')
  await page.keyboard.press('m')
  // 最後の一枚だけ破損した姿。手斧で吊り木を断つ手順と保存は bell.test.ts で確認。
  await page.evaluate(() => {
    window.road.props.find((b) => b.id === 'D-bell')!.hp = 0
  })
  await page.keyboard.press('q')
  await page.clock.fastForward(135)
  await shot('broken')
  await page.keyboard.press('e')
  await expect(page.getByText('吊り木が折れ、綱はたるんでいる')).toBeVisible()
})
