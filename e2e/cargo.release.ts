import { readFileSync } from 'node:fs'
import { expect } from '@playwright/test'
import { test } from './turn'

// 全行程で記録した荷を配布ビルドへ持ち込み、乗ったまま移動した結果を書き出す。
for (const [name, area, ride] of [
  ['boat', 'リート沼', '川舟'],
  ['cart', 'アルブルック村', '荷車'],
] as const) {
  test('遠征の続き　' + ride, async ({ page }, info) => {
    test.skip(!process.env.OSR_CARGO, 'OSR_CHECKPOINTS=1 の遠征後に実行')
    const input = 'coverage/expedition/' + name + '.json'
    const source = JSON.parse(readFileSync(input, 'utf8'))
    const vehicle = source.player.ride
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    const click = (label: string) =>
      page.getByRole('button', { name: label, exact: true }).first().click()
    await page.clock.install()
    await page.goto('/')
    await click('世界を選ぶ')
    const picker = page.waitForEvent('filechooser')
    await click('取り込む')
    await (await picker).setFiles(input)
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(new Date(now + 60000))
    await click('続きから')
    await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 })
    await page.clock.fastForward(135)
    await expect(page.locator('#world')).toHaveAttribute('aria-label', RegExp(area))
    await page.keyboard.down('a')
    for (let i = 0; i < 5; i++) {
      // oxlint-disable-next-line no-await-in-loop
      await page.clock.fastForward(135)
    }
    await page.keyboard.up('a')
    await page.screenshot({ path: info.outputPath(name + '.png') })
    await page.keyboard.press('Escape')
    const download = page.waitForEvent('download')
    await click('書き出す')
    const file = await (await download).path()
    const save = JSON.parse(readFileSync(file, 'utf8'))
    expect(save.player.ride).toBe(vehicle)
    expect(save.player.x).toBeLessThan(source.player.x - 0.5)
    const matches = (b: { id: string }) => b.id === vehicle
    expect(save.props.find(matches).items).toEqual(source.props.find(matches).items)
    expect(save.props.find(matches).items).toContainEqual(
      expect.objectContaining({ item: 'flint' }),
    )
    expect(errors).toEqual([])
  })
}
