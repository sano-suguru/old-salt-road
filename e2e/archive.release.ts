import { readFile } from 'node:fs/promises'
import { chromium, expect, type Locator, type Page } from '@playwright/test'
import { test } from './turn'
import type { Game } from '../src/game/model'

const click = (target: Page | Locator, name: string) =>
  target.getByRole('button', { name, exact: true }).click()
const slot = (page: Page, n: number) => page.getByRole('article').nth(n - 1)

async function write(page: Page, n: number) {
  const download = page.waitForEvent('download')
  await click(slot(page, n), '書き出す')
  const file = await download
  const path = await file.path()
  const text = await readFile(path, 'utf8')
  const g: Game = JSON.parse(text)
  expect(file.suggestedFilename()).toBe(`旧塩街道-${g.seed}-${g.tick}.json`)
  return { text, path, g }
}

test('25節　製品版の3枠を使い、削除した旅を別ブラウザに取り込む', async ({
  page,
  baseURL,
}, info) => {
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('button', { name: '続きから' })).toBeDisabled()
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await click(page, '設定')
  const slider = page.getByRole('slider', { name: '表示倍率' })
  await slider.fill('125')
  await click(page, '戻る')

  async function create(n: number, seed: number, job: string) {
    await click(page, '世界を選ぶ')
    await click(slot(page, n), '新しい世界を作る')
    await page.getByLabel('シード').fill(String(seed))
    await click(page, job)
    await click(page, '石橋村へ')
    await expect(page.locator('#hud')).toBeVisible({ timeout: 45000 })
    if (n === 2) {
      await page.keyboard.press('m')
      await click(page, '危険')
      await page.locator('.map canvas').click({ button: 'right', position: { x: 235, y: 144 } })
      await expect(page.locator('.map').getByRole('status')).toContainText('危険')
      await page.keyboard.press('Escape')
    }
    await page.keyboard.press('Escape')
    await expect(page.locator('#menu')).toContainText('種 ' + seed)
    await click(page, '保存してタイトルへ')
    await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled()
  }
  await create(1, 0, '弓兵')
  await create(2, 518, '工兵')
  await create(3, 4294967295, '修道騎士')
  await page.reload()
  await click(page, '世界を選ぶ')
  await expect(page.getByRole('button', { name: '取り込む' })).toHaveCount(0)
  await expect(page.getByText(/空き枠が必要/)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('article')).toHaveCount(3)
  await expect(slot(page, 1)).toContainText('弓兵')
  await expect(slot(page, 2)).toContainText('工兵')
  await expect(slot(page, 3)).toContainText('修道騎士')
  await page.screenshot({ path: info.outputPath('full.png') })
  const first = await write(page, 1)
  const second = await write(page, 2)
  const third = await write(page, 3)
  expect([first.g.seed, second.g.seed, third.g.seed]).toEqual([0, 518, 4294967295])
  expect(second.g.marks).toEqual([expect.objectContaining({ kind: '危険' })])
  await click(slot(page, 2), '削除')
  await expect(page.locator('#menu')).toContainText(/2\s+石橋村\s+1日目.*工兵/)
  await expect(page.locator('#menu')).toContainText('ひとつ前の保存分')
  await expect(page.locator('#menu')).toContainText('種 518')
  await page.screenshot({ path: info.outputPath('delete.png') })
  await click(page, '戻る')
  await click(slot(page, 2), '削除')
  await click(page, '削除する')
  await click(page, '世界を選ぶ')
  await expect(slot(page, 2)).toContainText('空き枠　2')
  expect((await write(page, 1)).text === first.text).toBe(true)
  expect((await write(page, 3)).text === third.text).toBe(true)
  await page.close()

  // 新しいプロセスの別プロファイルへ、保存したファイルだけを渡す。
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  const browser = await chromium.launch(executablePath ? { executablePath } : {})
  try {
    const other = await browser.newPage({ baseURL: baseURL! })
    other.on('pageerror', (e) => errors.push(e.message))
    await other.goto('/')
    await click(other, '世界を選ぶ')
    await expect(other.getByRole('button', { name: '取り込む' })).toHaveCount(3)
    const choose = other.waitForEvent('filechooser')
    await click(slot(other, 3), '取り込む')
    await (await choose).setFiles(second.path)
    await click(other, '世界を選ぶ')
    expect((await write(other, 3)).text === second.text).toBe(true)
    await click(slot(other, 3), '削除')
    await expect(other.locator('#menu')).not.toContainText('ひとつ前の保存分')
    await click(other, '戻る')
    await click(slot(other, 3), '読み込む')
    await expect(other.locator('#hud')).toBeVisible({ timeout: 25000 })
    await other.keyboard.press('m')
    await click(other, '次の印')
    await expect(other.locator('.map').getByRole('status')).toContainText('危険　1 / 1')
    await other.screenshot({ path: info.outputPath('mark.png') })
    await other.keyboard.press('Escape')
    await other.keyboard.press('Escape')
    await click(other, '保存してタイトルへ')
    await click(other, '続きから')
    await expect(other.locator('#hud')).toBeVisible({ timeout: 25000 })
    await other.keyboard.press('Escape')
    await expect(other.locator('#menu')).toContainText('種 518')
    expect(errors).toEqual([])
  } finally {
    await browser.close()
  }
})
