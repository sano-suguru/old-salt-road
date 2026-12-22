import { expect } from '@playwright/test'
import { test } from './turn'

test.beforeEach(async ({ page }) => {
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
})

test('11A　期限切れのパンを残し、足元の一食で渡守から縄をもらう', async ({ page }, info) => {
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

test('11A　渡守の前を横切っても別の荷のパンで支払わない', async ({ page }, info) => {
  // 渡守の前にパンを二つ、画面の左右に2 m離して置く。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = window.road
    const a = g.actors.find((b) => b.name === '渡守')!
    const p = g.player
    Object.assign(p, { x: a.x + 1.23, y: a.y + 0.13 })
    p.items.push(stack('east', 'bread', 1, g.time))
    transfer(g, 'east', null)
    Object.assign(p, { x: a.x - 0.5, y: a.y + 1.13 })
    transfer(g, 'start-bread', null)
  })
  const frame = () => page.clock.fastForward(135)
  const payment = () =>
    page.evaluate(async () => {
      const { exchangePlan } = await import('../src/game/inventory.ts')
      return exchangePlan(window.road, { bread: 1 }, { rope: 2 }, true).booking?.parts[0]?.id
    })
  const goods = () =>
    page.evaluate(() => {
      const g = window.road
      return {
        bread: g.props
          .filter((b) => b.name === '置いた荷')
          .flatMap((b) => b.items.map((s) => s.id)),
        rope: g.player.items.find((s) => s.item === 'rope')?.count ?? 0,
        traded: g.actors.find((a) => a.name === '渡守')!.traded ?? null,
      }
    })
  await frame()
  await page.keyboard.press('e')
  const trade = page.getByRole('button', { name: /パン1（足元）と縄2を交換/ })
  await expect(trade).toBeVisible()
  expect(await payment()).toBe('start-bread')
  await page.keyboard.down('d')
  for (let i = 0; i < 7; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await frame()
  }
  await page.keyboard.up('d')
  expect(await payment()).toBe('east')
  await page.screenshot({ path: info.outputPath('choice.png') })
  await trade.click()
  await frame()
  await page.screenshot({ path: info.outputPath('payment.png') })
  expect(await goods()).toEqual({ bread: ['east', 'start-bread'], rope: 0, traded: null })
  await expect(page.locator('#notice')).toContainText('選び直')
  await page.keyboard.press('e')
  await trade.click()
  await frame()
  expect(await goods()).toEqual({ bread: ['start-bread'], rope: 2, traded: 0 })
})
