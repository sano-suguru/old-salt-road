import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'

test('施療棟の簡易寝台で眠り、横向きに移してもう一度休む', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const key = (name: string) => page.keyboard.press(name)
  const frame = () => page.clock.fastForward(135)
  const shot = async (name: string) => {
    await frame()
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('522')
  await click('修道騎士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const original = await page.evaluateHandle(() => {
    Object.assign(window.road.player, { x: 602.2, y: 1501 })
    return window.road
  })
  await frame()
  const wheel = (deltaY: number) =>
    page
      .locator('#world')
      .evaluate((el, delta) => el.dispatchEvent(new WheelEvent('wheel', { deltaY: delta })), deltaY)
  await page.mouse.move(720, 380)
  await wheel(-100)
  await shot('cot')
  await key('e')
  await click('1時間休む')
  await shot('sleep')
  await expect(page.locator('#progress')).toContainText('休息中')
  await key('e')
  await frame()
  await expect(page.locator('#autosave')).toHaveText('保存しました', { timeout: 30000 })
  await key('e')
  await click('ここを帰還先にする')
  await key('e')
  await click('簡易寝台を移す　6秒')
  const to = projection(30, 24).project(1.3, -0.5, 0)
  await page.mouse.move(640 + to.x * 2, 360 + to.y * 2)
  await wheel(100)
  await shot('plan')
  await expect(page.locator('#prompt')).toContainText(/寝具\s+移す\s+6秒/)
  await page.mouse.down()
  await page.mouse.up()
  await frame()
  await expect(page.locator('#progress')).toContainText('簡易寝台を移す')
  // 1フレーム4tick。移設は6秒、180tick。
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 44; i++) await frame()
  await shot('across')
  await expect(page.locator('#progress')).toBeEmpty()
  await key('e')
  await click('6時間休む')
  await shot('rest')
  await expect(page.locator('#progress')).toContainText('休息中')
  for (const side of [120, 210, 300, 30]) {
    // oxlint-disable-next-line no-await-in-loop
    await key('f')
    // oxlint-disable-next-line no-await-in-loop
    await shot('view-' + side)
  }
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(page.locator('#hud')).toBeHidden()
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await expect(page.locator('#progress')).toContainText('休息中')
  expect(await original.evaluate((g) => g !== window.road)).toBe(true)
  await page.screenshot({ path: info.outputPath('loaded.png') })
  expect(
    await page.evaluate(() => {
      const { player, props } = window.road
      const b = props.find((p) => p.id === player.restBed)!
      return [player.bed, b.id, b.name, b.x, b.y, b.w, b.h]
    }),
  ).toEqual(['D-bed', 'D-bed', '簡易寝台', 603.5, 1500.5, 1.8, 1.1])
})
