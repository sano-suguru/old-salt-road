import { expect } from '@playwright/test'
import { test } from './turn'

test('弔いの灯のもとで書き留めた時へ、その後の自動保存を越えて戻れる', async ({ page }, info) => {
  test.slow()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const saved = (text: string) =>
    expect(page.locator('#notice')).toHaveText(text, { timeout: 15000 })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.evaluate(() => {
    const g = window.road
    const room = g.houses.find((h) => h.id === 'D-h0')!
    Object.assign(g.player, { x: room.x, y: room.y + 0.6, angle: 0, food: 71 })
    g.props = g.props.filter((b) => Math.hypot(b.x - room.x, b.y - room.y) > 2 || b.w > 1.5)
    g.props.push({
      id: 'vigil-light',
      kind: 'candle',
      name: '弔いの灯',
      x: room.x + 0.8,
      y: room.y + 0.6,
      floor: 0,
      w: 0.2,
      h: 0.2,
      hp: 1,
      stage: 1,
      fuel: g.time + 9 * 3600,
      items: [],
    })
  })
  await page.keyboard.down('e')
  await page.waitForTimeout(500)
  await page.keyboard.up('e')
  await page.screenshot({ path: info.outputPath('choice.png') })
  await click('灯のもとで、ここまでを書き留める')
  await saved('書き留めた。この灯の時まで戻れる')
  // 中断用の保存を二度重ねても、灯のもとの記録は入れ替わらない。
  await page.evaluate(() => Object.assign(window.road.player, { food: 12 }))
  for (let i = 0; i < 2; i++) {
    // oxlint-disable no-await-in-loop
    await page.keyboard.press('Escape')
    await click('保存')
    await saved('保存しました')
    await click('再開')
    // oxlint-enable no-await-in-loop
  }
  await page.reload()
  await click('世界を選ぶ')
  await page.screenshot({ path: info.outputPath('worlds.png') })
  await click('灯のもとの記録に戻る')
  await page.screenshot({ path: info.outputPath('ask.png') })
  await click('記録した時へ戻る')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  expect(await page.evaluate(() => window.road.player.food)).toBeGreaterThan(69)
  await page.reload()
  await click('世界を選ぶ')
  await click('削除')
  await expect(page.locator('#menu')).toContainText('灯のもとの記録も消えます')
  await page.getByRole('button', { name: /削除/ }).last().click()
  await click('世界を選ぶ')
  await expect(page.locator('#menu')).toContainText('空き枠　1')
  const left = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const opening = indexedDB.open('old-salt-road')
      opening.onsuccess = () => resolve(opening.result)
    })
    return new Promise<number>((resolve) => {
      const count = db.transaction('worlds').objectStore('worlds').count()
      count.onsuccess = () => resolve(count.result)
    })
  })
  expect(left).toBe(0)
})
