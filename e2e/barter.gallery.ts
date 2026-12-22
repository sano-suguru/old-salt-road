import { expect } from '@playwright/test'
import { test } from './turn'

test('11A　期限切れのパンを残し、足元の一食で渡守から縄をもらう', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 60000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))

  // 交換の直前、鍋と古いパンを持った従士が、新しいパンだけを地面に置いた状態。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = window.road
    const owner = g.actors.find((a) => a.name === '渡守')!
    const p = g.player
    Object.assign(p, { x: owner.x - 1, y: owner.y })
    p.items.find((i) => i.item === 'bread')!.expires = [g.time - 1]
    p.items.push(stack('pot', 'pot'), stack('fresh', 'bread', 1, g.time))
    transfer(g, 'fresh', null)
  })
  await page.clock.fastForward(135)
  await page.keyboard.press('e')
  const trade = page.getByRole('button', { name: /交換後/ })
  await expect(trade).toBeVisible()
  await page.screenshot({ path: info.outputPath('barter.png') })
  await expect(trade).toContainText('交換後 12.30 kg')
  await expect(trade).toContainText('足元')
  await trade.click()
  await page.clock.fastForward(135)
  await expect(page.locator('#notice')).toContainText('交換後 12.30 kg')
  await page.screenshot({ path: info.outputPath('settled.png') })
  await page.keyboard.press('Tab')
  await expect(page.locator('.bags')).toContainText('12.3 kg / 26 kg　走ると消耗大')
  await expect(page.locator('[data-id="start-bread"]')).toContainText('全て傷み')
  await page.screenshot({ path: info.outputPath('received.png') })
})
