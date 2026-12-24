import { expect } from '@playwright/test'
import { test } from './turn'
import { projection } from '../src/view/projection'

test('渡守を剣先から外し、夕方に施錠した小屋の窓越しで話す', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ captions: true })),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))

  // 位置と時刻だけを指定する。渡守の移動と施錠は、通常の遠方処理を通す。
  const village = await page.evaluate(() => {
    const { player, actors } = window.road
    const start = { x: player.x, y: player.y }
    const work = actors.find((a) => a.id === 'F-resident')!.work!
    Object.assign(player, { x: work.x - 1, y: work.y })
    return start
  })
  await page.clock.fastForward(135)
  const prompt = page.locator('#prompt')
  const east = projection(30, 24).project(1, 0, 0)
  await page.mouse.move(640 + east.x * 2, 360 + east.y * 2)
  await page.clock.fastForward(135)
  await expect(prompt).toHaveText(/E\s+マティス.*攻撃すると当たる/)
  await page.screenshot({ path: info.outputPath('shelter-warning.png') })
  await page.mouse.move(640 - east.x * 2, 360 - east.y * 2)
  await page.clock.fastForward(135)
  await expect(prompt).toHaveText(/E\s+マティス/)
  await page.keyboard.press('e')
  const barter = page.getByRole('button', { name: /を交換/ })
  await expect(barter).toBeVisible()
  await page.evaluate((start) => {
    const g = window.road
    Object.assign(g.player, start)
    g.time = 18 * 3600
  }, village)
  await page.clock.fastForward(135)
  await expect(barter).toHaveCount(0)
  const shelter = await page.evaluate(() => {
    const g = window.road
    const owner = g.actors.find((a) => a.id === 'F-resident')!
    const side = Math.sign(owner.home.x - owner.work!.x)
    const opening = g.props.find(
      (p) => p.kind === 'window' && p.house === 'F-h0' && Math.sign(p.x - owner.work!.x) === side,
    )!
    Object.assign(g.player, { x: opening.x + side * 0.55, y: opening.y })
    const door = g.props.find((p) => p.id === owner.id + '-door')!
    return {
      inside: owner.x === owner.home.x && owner.y === owner.home.y,
      locked: door.barred && !door.open && door.hp > 0,
      window: opening.hp > 0 && !opening.barred,
      bread: g.player.items.some((s) => s.item === 'bread'),
      traded: owner.traded != null,
      hp: owner.hp,
      side,
    }
  })
  expect(shelter).toMatchObject({
    inside: true,
    locked: true,
    window: true,
    bread: true,
    traded: false,
    hp: 60,
  })
  // 窓のある壁を手前に向け、退路と会話相手を一緒に写す。
  if (shelter.side < 0) await page.keyboard.press('q')
  await page.clock.fastForward(135)
  await expect(prompt).toHaveText(/E\s+マティス/)
  await page.keyboard.press('e')
  await click('話す')
  await page.clock.fastForward(135)
  await expect(page.locator('#notice')).toHaveText(
    'マティス「三百十二。……ああ、生きてる人か。今のは数に入れてないよ」',
  )
  await page.screenshot({ path: info.outputPath('shelter-window.png') })
  // 荷物を扱っている間にも攻撃予告はメニューの手前に出す。
  await page.keyboard.press('Tab')
  await page.evaluate(() => {
    const g = window.road
    g.noises.push({
      x: g.player.x - 1,
      y: g.player.y,
      floor: 0,
      tick: g.tick,
      name: '翼をたたむ',
      radius: 18,
    })
  })
  await page.clock.fastForward(135)
  await expect(page.locator('.panel.bags')).toBeVisible()
  await expect(page.locator('#danger')).toContainText('翼をたたむ')
  await page.screenshot({ path: info.outputPath('warning.png') })
  await page.keyboard.press('Escape')
  await expect(page.locator('#danger')).toBeHidden()
  expect(errors).toEqual([])
})
