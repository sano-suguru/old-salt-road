import { test, seasoned, swing } from './turn'
import { expect } from '@playwright/test'

test('井戸から農家を経て納屋へ歩き、運んだ板を置いた格子に床を敷く', async ({
  page,
  turn,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ low: true, scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const key = (k: string) => page.keyboard.press(k)
  const select = (id: string) => page.locator('.bag-list [data-id="' + id + '"]').click()
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const go = async (n: number, ...keys: string[]) => {
    await Promise.all(keys.map((k) => page.keyboard.down(k)))
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
    await Promise.all(keys.map((k) => page.keyboard.up(k)))
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('石橋村へ')
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  await go(10, 'a', 'w')
  await key('e')
  await go(14, 'd')
  expect(
    await page.evaluate(() => window.road.player.items.find((s) => s.item === 'flask')?.water),
  ).toBe(4)
  await expect(page.locator('#prompt')).toContainText('板戸')
  await go(9, 'a', 's', 'Shift')
  await key('f')
  await go(23, 'a', 's', 'Shift')
  await key('q')
  await go(6, 'a', 's')
  await go(4, 'e')
  await click('戸を開ける')
  await swing(page)
  await go(8, 'a', 's')
  await key('f')
  await go(2, 'w', 'd')
  await key('r')
  await key('e')
  await select('start-mallet')
  await click('外す')
  const boards = await page.evaluate(() =>
    window.road.props.find((b) => b.id === 'D-h1-35')!.items.find((s) => s.item === 'plank')!,
  )
  expect(boards.count).toBe(2)
  await select(boards.id)
  await click('両手で持つ')
  await turn()
  await key('Escape')
  await key('q')
  await go(15, 'w', 'd')
  await key('f')
  await go(10, 'w', 'd')
  await key('Tab')
  await select(boards.id)
  await click('置く')
  await select('start-mallet')
  await click('装備')
  await key('Escape')
  await go(3, 'w', 'd')
  await key('q')
  await go(2)
  const site = () =>
    page.evaluate((id) => {
      const g = window.road
      const bag = g.props.find((b) => b.items.some((s) => s.id === id))
      const floor = g.props.find((b) => b.kind === 'floor' && b.x === 520.5 && b.y === 1511.5)
      return {
        boards: bag?.items.find((s) => s.id === id)?.count ?? 0,
        floor: floor?.hp ?? 0,
        tool: g.player.items.find((s) => s.slot === 'hand')?.item,
      }
    }, boards.id)
  expect(await site()).toEqual({ boards: 2, floor: 0, tool: 'mallet' })
  await key('b')
  await page.getByRole('button', { name: /^床/ }).click()
  await page.mouse.move(656, 369)
  await go(1)
  await shot('plans')
  const prompt = await page.locator('#prompt').textContent()
  await page.mouse.click(656, 369)
  await go(1)
  await shot('work')
  await turn()
  expect(prompt).toContain('板×2　置いた束を使う')
  await expect(page.locator('#progress')).toContainText('床を作る')
  // 納屋から追ってきた死者に殴られ、作業は中断する。材料を失わず再開できる。
  await go(29)
  await shot('interrupted')
  await expect(page.locator('#notice')).toContainText('作業を中断した')
  expect(await site()).toEqual({ boards: 2, floor: 0, tool: 'mallet' })
  await key('r')
  await page.mouse.click(662, 381)
  await go(12)
  await page.mouse.click(662, 381)
  await go(12)
  await turn()
  await key('r')
  expect(await site()).toEqual({ boards: 2, floor: 0, tool: 'mallet' })
  await key('b')
  await page.getByRole('button', { name: /^床/ }).click()
  await page.mouse.click(656, 369)
  await go(29)
  expect((await site()).boards).toBe(2)
  await go(1)
  await shot('placed')
  expect(await site()).toEqual({ boards: 0, floor: 60, tool: 'mallet' })
})
