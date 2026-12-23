import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'

test('農家の木箱を空にし、移設の取消後に90度回して保存する', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await page.waitForFunction(() => window.road?.player)
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  const box = await page.evaluate(() => {
    const g = window.road
    Object.assign(g.player, { x: 507.5, y: 1502.6 })
    return g.props.find((p) => p.house === 'D-h0' && p.name === '木箱')!
  })
  async function frames(n: number) {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  async function examine() {
    await page.keyboard.down('e')
    await frames(4)
    await page.keyboard.up('e')
  }
  await examine()
  await expect(page.getByRole('button', { name: /木箱を移す.*中身を空に/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.evaluate((id) => {
    const { props } = window.road
    const shelf = props.find((p) => p.house === 'D-h0' && p.kind === 'shelf')!
    shelf.items.push(...props.find((p) => p.id === id)!.items.splice(0))
  }, box.id)
  async function choose() {
    await examine()
    await click('木箱を移す　6秒')
    const target = projection(30, 32).project(1, -1.1, 0)
    await page.mouse.move(640 + target.x * 2, 360 + target.y * 2)
    await frames(1)
    await expect(page.locator('#notice')).toContainText('ホイールで回転')
    await expect(page.locator('#prompt')).toContainText(/木箱\s+移す\s+6秒/)
  }
  await choose()
  await page.mouse.down({ button: 'right' })
  await page.mouse.up({ button: 'right' })
  await frames(1)
  await expect(page.locator('#prompt')).not.toContainText('移す')
  await choose()
  await page.mouse.wheel(0, 100)
  await frames(1)
  await page.screenshot({ path: info.outputPath('preview.png') })
  await page.mouse.down()
  await page.mouse.up()
  await frames(1)
  await expect(page.locator('#progress')).toContainText('木箱を移す')
  // 1フレーム4tickで、作業開始から6秒（180tick）。
  await frames(44)
  await expect(page.locator('#progress')).toBeEmpty()
  await page.screenshot({ path: info.outputPath('placed.png') })
  await page.keyboard.press('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible()
  const restored = await page.evaluate((id) => window.road.props.filter((p) => p.id === id), box.id)
  expect(restored).toEqual([{ ...box, x: 508.5, y: 1501.5, w: box.h, h: box.w, items: [] }])
})
