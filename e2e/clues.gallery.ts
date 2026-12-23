import { expect } from '@playwright/test'
import { test } from './turn'

test('鋸屑から分かれ道を読み、杭の立て札を小画面でも調べる', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125, low: true })),
  )
  await page.clock.install()
  await page.goto('/')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('従士')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 60000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  const point = async (key: string) => {
    await page.evaluate((id) => {
      const { player, props } = window.road
      const mark = props.find((t) => t.id === id)!
      Object.assign(player, {
        x: mark.x + (id === 'F-water-note' ? 0 : 1),
        y: mark.y - (id === 'F-water-note' ? 0.7 : 0),
      })
    }, key)
    await page.clock.fastForward(100)
  }
  const photo = async (name: string) => {
    await page.screenshot({ path: info.outputPath(name + '.png') })
  }
  const press = async () => {
    await page.keyboard.press('e')
    await page.clock.fastForward(100)
  }
  await point('road-DA-1-trace')
  const notice = page.locator('#notice')
  const prompt = page.locator('#prompt')
  await expect(prompt).toHaveText('E　鋸屑を調べる')
  await expect(notice).toBeEmpty()
  await photo('wood-near')
  await press()
  await expect(notice).toHaveText('鋸屑が二手に分かれる。獣道の方には靴跡だけ')
  await photo('wood-read')
  await page.keyboard.down('e')
  await page.clock.fastForward(130)
  await page.clock.fastForward(130)
  await page.clock.fastForward(130)
  await page.clock.fastForward(130)
  await page.keyboard.up('e')
  await page.clock.fastForward(100)
  await expect(page.getByRole('button', { name: '調べる', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: '石の道標' })).toBeVisible()
  await expect(page.getByRole('group', { name: '鋸屑' })).toBeVisible()
  await expect(page.locator('#menu')).not.toContainText('アルブルック村まで')
  await photo('wood-choice')
  await click('読む')
  await page.clock.fastForward(100)
  await expect(notice.locator('i')).toHaveCount(3)
  await expect(notice).toContainText('北の獣道は徒歩')
  // 通知の表示時間を経てから浅瀬へ移す。
  // oxlint-disable-next-line no-await-in-loop
  for (let i = 0; i < 23; i++) await page.clock.fastForward(134)
  await page.setViewportSize({ width: 640, height: 360 })
  await point('F-water-note')
  await expect(prompt).toHaveText('E　浅瀬の警告札を読む')
  await expect(notice).toBeEmpty()
  await photo('ford-near')
  await press()
  await expect(notice).toHaveText('棒で水を叩け。縄が浮いたら岸へ戻れ')
  await expect(prompt).toHaveText('E　浅瀬の警告札を読む')
  await photo('ford-read')
})
