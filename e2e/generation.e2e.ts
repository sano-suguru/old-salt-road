import { expect } from '@playwright/test'
import { test } from './turn'
import type { Proposal } from '../src/world/generation'

test('再試行で村へ着き、次の枠で二度失敗しても元の旅を続けられる', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const sent: Proposal[] = []
    Object.assign(window, { sent })
    const send: typeof Worker.prototype.postMessage = Reflect.get(Worker.prototype, 'postMessage')
    Worker.prototype.postMessage = function (data: Proposal) {
      // 人の断面を彫る依頼はそのまま通す。
      if (!('request' in data)) {
        send.call(this, data)
        return
      }
      sent.push(data)
      if (sent.length === 2) {
        this.dispatchEvent(new MessageEvent('message', { data: { ...sent[0], land: {} } }))
        send.call(this, data)
      } else this.dispatchEvent(new ErrorEvent('error', { cancelable: true }))
    }
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  async function create(seed: string) {
    await click('世界を選ぶ')
    await click('新しい世界を作る')
    await page.getByLabel('シード').fill(seed)
    await click('アルブルック村へ')
  }
  await create('518')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 25000 })
  await page.keyboard.press('Escape')
  await click('保存してタイトルへ')
  await create('504')
  await expect(page.getByText(/地形の検査に失敗/)).toBeVisible()
  await click('戻る')
  await expect(page.getByText('空き枠　2')).toBeVisible()
  await expect(page.getByText(/シード 518/)).toBeVisible()
  await click('読み込む')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 20000 })
  expect(await page.evaluate(() => window.road.seed)).toBe(518)
  const sent: Proposal[] = await page.evaluate(() => Reflect.get(window, 'sent'))
  expect(sent.map((p) => p.seed)).toEqual([518, 518, 504, 504])
  expect(new Set(sent.map((p) => p.request)).size).toBe(4)
})
