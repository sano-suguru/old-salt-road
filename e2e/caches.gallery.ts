import { expect } from '@playwright/test'
import { test } from './turn'

test('地下の木箱を開け、点検廊の縄で舟を直す支度をする', async ({ page }, info) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const key = (k: string) => page.keyboard.press(k)
  const item = (id: string) => page.locator('.bag-list [data-id="' + id + '"]')
  const box = async (area: string) => {
    // 階段から木箱までの移動を省き、木箱そのものと敵の状態は変えない。
    const supplies = await page.evaluate((id) => {
      const g = window.road
      const b = g.props.find((q) => q.id === id + '-cellar-8')!
      Object.assign(g.player, { x: b.x, y: b.y + 1.2, floor: -1 })
      return b.items.map((s) => ({ id: s.id, item: s.item }))
    }, area)
    await page.clock.fastForward(200)
    await key('e')
    await expect(page.locator('.bags')).toContainText('木箱')
    const selected = supplies.find((s) =>
      area === 'F' ? s.item === 'rope' : s.id.endsWith('-work'),
    )!
    await item(selected.id).click()
    await page.screenshot({ path: info.outputPath(area + '.png') })
    return selected
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await box('A')
  await key('Escape')
  await box('B')
  await key('Escape')
  await box('C')
  await key('Escape')
  await box('E')
  await key('Escape')
  const rope = await box('F')
  expect(rope.item).toBe('rope')
  await click('取る')
  await key('Escape')
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /点検廊/, { timeout: 30000 })
  const remaining = await page.evaluate((id) => {
    const g = window.road
    return [
      g.player.items.some((s) => s.item === 'rope'),
      g.props.find((p) => p.id === id)!.items.some((s) => s.item === 'rope'),
    ]
  }, 'F-cellar-8')
  expect(remaining).toEqual([true, false])
})
