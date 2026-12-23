import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'

test('弓で倒し、棺の横で足を止めて保存する', async ({ page, turn }, info) => {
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
    Object.assign(window.road.player, { x: 591, y: 1493.25, floor: -1 })
  })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(134)
  }
  const read = () =>
    page.evaluate(() => {
      const g = window.road
      const a = g.actors.find((f) => f.id === 'D-dead24')!
      return {
        tick: g.tick,
        hp: a.hp,
        hero: g.player.hp,
        body: [a.x, a.y, a.angle],
        position: [g.player.x, g.player.y],
      }
    })
  const image = (key: string) => page.screenshot({ path: info.outputPath(key + '.png') })
  await page.mouse.wheel(0, -120)
  await frames(1)
  const v = projection(30, 24).project(1, 3.25, 0)
  await page.mouse.move(640 + 2 * v.x, 360 + 2 * v.y)
  await page.keyboard.down('AltLeft')
  await page.mouse.down({ button: 'right' })
  await frames(5)
  await page.mouse.click(640 + 2 * v.x, 360 + 2 * v.y)
  await frames(11)
  const first = await read()
  expect(first.hp).toBe(18)
  await turn()
  await page.mouse.click(640 + 2 * v.x, 360 + 2 * v.y)
  await page.mouse.up({ button: 'right' })
  await page.keyboard.up('AltLeft')
  await frames(1)
  expect((await read()).hp).toBe(0)
  await page.keyboard.down('a')
  await frames(2)
  await page.keyboard.down('w')
  await frames(2)
  await page.keyboard.up('a')
  await page.keyboard.up('w')
  await page.keyboard.press('f')
  await frames(1)
  await image('hand')
  await page.keyboard.press('f')
  await frames(1)
  await image('coffin')
  const before = await read()
  expect(before.hero).toBe(100)
  await page.keyboard.press('Escape')
  await turn()
  await click('保存してタイトルへ')
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 30000 })
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  expect(await read()).toEqual(before)
  await page.mouse.wheel(0, -120)
  await page.keyboard.press('f')
  await page.keyboard.press('f')
  await frames(1)
  await image('revisit')
})
