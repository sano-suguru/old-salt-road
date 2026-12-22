import { expect } from '@playwright/test'
import { test } from './turn'

test('02・09 農家で横になり、視点を回して寝具と荷物、起きる操作を確かめる', async ({
  page,
}, info) => {
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const step = () => page.clock.fastForward(135)
  const shot = async (name: string) => {
    await step()
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  // 省略した井戸・台所の手順は配布版の settle.release から続けて調べる。
  await page.evaluate(() => {
    const g = window.road
    Object.assign(g.player, { x: 511.52, y: 1500.31 })
  })
  await step()
  await page.keyboard.press('e')
  await shot('menu')
  await click('6時間休む')
  await shot('rest')
  await expect(page.locator('#progress')).toContainText('休息中')
  await expect(page.locator('#progress')).toContainText('あと6時間')
  await page.mouse.move(720, 370)
  await page.mouse.wheel(0, -130)
  await shot('near')
  for (const angle of [120, 210, 300, 30]) {
    // oxlint-disable-next-line no-await-in-loop
    await page.keyboard.press('f')
    // oxlint-disable-next-line no-await-in-loop
    await shot('side-' + angle)
  }
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('small')
  await expect(page.locator('#progress')).toContainText('あと5時間')
  await expect(page.locator('#progress')).toContainText('移動で起きる')
  await expect(page.locator('#prompt')).toHaveText('E　起きる')
  await page.keyboard.down('a')
  await step()
  await page.keyboard.up('a')
  const saved = page.locator('#autosave')
  const notice = page.locator('#notice')
  await expect(saved).toHaveText('保存しました', { timeout: 20000 })
  await shot('wake')
  await expect(notice).toHaveText('休息を中断した')
  await expect(page.locator('#progress')).toBeEmpty()
  await page.clock.fastForward(3100)
  await expect(saved).toBeEmpty()
  await page.evaluate(() => {
    window.road.player.water = 20.001
  })
  await page.keyboard.press('e')
  await click('1時間休む')
  await step()
  await expect(saved).toHaveText('保存しました', { timeout: 20000 })
  await expect(notice).toHaveText('喉の渇きで目が覚めた')
  await shot('dry')
  const visible = await page.evaluate(() => {
    const clock = document.getElementById('clock')!.getBoundingClientRect()
    const autosave = document.getElementById('autosave')!.getBoundingClientRect()
    const message = document.getElementById('notice')!.getBoundingClientRect()
    return clock.bottom < autosave.top && message.right < autosave.left
  })
  expect(visible).toBe(true)
  await page.evaluate(() => {
    window.road.player.water = 65
  })
  await page.keyboard.press('e')
  await click('3時間休む')
  await step()
  await expect(page.locator('#progress')).toContainText('あと3時間')
  const before = await page.evaluate(() => ({ x: window.road.player.x, y: window.road.player.y }))
  await page.keyboard.press('e')
  await step()
  await expect(saved).toHaveText('保存しました', { timeout: 20000 })
  await expect(notice).toHaveText('休息を中断した')
  await expect(page.locator('#progress')).toBeEmpty()
  await expect(page.locator('#prompt')).toHaveText('E　寝具')
  expect(await page.evaluate(() => ({ x: window.road.player.x, y: window.road.player.y }))).toEqual(
    before,
  )
})
