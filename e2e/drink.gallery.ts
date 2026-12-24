import { expect } from '@playwright/test'
import { test } from './turn'

test('遺された荷を開かず井戸に寄り、粗衣と肩袋で水を飲む', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  // 最後の出血直前だけを用意し、再出発と第一歩からは入力だけを使う。
  await page.evaluate(() =>
    Object.assign(window.road.player, { hp: 1, bleeding: true, bleedTicks: 89 }),
  )
  await page.clock.fastForward(135)
  // 倒れた体を映す時間を過ぎると、次の弔い人を選ぶ画面になる。
  await page.clock.fastForward(2500)
  await page.clock.fastForward(2500)
  await expect(page.locator('#menu h2')).toHaveText('次の弔い人')
  await click('工兵')
  await click('村へ向かう')
  const read = async (name: string) => {
    await page.clock.fastForward(70)
    const result = await page.evaluate(() => {
      const g = window.road
      const el = document.getElementById('prompt')!
      const r = el.getBoundingClientRect()
      return {
        x: g.player.x,
        y: g.player.y,
        items: g.player.items.map((s) => s.item),
        bag: g.props
          .find((b) => b.name === '遺された荷')
          ?.items.map((s) => [s.item, s.count, s.water]),
        water: g.player.water,
        notice: g.notice,
        prompt: el.textContent,
        fits:
          r.x >= 0 &&
          r.right <= innerWidth &&
          r.bottom <= innerHeight &&
          el.scrollWidth <= el.clientWidth + 1,
      }
    })
    console.log(name, JSON.stringify(result))
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return result
  }
  const start = await read('spawn')
  await page.keyboard.down('a')
  await page.keyboard.down('w')
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 10; i++) await page.clock.fastForward(135)
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  const near = await read('well')
  await page.keyboard.press('e')
  const sip = await read('drink')
  expect(start.items.toSorted()).toEqual(['bag', 'rough'])
  expect(start.bag?.length).toBeGreaterThan(2)
  expect(near.prompt).toContain('井戸')
  expect(near.prompt).toContain('飲む')
  expect(near.fits).toBe(true)
  expect(sip.water - near.water).toBeGreaterThan(24.9)
  expect(sip.water - near.water).toBeLessThanOrEqual(25)
  expect(sip.notice).toContain('井戸の水')
  expect(sip.bag).toEqual(start.bag)
  expect(sip.items).toEqual(start.items)
})
