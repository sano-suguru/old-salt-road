import { expect } from '@playwright/test'
import { test } from './turn'

test('搬入口の戸板を外し、石壁の間にかけ直して帰る', async ({ page }, info) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true }).first()
  const click = (name: string) => button(name).click()
  const frames = async (n: number) => {
    // 一枚につき固定更新4回。解体も取り付けも実際の4秒を進める。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  const examine = async () => {
    await page.keyboard.down('e')
    await frames(4)
    await page.keyboard.up('e')
  }
  const state = () =>
    page.evaluate(() => {
      const { props } = window.road
      const door = props.find((p) => p.name === '搬入口の板戸')!
      return {
        id: door.id,
        hp: door.hp,
        open: !!door.open,
        frames: props.flatMap((b) => b.items).filter((s) => s.frame === door.id).length,
      }
    })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.evaluate(() => {
    // 村から移動して地下の横木を抜くところまで省略。戸の形や石壁と敵はそのまま。
    const g = window.road
    const door = g.props.find((b) => b.id === 'D-hatch')!
    delete door.barred
    Object.assign(g.player, { x: door.x, y: door.y + 1.1 })
  })
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, -100)
  await frames(3)
  const original = await state()
  expect(original).toEqual({ id: 'D-hatch', hp: 40, open: false, frames: 0 })
  await examine()
  await click('搬入口の板戸を外す')
  await frames(31)
  expect(await state()).toEqual({ ...original, hp: 0, frames: 1 })
  await examine()
  await click('戸板を元の枠に戻す')
  await frames(31)
  await page.screenshot({ path: info.outputPath('door.png') })
  expect(await state()).toEqual(original)
  await page.keyboard.press('Escape')
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(button('続きから')).toBeEnabled({ timeout: 30000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#place')).toContainText('アルブルック村', { timeout: 30000 })
  expect(await state()).toEqual(original)
  await page.keyboard.press('e')
  await expect.poll(state).toEqual({ ...original, open: true })
})
