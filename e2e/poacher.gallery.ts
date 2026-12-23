import { expect } from '@playwright/test'
import { test } from './turn'

test('猟師宅で炉と鎖を見分け、足元の揃えた靴を調べる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(() => Object.assign(window.road.player, { x: 465.45, y: 464.08 }))
  const photo = async (name: string) => {
    await page.clock.fastForward(135)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await photo('whole')
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await photo('front')
  await page.keyboard.press('f')
  await photo('door')
  await page.keyboard.press('f')
  await photo('back')
  await page.keyboard.press('f')
  await photo('side')
  // 300度の左下が西。炉の北を通って武器架の手前へ。
  await page.keyboard.down('a')
  await page.keyboard.down('s')
  for (let i = 0; i < 6; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(135)
  }
  await page.keyboard.up('a')
  await page.keyboard.up('s')
  const end = await page.evaluate(() => {
    const { x, y } = window.road.player
    return { x, y }
  })
  expect(end.x).toBeCloseTo(463.68, 0)
  expect(end.y).toBeCloseTo(464.08, 1)
  await page.keyboard.press('f')
  await photo('near')
  await expect(page.locator('#prompt')).toHaveText('E　太い鎖を調べる')
  await page.keyboard.press('e')
  await photo('read')
  await expect(page.locator('#notice')).toHaveText('太い鎖の脇に靴が揃えてある')
})
