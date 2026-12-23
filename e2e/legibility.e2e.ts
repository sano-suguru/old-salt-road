import { expect } from '@playwright/test'
import { test } from './turn'

test('操作中の体力、危険字幕、通知と復旧案内に別々の場所を確保する', async ({ page }, info) => {
  test.slow()
  const key = (k: string) => page.keyboard.press(k)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frame = () => page.clock.fastForward(35)
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 150, captions: true })),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  // 施療の備蓄のそばで、負傷、長い通知、左右の攻撃音を重ねる。
  await page.evaluate(async () => {
    const { notify, sound } = await import('../src/game/model.ts')
    const g = window.road
    const shelf = g.props.find((b) => b.id === 'D-reserves')!
    Object.assign(g.player, {
      x: shelf.x,
      y: shelf.y + 1,
      floor: shelf.floor,
      hp: 34,
      water: 18,
      food: 12,
      bleeding: true,
      cold: 1,
      crouch: true,
    })
    notify(g, '板戸は地下の階段脇で横木を抜くと開く')
    sound(g, { ...g.player, x: g.player.x + 0.6 }, '呻き声', 9)
    sound(g, { ...g.player, x: g.player.x - 0.6 }, '荒い息', 9)
  })
  await frame()
  await expect(page.locator('#caption')).toContainText('呻き声')
  async function check(name: string) {
    await frame()
    await expect(page.locator('#state')).toContainText('血が止まらない')
    await expect(page.locator('#danger')).toContainText('荒い息')
    const boxes = await page.evaluate(() => {
      const panel = document.querySelector('.panel')!
      const top = document.getElementById('notice')!.getBoundingClientRect()
      const danger = document.getElementById('danger')!.getBoundingClientRect()
      const state = document.getElementById('state')!.getBoundingClientRect()
      const body = panel.getBoundingClientRect()
      return {
        notification: top.height > 0 && top.bottom <= body.top,
        danger: danger.height > 0 && danger.top >= body.bottom && danger.right <= state.left,
        state: state.height > 0 && state.top >= body.bottom && state.right <= innerWidth,
        panel: panel.scrollHeight - panel.clientHeight,
      }
    })
    expect(boxes, name).toMatchObject({ notification: true, danger: true, state: true })
    expect(boxes.panel, name).toBeLessThanOrEqual(1)
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  await key('e')
  await click('包帯 ×2')
  await check('storage')
  const gear = page.locator('.bag-list').first()
  expect(await gear.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
  await key('Escape')
  await key('m')
  await check('map')
  await page.setViewportSize({ width: 1280, height: 720 })
  await check('wide')
  await key('Escape')
  await frame()
  await page.setViewportSize({ width: 630, height: 350 })
  await frame()
  await expect(page.locator('#warning')).toContainText('640×360')
  await expect(page.locator('#warning')).toBeVisible()
  await expect(page.locator('#notice')).toBeHidden()
  await expect(page.getByRole('button', { name: '再開', exact: true })).toBeDisabled()
  await click('保存')
  await expect(page.locator('#notice')).toHaveText('保存しました', { timeout: 15000 })
  await expect(page.locator('#notice')).toBeVisible()
  await page.screenshot({ path: info.outputPath('saved.png') })
  await page.setViewportSize({ width: 640, height: 360 })
  await frame()
  await click('再開')
  await frame()
  await expect(page.locator('#prompt')).toContainText('施療の備蓄')
})
