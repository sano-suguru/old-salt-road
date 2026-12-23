import { expect } from '@playwright/test'
import { test } from './turn'

test('納骨堂の横木を抜き、搬入口を閉めて地下から確認する', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const key = (k: string) => page.keyboard.press(k)
  const frame = () => page.clock.fastForward(135)
  const shot = async (name: string) => {
    await frame()
    await page.screenshot({ path: info.outputPath(name + '.png') })
    console.log(
      name,
      await page.locator('#prompt').textContent(),
      await page.locator('#notice').textContent(),
    )
  }
  const prompt = page.locator('#prompt')
  const menu = page.locator('#menu')
  const use = async (name: string) => {
    await key('e')
    if (name === '通り抜ける') await expect(menu).not.toContainText('搬入口の横木を抜く')
    await click(name)
  }
  const status = () =>
    page.evaluate(() => {
      const g = window.road
      const door = g.props.find((b) => b.name === '搬入口の板戸')!
      return { floor: g.player.floor, open: !!door.open, barred: !!door.barred, hp: door.hp }
    })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true, hints: false })),
  )
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('工兵')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 正門から納骨堂を抜けるまで省き、横木と階段が両方届く位置から始める。
  const approach = () =>
    page.evaluate(() => {
      Object.assign(window.road.player, { x: 601.3, y: 1489.05, floor: -1 })
    })
  await approach()
  await page.mouse.move(706, 303)
  await page.mouse.wheel(0, -100)
  await frame()
  await shot('set')
  await expect(prompt).toContainText('抜くと地上の戸が開く')
  expect(await status()).toEqual({ floor: -1, open: false, barred: true, hp: 40 })
  await use('搬入口の横木を抜く')
  await shot('free')
  await expect(prompt).toContainText('地上の板戸は開いている')
  expect(await status()).toEqual({ floor: -1, open: true, barred: false, hp: 40 })
  await use('通り抜ける')
  await shot('open')
  expect(await status()).toEqual({ floor: 0, open: true, barred: false, hp: 40 })
  await use('戸を閉める')
  await shot('closed')
  expect(await status()).toEqual({ floor: 0, open: false, barred: false, hp: 40 })
  await use('通り抜ける')
  await shot('return')
  expect(await status()).toEqual({ floor: -1, open: false, barred: false, hp: 40 })
  await approach()
  await shot('slack')
  await expect(prompt).toContainText('地上の板戸は閉まっている')
  // 手斧で戸を割るまでを省く。破損、取り外しと保存は単体検査にも含める。
  await page.evaluate(async () => {
    const { breakPart } = await import('../src/game/strikes')
    const g = window.road
    breakPart(
      g,
      g.props.find((b) => b.id === 'D-hatch')!,
      40,
    )
  })
  await shot('broken')
  expect(await status()).toEqual({ floor: -1, open: false, barred: false, hp: 0 })
  await key('e')
  await expect(menu).toContainText('地上の板戸は壊れている')
  await expect(menu).not.toContainText('搬入口の横木を抜く')
})
