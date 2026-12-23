import { expect } from '@playwright/test'
import { test, seasoned } from './turn'

test('薪を足す前に炉を調べ、乾くまでの時間を確かめて夕食を持ち出す', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, toggle: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const act = (name: RegExp) => page.getByRole('button', { name }).first().click()
  const inspect = () => page.keyboard.press('e')
  const shot = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await seasoned(page)
  // 食事の前に薪と肉を拾い、村の炉の前に着いたところから。
  const oven = await page.evaluate(async () => {
    const { stack } = await import('../src/game/catalog.ts')
    const g = window.road
    const h = g.props.find((b) => b.kind === 'hearth' && b.house === 'D-h0')!
    const home = g.houses.find((b) => b.id === h.house)!
    Object.assign(g.player, { x: h.x - Math.sign(h.x - home.x), y: h.y, floor: h.floor })
    h.fuel = g.time + 3600
    g.player.items.push(stack('craft-raw', 'raw', 1, g.time), stack('craft-wood', 'wood', 2))
    return h.id
  })
  await page.clock.fastForward(100)
  await inspect()
  await act(/^肉を干す/)
  const wait = async (elapsed: number) => {
    // 乾燥だけ進め、同じ画面で比べる。時間境界の全tickはCPU検査に任せる。
    await page.evaluate(async (seconds) => {
      const { advanceItems } = await import('../src/game/items.ts')
      const g = window.road
      g.tick += (seconds * 5) / 4
      g.time += seconds
      advanceItems(g, false)
    }, elapsed)
    await page.clock.fastForward(40)
  }
  await wait(3600)
  await inspect()
  const heading = page.getByRole('heading', { name: /^炉/ }).first()
  await expect(heading).toContainText(/干し肉は1日目.*16:.*火は1日目.*17:/)
  await shot('drying')
  await page.setViewportSize({ width: 640, height: 360 })
  await shot('small')
  await act(/^薪を足す/)
  await page.evaluate(async () => {
    const { step } = await import('../src/game/simulation.ts')
    const g = window.road
    const idle = { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim: g.spawn }
    for (let i = 0; i < 120; i++) step(g, idle)
  })
  await wait(3504)
  await inspect()
  await shot('done')
  await act(/^干し肉を取る/)
  expect(
    await page.evaluate((id) => {
      const g = window.road
      return [
        g.player.items.filter((s) => s.item === 'meat').length,
        g.props.find((b) => b.id === id)!.items.filter((s) => s.item === 'meat').length,
      ]
    }, oven),
  ).toEqual([1, 0])
})
