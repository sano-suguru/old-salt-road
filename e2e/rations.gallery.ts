import { expect } from '@playwright/test'
import { test } from './turn'

test('リート沼の食器棚で魚を一尾取り、干し肉と一緒に持ち帰る支度をする', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const item = (id: string) => page.locator('.bag-list [data-id="' + id + '"]')
  const shelf = async (homeId: string) => {
    // 家から家までの移動だけ省く。生成された戸、家具、食材、期限、死者には触れない。
    const id = await page.evaluate(async (house) => {
      const { stand } = await import('../tests/stroll.ts')
      const { reach } = await import('../src/ui/interact.ts')
      const g = window.road
      const b = g.props.find((q) => q.house === house && q.name === '食器棚')!
      const spot = stand(g, b, 0.9, (p) => {
        Object.assign(g.player, p)
        return reach(g)[0] === b
      })
      Object.assign(g.player, spot)
      return b.items[0]!.id
    }, homeId)
    await page.clock.runFor(260)
    await key('e')
    await expect(page.locator('.bags')).toContainText('食器棚')
    await item(id).click()
    return item(id)
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  const fish = await shelf('F-h7')
  await expect(fish).toContainText('魚')
  await expect(page.locator('.quantity')).toContainText('2個')
  await shot('fresh')
  await click('一つ減らす')
  await click('一つ増やす')
  await click('一つ減らす')
  await click('取る')
  await key('Escape')
  const meat = await shelf('F-h8')
  await expect(meat).toContainText('干し肉')
  await shot('journey')
  await click('取る')
  await key('Escape')
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /リート沼　漁師宅/, {
    timeout: 30000,
  })
  const stock = await page.evaluate(() => {
    const g = window.road
    return [
      g.player.items.find((s) => s.item === 'fish')?.expires,
      g.player.items.find((s) => s.item === 'meat')?.expires,
      ...['F-h7', 'F-h8'].map((house) =>
        g.props
          .find((b) => b.house === house && b.name === '食器棚')!
          .items.map((s) => [s.item, s.count, s.expires ?? []]),
      ),
    ]
  })
  expect(stock).toEqual([
    [93600],
    [655200],
    [
      ['fish', 1, [93600]],
      ['grain', 1, []],
    ],
    [['pot', 1, []]],
  ])
})
