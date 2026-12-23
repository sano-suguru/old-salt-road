import { expect } from '@playwright/test'
import { test } from './turn'

test('備蓄の期限と個別装備を調べ、登録した小刀と水を再開後に使う', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const key = (k: string) => page.keyboard.press(k)
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const item = (id: string) => page.locator('.bag-list [data-id="' + id + '"]')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  // 予備庫の前で、採集日と耐久の違う品を集め終えた状態から始める。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((p) => p.id === 'D-reserves')!
    Object.assign(g.player, { x: b.x, y: b.y + 1, floor: b.floor })
    b.items.unshift(
      { ...stack('mixed', 'bread', 3), expires: [g.time - 120, g.time + 3600, g.time + 18000] },
      { ...stack('stale', 'bread', 3), expires: [g.time - 200, g.time - 120, g.time] },
      stack('warm', 'bread', 3, g.time),
      { ...stack('spent', 'knife'), wear: 7 },
      { ...stack('sharp', 'knife'), wear: 36 },
      { ...stack('spring', 'flask'), water: 4 },
      ...Array.from({ length: 3 }, (_, i) => stack('reserve-' + i, 'meat', 3, g.time - i * 3000)),
    )
  })
  await page.clock.fastForward(40)
  await key('1')
  await key('e')
  await expect(page.locator('.bags')).toContainText('施療の備蓄')
  await item('mixed').click()
  await shot('storage')
  const mixed = () =>
    page.evaluate(
      () =>
        window.road.props.find((b) => b.id === 'D-reserves')!.items.find((s) => s.id === 'mixed')!
          .expires,
    )
  const original = (await mixed())!
  await expect(item('stale')).toContainText('傷んでいる')
  await page.getByRole('checkbox', { name: '傷みを残す' }).click()
  await expect(page.locator('.quantity')).toContainText('2個')
  await click('一つ減らす')
  await shot('split')
  await click('取る')
  expect(await mixed()).toEqual([original[0], original[2]])
  await item('start-bread').click()
  await click('一つ減らす')
  await click('預ける')
  expect(await mixed()).toEqual(original)
  const shift = (id: string) => item(id).click({ modifiers: ['Shift'] })
  await shift('spent')
  await shift('sharp')
  await shift('spring')
  await item('sharp').click()
  await expect(button('4 包帯')).toBeEnabled()
  await click('4 包帯')
  await shot('gear')
  await key('Escape')
  await key('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await key('4')
  await key('1')
  const after = await page.evaluate(() => {
    const p = window.road.player
    return [
      p.items.find((s) => s.slot === 'hand')?.id,
      p.items.find((s) => s.id === 'spring')?.water,
    ]
  })
  await page.clock.fastForward(40)
  await key('Tab')
  await shot('resumed')
  expect(after).toEqual(['sharp', 3])
  expect(await mixed()).toEqual(original)

  await key('Escape')
  // 地上の鍵番の棚には120束を積む。末尾の束を選んだまま、最初の一食だけが傷む。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((p) => p.name === '鍵番の棚')!
    Object.assign(g.player, { x: b.x, y: b.y + 0.96, floor: b.floor })
    for (let i = 0; i < 120; i++) b.items.push(stack('salt-' + i, 'meat', 3, g.time - 2400 * i))
    b.items.at(-1)!.expires = [g.time + 5, g.time + 5400, g.time + 36360]
  })
  await page.clock.fastForward(40)
  await key('e')
  await expect(page.locator('.bags')).toContainText('鍵番の棚')
  const last = item('salt-119')
  await last.click()
  await expect(last).not.toContainText('傷んでいる')
  // 期限を越えてからも持ち物パネルの更新周期（10 tick）を一度は待つ。
  for (let i = 0; i < 6; i++) {
    // oxlint-disable-next-line no-await-in-loop
    await page.clock.fastForward(134)
  }
  const elapsed = await page.evaluate(() => {
    const g = window.road
    return g.time - g.props.find((b) => b.name === '鍵番の棚')!.items.at(-1)!.expires![0]!
  })
  expect(elapsed).toBeGreaterThanOrEqual(8)
  await expect(last).toContainText('傷み混じり')
  await expect(last).toBeInViewport({ ratio: 0.95 })
  await page.getByRole('checkbox', { name: '傷みを残す' }).click()
  await expect(page.locator('.quantity')).toContainText('2個')
  await shot('reserve')
  await click('取る')
  expect(
    await page.evaluate(() => {
      const g = window.road
      const b = g.props.find((p) => p.name === '鍵番の棚')!
      return [
        b.items.find((s) => s.id === 'salt-119')!.count,
        g.player.items.find((s) => s.item === 'meat')!.count,
      ]
    }),
  ).toEqual([1, 2])
})
