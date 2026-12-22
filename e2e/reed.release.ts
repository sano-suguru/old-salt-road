import { expect } from '@playwright/test'
import { test } from './turn'

for (const [moment, place] of [
  ['fire', '漁師宅'],
  ['light', '鬼火'],
] as const)
  test('葦原での滞在　' + place, async ({ page }, info) => {
    test.skip(!process.env.OSR_REEDS, '種518の巡礼で夜霧を待った後に実行')
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const file = 'coverage/pilgrim/' + moment + '.json'
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
    await page.clock.install()
    await page.goto('/')
    await click('世界を選ぶ')
    const picker = page.waitForEvent('filechooser')
    await click('取り込む')
    await (await picker).setFiles(file)
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
    await click('続きから')
    await expect(page.locator('#hud')).toBeVisible()
    await page.clock.fastForward(120)
    await expect(page.locator('#place')).toContainText(moment === 'fire' ? '漁師宅' : '葦原')
    await expect(page.locator('#clock')).toHaveText(
      moment === 'fire' ? /2日目.+05:15.+晴れ/ : /8日目.+22:00.+霧/,
    )
    async function capture(heading: number) {
      if (heading !== 30) await page.keyboard.press('f')
      await page.clock.fastForward(120)
      await page.screenshot({ path: info.outputPath(moment + heading + '.png') })
    }
    await capture(30)
    await capture(120)
    await capture(210)
    await capture(300)
    expect(errors).toEqual([])
  })
