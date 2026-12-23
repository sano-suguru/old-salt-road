import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'

declare global {
  interface Window {
    road: Game
  }
}

test('従士が水をくみ、戸を内から閉め、食器棚の品を持って翌回に戻る', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const click = async (name: string) =>
    page.getByRole('button', { name, exact: true }).first().click()
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  // フレームを一枚ずつ送り、遅いソフトウェア描画でも同じ回数だけ歩く。
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 60000))
  async function walk(keys: string[], frames: number) {
    await Promise.all(keys.map((key) => page.keyboard.down(key)))
    // 1フレームの処理完了を待ってから次のフレームを送る。
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < frames; i++) await page.clock.fastForward(135)
    await Promise.all(keys.map((key) => page.keyboard.up(key)))
  }
  await walk(['a', 'w'], 10)
  await page.keyboard.press('e')
  await page.clock.fastForward(50)
  await expect(page.locator('#notice')).toHaveText('革袋に水を満たした')
  await page.screenshot({ path: info.outputPath('water.png') })
  await walk(['d'], 14)
  await page.keyboard.press('e')
  // 戸が開き切るまで待つ。
  await walk([], 8)
  await walk(['w', 'd'], 7)
  await page.keyboard.press('e')
  await walk(['w', 'd'], 7)
  await walk(['w', 'a'], 6)
  await page.screenshot({ path: info.outputPath('kitchen.png') })
  await page.keyboard.press('e')
  await expect(page.locator('#prompt')).toBeHidden()
  await expect(page.locator('.bags').getByRole('heading', { name: /食器棚/ })).toBeVisible()
  await page.getByRole('button', { name: '小刀', exact: true }).click({ modifiers: ['Shift'] })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  const read = () =>
    page.evaluate(() => {
      const g = window.road
      const props = g.props.filter((b) => b.house === 'D-h0')
      return {
        open: props.find((b) => b.kind === 'door')?.open,
        knives: g.player.items.filter((s) => s.item === 'knife').length,
        shelf: props.find((b) => b.kind === 'shelf')?.items.filter((s) => s.item === 'knife')
          .length,
        water: g.player.items.find((s) => s.item === 'flask')?.water,
      }
    })
  const saved = { open: false, knives: 1, shelf: 0, water: 4 }
  expect(await read()).toEqual(saved)
  await page.clock.resume()
  await click('保存してタイトルへ')
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 15000 })
  await page.reload()
  await click('続きから')
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /農家/, { timeout: 15000 })
  expect(await read()).toEqual(saved)
  expect(errors).toEqual([])
})
