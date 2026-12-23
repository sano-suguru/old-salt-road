import { readFile } from 'node:fs/promises'
import { expect, type Locator, type Page } from '@playwright/test'
import type { Game } from '../src/game/model'
import { test } from './turn'

const click = (where: Page | Locator, name: string) =>
  where.getByRole('button', { name, exact: true }).click()
const slot = (page: Page, n: number) => page.getByRole('article').nth(n - 1)

async function copy(page: Page, where: Page | Locator) {
  const waiting = page.waitForEvent('download')
  await click(where, '書き出す')
  const path = await (await waiting).path()
  const text = await readFile(path, 'utf8')
  const g: Game = JSON.parse(text)
  return { path, text, g }
}

// タブごとに異なる印と足元の荷を残す。タブを替える前に停止する。
async function travel(page: Page, mark: string, item: string) {
  await page.keyboard.press('m')
  await click(page, mark)
  await page.locator('.map canvas').click({ button: 'right', position: { x: 235, y: 144 } })
  await expect(page.locator('.map').getByRole('status')).toContainText(mark)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  await click(page, item)
  await click(page, '置く')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.locator('#menu h2')).toHaveText('一時停止')
}

function inventory(g: Game, mark: string, kept: string, dropped: string) {
  expect(g.seed).toBe(518)
  expect(g.marks.map((m) => m.kind)).toEqual([mark])
  const carrying = g.player.items.map((s) => s.item)
  expect(carrying).toContain(kept)
  expect(carrying).not.toContain(dropped)
  expect(
    g.props.filter((b) => b.name === '置いた荷').flatMap((b) => b.items.map((s) => s.item)),
  ).toEqual([dropped])
}

async function resume(page: Page, n: number, mark: string, kept: string, dropped: string) {
  await page.bringToFront()
  await page.reload()
  await click(page, '世界を選ぶ')
  await click(slot(page, n), '読み込む')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await page.keyboard.press('Tab')
  const items = page.locator('.bag-list')
  await expect(items.getByRole('button', { name: kept, exact: true })).toBeVisible()
  await expect(items.getByRole('button', { name: dropped, exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('m')
  await click(page, '次の印')
  await expect(page.locator('.map').getByRole('status')).toContainText(mark + '　1 / 1')
}

test('配布版の二つのタブで同じ枠を進め、競合した旅を書き出して別枠に戻す', async ({
  page,
  context,
}, info) => {
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await click(page, '世界を選ぶ')
  await click(slot(page, 1), '新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click(page, '従士')
  await click(page, 'アルブルック村へ')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 60000 })
  await page.keyboard.press('Escape')
  await expect(page.locator('#menu h2')).toHaveText('一時停止')

  // 同じブラウザーの別タブ。共有しているのは通常の保存領域だけ。
  const other = await context.newPage()
  other.on('pageerror', (e) => errors.push(e.message))
  await other.goto('/')
  await click(other, '世界を選ぶ')
  await click(slot(other, 1), '読み込む')
  await expect(other.locator('#hud')).toBeVisible({ timeout: 30000 })
  await travel(other, '倉', '木盾')

  await page.bringToFront()
  await click(page, '再開')
  await travel(page, '危険', 'パン')
  await click(page, '保存してタイトルへ')
  await click(page, '世界を選ぶ')
  const saved = await copy(page, slot(page, 1))
  inventory(saved.g, '危険', 'shield', 'bread')

  await other.bringToFront()
  await click(other, '保存してタイトルへ')
  await expect(other.locator('#menu')).toContainText('別の画面で保存枠が変更', { timeout: 15000 })
  await other.screenshot({ path: info.outputPath('conflict.png') })
  await click(other, '保存せずタイトルへ')
  const backup = await copy(other, other)
  inventory(backup.g, '倉', 'bread', 'shield')
  await click(other, '保存せずに戻る')
  await click(other, '世界を選ぶ')
  expect((await copy(other, slot(other, 1))).text === saved.text).toBe(true)

  const choose = other.waitForEvent('filechooser')
  await click(slot(other, 2), '取り込む')
  await (await choose).setFiles(backup.path)
  await click(other, '世界を選ぶ')
  // 読込後の世界は時刻が進むので、比較は枠選択画面での書き出し同士で行う。
  expect((await copy(other, slot(other, 2))).text === backup.text).toBe(true)
  expect((await copy(other, slot(other, 1))).text === saved.text).toBe(true)
  await resume(page, 1, '危険', '木盾', 'パン')
  await page.screenshot({ path: info.outputPath('first.png') })
  await resume(other, 2, '倉', 'パン', '木盾')
  await other.screenshot({ path: info.outputPath('restored.png') })
  expect(errors).toEqual([])
})
