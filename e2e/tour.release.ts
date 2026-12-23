import { expect } from '@playwright/test'
import { test } from './turn'

// 村からの通し試験で取得した記録だけを使う。製品版には状態注入用のAPIを残さない。
for (const [name, area, turn] of [
  ['bridge', 'アルブルック村', ''],
  ['chapel', 'アルブルック村', ''],
  ['nave', '教会', ''],
  ['crypt', '納骨堂', 'q'],
] as const) {
  test('製品ビルドで旅の記録を開く　' + name, async ({ page }, info) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.clock.install()
    await page.goto('/')
    const click = async (label: string) =>
      page.getByRole('button', { name: label, exact: true }).first().click()
    await click('世界を選ぶ')
    const choose = page.waitForEvent('filechooser')
    await click('取り込む')
    await (await choose).setFiles('test-results/road/' + name + '.json')
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(new Date(now + 60000))
    await click('続きから')
    await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 })
    if (turn) await page.keyboard.press(turn)
    await page.clock.fastForward(100)
    await expect(page.locator('#world')).toHaveAttribute('aria-label', RegExp(area))
    expect(await page.evaluate(() => 'road' in window)).toBe(false)
    await page.screenshot({ path: info.outputPath(name + '.png') })
    if (name === 'nave') {
      await page.keyboard.press('m')
      await page.screenshot({ path: info.outputPath('travels.png') })
      await page.keyboard.press('Escape')
    }
    await page.keyboard.press('Escape')
    await page.clock.resume()
    await click('保存してタイトルへ')
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    expect(errors).toEqual([])
  })
}
