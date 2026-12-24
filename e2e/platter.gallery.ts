import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('傷んだパンを残し、持ち物で次に食べる束を見分ける', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const key = (code: string) => page.keyboard.press(code)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const select = (id: string) => page.locator('.bag-list [data-id="' + id + '"]').click()
  const shot = async (name: string) => {
    await page.clock.fastForward(40)
    await page.screenshot({ path: info.outputPath(name + '.png') })
    expect
      .soft(
        await page
          .locator('.bag-details,.bag-controls,.bag-info')
          .evaluateAll((rows) =>
            rows
              .filter(
                (b) => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1,
              )
              .map((b) => b.textContent),
          ),
      )
      .toEqual([])
  }
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await seasoned(page)
  // 3束を持って棚に立つ。期限と並び順を固定する。
  await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const b = g.props.find((s) => s.id === 'D-reserves')!
    Object.assign(g.player, { x: b.x, y: b.y + 1, floor: b.floor, food: 30 })
    const items = g.player.items
    const t = g.time
    items.find((s) => s.id === 'start-bread')!.expires = [t]
    items.push(
      { ...stack('mixed', 'bread', 3), expires: [t - 1, t + 800, t + 1800] },
      { ...stack('newer', 'bread', 3), expires: [t + 3600, t + 5400, t + 7200] },
    )
    b.items.unshift({ ...stack('stored', 'bread'), expires: [t + 500] })
  })
  const counts = () =>
    page.evaluate(() =>
      ['start-bread', 'mixed', 'newer'].map(
        (id) => window.road.player.items.find((s) => s.id === id)?.count,
      ),
    )
  await page.clock.fastForward(40)
  await key('e')
  await select('start-bread')
  await shot('stale')
  const eat = page.locator('.bag-controls button').first()
  expect(await eat.isDisabled()).toBe(true)
  expect.soft(await counts()).toEqual([1, 3, 3])
  await select('newer')
  await shot('next')
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('compact')
  expect(await eat.textContent()).toBe('袋の5番目から食べる')
  expect(await page.locator('[data-id="mixed"] .meal-source').textContent()).toBe('袋の5番目')
  await eat.click()
  await key('Tab')
  await select('mixed')
  await shot('mixed')
  expect(await counts()).toEqual([1, 2, 3])
  expect(await eat.textContent()).toBe('食べる')
  await key('Escape')
  await key('2')
  await key('Tab')
  await select('mixed')
  await shot('last')
  expect(await counts()).toEqual([1, 1, 3])
  expect(await eat.isDisabled()).toBe(true)
  expect(
    await page.evaluate(() => window.road.props.find((b) => b.id === 'D-reserves')!.items[0]!.id),
  ).toBe('stored')
})
