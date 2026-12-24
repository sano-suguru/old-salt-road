import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'

test('木盾を拾った工兵が石垣の角から軒沿いに逃げ、農家の戸を閉める', async ({ page }, info) => {
  test.slow()
  test.skip(!process.env.OSR_CHAIN, '石垣までの通し検査後に実行')
  const path = 'coverage/chain/corner.json'
  const source: Game = JSON.parse(await readFile(path, 'utf8'))
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const frames = async (n: number) => {
    // oxlint-disable-next-line no-await-in-loop
    for (let i = 0; i < n; i++) await page.clock.fastForward(135)
  }
  const press = (key: string) => page.keyboard.press(key)
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  const picker = page.waitForEvent('filechooser')
  await click('取り込む')
  await (await picker).setFiles(path)
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 25000 })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 60000)))
  await click('続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 25000 })
  // 右上へ走り続け、方位120度から30度へ変えて西から北へ曲がる。
  await press('f')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await page.keyboard.down('d')
  await frames(30)
  await page.screenshot({ path: info.outputPath('pursuit.png') })
  await frames(68)
  await press('q')
  await frames(21)
  await expect(page.locator('#prompt')).toContainText('板戸を開ける')
  await press('e')
  await frames(13)
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await expect(page.locator('#prompt')).toContainText('板戸を閉める')
  await press('e')
  await frames(25)
  await expect(page.locator('#world')).toHaveAttribute('aria-label', /農家/)
  await page.screenshot({ path: info.outputPath('safe.png') })
  await press('Escape')
  await click('保存してタイトルへ')
  await click('世界を選ぶ')
  const download = page.waitForEvent('download')
  await click('書き出す')
  const saved: Game = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(saved.tick).toBe(source.tick + 157 * 4)
  expect(saved.player.hp).toBe(100)
  expect(saved.player.items).toEqual(source.player.items)
  expect(saved.props.find((p) => p.id === 'D-h0-0')?.open).toBe(false)
  expect(saved.props.find((p) => p.id === 'D-h8-0')?.hp).toBe(0)
})
