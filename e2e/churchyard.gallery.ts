import { expect } from '@playwright/test'
import { test } from './turn'

test('石塀の隙間を走って抜け、墓地の南を東へ歩く', async ({ page, turn }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('弓兵')
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.evaluate(() => {
    Object.assign(window.road.player, { x: 586.5, y: 1487.25 })
  })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(134)
  }
  async function read(name: string) {
    const value = await page.evaluate(() => {
      const g = window.road
      const m = g.actors.find((a) => a.id === 'm1')!
      return {
        tick: g.tick,
        hint: document.getElementById('hint')!.textContent,
        hp: g.player.hp,
        x: g.player.x,
        y: g.player.y,
        mx: m.x,
        my: m.y,
        range: Math.hypot(m.x - m.home.x, m.y - m.home.y),
        chase: m.combat?.quarry,
        leap: m.combat?.special,
        left: m.combat?.dash,
        cooldown: m.cooldown,
      }
    })
    console.log(name + ' ' + JSON.stringify(value))
    await page.screenshot({ path: info.outputPath(name + '.png') })
    return value
  }
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('a')
  await page.keyboard.down('s')
  await frames(5)
  const leap = await read('yard')
  await frames(1)
  await page.keyboard.up('a')
  await page.keyboard.up('s')
  await page.keyboard.down('d')
  async function east() {
    await frames(2)
    await page.keyboard.down('s')
    await frames(2)
    await page.keyboard.up('s')
  }
  await east()
  const flight = await read('flight')
  await east()
  const road = await read('road')
  await turn()
  await east()
  await east()
  await east()
  await page.keyboard.up('ShiftLeft')
  await east()
  await east()
  await east()
  await east()
  await east()
  await page.keyboard.up('d')
  const back = await read('back')
  expect(leap.leap).toBe('leap')
  expect(flight.hint).not.toContain('押し返')
  expect(flight.left).toBeGreaterThan(0)
  expect(road.cooldown).toBeGreaterThan(0)
  expect(road.my).toBeGreaterThan(1489.2)
  expect(back.x).toBeGreaterThan(600)
  expect(back.chase).toBeUndefined()
  expect(back.range).toBeLessThan(0.12)
})
