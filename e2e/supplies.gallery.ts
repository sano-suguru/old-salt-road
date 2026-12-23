import { expect } from '@playwright/test'
import { test } from './turn'

test('持っていない包帯や濁った革袋、傷んだ一食を手元で見分ける', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 150 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click({ timeout: 15000 })
  const notes = page.locator('.bag-quick button small')
  const step = () => page.clock.fastForward(135)
  const open = async () => {
    await page.keyboard.press('Tab')
    await step()
  }
  const shot = async (name: string) => {
    await step()
    await page.screenshot({ path: info.outputPath(name + '.png') })
    const over = await page
      .locator('.bag-quick,.bag-quick button,.bag-details')
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 1)
          .map((n) => [
            n.textContent,
            n.scrollWidth,
            n.clientWidth,
            n.scrollHeight,
            n.clientHeight,
          ]),
      )
    expect.soft(over).toEqual([])
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await open()
  await expect(notes).toHaveText(['水が少し', '×1', '×1', 'なし'])
  await shot('arrival')
  await page.keyboard.press('Escape')
  // 場所を動かさず、残り時間、携行している束、革袋の中身の条件だけを揃える。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const flask = g.player.items.find((s) => s.item === 'flask')!
    flask.dirty = true
    g.player.items.find((s) => s.item === 'bread')!.expires = [g.time - 1]
    g.player.items.push(
      { ...stack('loaves', 'bread', 3), expires: [g.time - 1, g.time + 22, g.time + 40] },
      stack('hand', 'clean', 2),
      stack('chips', 'crudeKnife'),
    )
  })
  await open()
  await expect(notes).toHaveText(['濁り水が少し', '×2', '×3', 'なし'])
  await page.locator('.bags button[data-id="chips"]').click()
  await shot('stale')
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('tiny')
  await click('4 包帯')
  await expect(notes).toHaveText(['濁り水が少し', '×2', '×3'])
  await shot('knife')
  // 持ち物を閉じずに次の一食が傷む。最後の一食まで表示を追う。
  // 登録欄の更新は10 tickごと。通常の固定更新を各24 tick進めて期限をまたぐ。
  const waitForNextMeal = async () => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < 6; i++) await step()
  }
  await waitForNextMeal()
  await expect(notes).toHaveText(['濁り水が少し', '×1', '×3'])
  await waitForNextMeal()
  await expect(notes).toHaveText(['濁り水が少し', '傷んでいる', '×3'])
  await shot('empty')
  await page.keyboard.press('Escape')
  await page.keyboard.press('2')
  await step()
  await expect(page.locator('#notice')).toContainText('傷んでいる')
})
