import { readFile } from 'node:fs/promises'
import { chromium, expect, type Locator, type Page } from '@playwright/test'
import { test } from './turn'
import { blockSlot } from './pending'
import { oldTrip } from '../tests/oldtrips'
import { savedVillage } from '../tests/saveFixture'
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

async function importTrip(page: Page, source: string, n = 1) {
  await click(page, '世界を選ぶ')
  const pick = page.waitForEvent('filechooser')
  await click(slot(page, n), '取り込む')
  await (
    await pick
  ).setFiles({ name: 'trip.json', mimeType: 'application/json', buffer: Buffer.from(source) })
}

// 取り込んだ旅を前世代に残し、次の保存の本文だけが壊れた状態にする。
async function damageNext(page: Page, source: string) {
  await page.evaluate(
    (damaged) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('old-salt-road')
        open.addEventListener('error', () => reject(open.error))
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction(['heads', 'worlds'], 'readwrite')
          const heads = tx.objectStore('heads')
          const read = heads.get(1)
          read.onsuccess = () => {
            const current = 1 - read.result.current
            heads.put({ ...read.result, current, previous: true }, 1)
            tx.objectStore('worlds').put(damaged, [1, current])
          }
          tx.oncomplete = () => resolve()
          tx.addEventListener('abort', () => reject(tx.error))
          db.close()
        }
      }),
    source,
  )
  await page.reload()
}

test('06A・23　最新世代を読めない時、前の世代を書き出して枠の一覧へ戻る', async ({
  page,
}, info) => {
  const source = oldTrip(10)
  const menu = page.locator('#menu')
  const first = slot(page, 1)
  const previous = page.getByRole('button', { name: /前の世代/ })
  await page.goto('/')
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await click(page, '設定')
  await page.getByRole('slider', { name: '表示倍率' }).fill('125')
  await page.keyboard.press('Escape')
  await importTrip(page, source)
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })

  await click(page, '世界を選ぶ')
  expect((await write(page, 1)).text === source).toBe(true)
  await expect(first).toBeVisible()

  await damageNext(page, '{')
  await click(page, '世界を選ぶ')
  // IndexedDBの応答が速くても、押した直後に削除へ進めないことを調べる。
  const pending = await first
    .getByRole('button', { name: '書き出す' })
    .evaluate((b: HTMLButtonElement) => {
      b.click()
      return document.querySelector('#menu')!.textContent
    })
  await expect(menu).toContainText('保存データの形式が不正です')
  await expect(previous).toBeInViewport({ ratio: 1 })
  const label = await previous.textContent()
  await page.screenshot({ path: info.outputPath('offer.png') })
  const download = page.waitForEvent('download')
  await previous.click()
  expect((await readFile(await (await download).path(), 'utf8')) === source).toBe(true)
  await page.screenshot({ path: info.outputPath('return.png') })
  expect(label).toBe('前の世代を書き出す')
  expect(pending).not.toContain('削除')
  await expect(first).toBeVisible()
  await expect(menu).not.toContainText('不正')
  await expect(page.locator('#hud')).toBeHidden()

  // 書き出しても元の枠はそのまま残り、再開する場合だけ「開く」を提示する。
  await click(first, '読み込む')
  await expect(previous).toHaveText('前の世代を開く')
  await expect(menu.getByRole('heading')).toContainText('保存枠 1　種')
  await page.keyboard.press('Escape')
  await expect(first).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled()
})

test('06・23　村案や登録品、突進の破損を取込時に検出し、前の世代から革袋を使って保存する', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const menu = page.locator('#menu')
  const source = oldTrip(10)
  const old: Game = JSON.parse(source)
  const badQuick = JSON.stringify({ ...old, quick: ['bad', ...old.quick.slice(1)] })
  await page.goto('/')
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  async function reject(text: string, field: string) {
    await importTrip(page, text)
    await expect(menu).toContainText('保存データの' + field + 'が不正です')
    await expect(page.getByRole('button', { name: /前の世代/ })).toHaveCount(0)
    if (field === '戦闘記録') await page.screenshot({ path: info.outputPath('dash-rejected.png') })
    await click(page, '戻る')
    await expect(page.getByRole('button', { name: '続きから' })).toBeDisabled()
  }
  await reject(JSON.stringify({ ...old, template: 3 }), '村の地形')
  await reject(badQuick, '登録品')
  const damaged: Game = JSON.parse(source)
  const horse = damaged.actors.find((a) => a.name === '首のない軍馬')!
  horse.combat = { ...horse.combat, dash: -2 }
  await reject(JSON.stringify(damaged), '戦闘記録')
  await importTrip(page, source)
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 20000 })
  await damageNext(page, badQuick)
  await click(page, '続きから')
  await expect(menu).toContainText('保存データの登録品が不正です')
  await expect(page.locator('#hud')).toBeHidden()
  await page.screenshot({ path: info.outputPath('quick-offer.png') })
  await click(page, '前の世代を開く')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await page.keyboard.press('1')
  await expect(page.locator('#notice')).toHaveText('水を一口飲んだ')
  await page.keyboard.press('Tab')
  await expect(page.locator('.bag-quick button small')).toHaveText([
    '3口',
    '未携行',
    '未携行',
    '未携行',
  ])
  await page.screenshot({ path: info.outputPath('quick-restored.png') })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await click(page, '保存してタイトルへ')
  await click(page, '世界を選ぶ')
  const { g } = await write(page, 1)
  expect(g.quick).toEqual(old.quick)
  expect(g.template).toBe(old.template)
  expect(g.player.items.find((s) => s.item === 'flask')?.water).toBe(3)
  expect(errors).toEqual([])
})

test('06・23　生成版1の空の一覧に革袋を登録し、4で使える', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const source = JSON.stringify({ ...savedVillage(), quick: [], template: undefined })
  await importTrip(page, source)
  await click(page, '続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await page.keyboard.press('Tab')
  const cells = page.locator('.bag-quick button')
  await expect(cells).toHaveText(['1未登録', '2未登録', '3未登録', '4未登録'])
  await click(page, '革袋　水1口')
  await click(page, '4 未登録')
  await expect(cells.last()).toHaveText('4革袋1口')
  await page.screenshot({ path: info.outputPath('quick-empty.png') })
  await page.keyboard.press('Escape')
  await page.keyboard.press('4')
  await expect(page.locator('#notice')).toHaveText('水を一口飲んだ')
  await page.keyboard.press('Escape')
  await click(page, '保存してタイトルへ')
  await click(page, '世界を選ぶ')
  const { g } = await write(page, 1)
  expect(g.quick).toEqual(['', '', '', 'flask'])
  expect(g.quickRefs).toEqual([null, null, null, 'start-flask'])
  expect(g.player.items.find((s) => s.item === 'flask')?.water).toBe(0)
  expect(errors).toEqual([])
})

test('06A・23　削除を確定した枠だけを空け、待機中は別の旅に移らない', async ({
  page,
  context,
}, info) => {
  test.slow()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await click(page, '設定')
  await page.getByRole('slider', { name: '表示倍率' }).fill('125')
  await click(page, '戻る')
  // 同じ種、同じ職、同じ革袋IDを持つ二つの旅。第2枠は途中で作成に進めないことを調べる。
  const third = oldTrip(10)
  await importTrip(page, oldTrip(8))
  await importTrip(page, third, 3)
  await click(page, '世界を選ぶ')
  const first = slot(page, 1)
  await click(first, '削除')
  await expect(page.locator('#menu')).toContainText(/1\s+石橋村\s+2日目/)
  // 確認画面を開いたまま別のタブで先に保存する。古い確認ではその記録を消せない。
  const other = await context.newPage()
  other.on('pageerror', (e) => errors.push(e.message))
  await other.goto('/')
  await click(other, '世界を選ぶ')
  await click(slot(other, 1), '読み込む')
  await expect(other.locator('#hud')).toBeVisible({ timeout: 30000 })
  await other.keyboard.press('1')
  await other.keyboard.press('Escape')
  await click(other, '保存してタイトルへ')
  await click(other, '世界を選ぶ')
  const saved = await write(other, 1)
  expect(saved.g.player.items.find((s) => s.id === 'start-flask')?.water).toBe(0)
  await other.close()
  await page.bringToFront()
  await click(page, '削除する')
  await expect(page.locator('#menu')).toContainText('別の画面で保存枠が変更')
  await page.screenshot({ path: info.outputPath('changed.png') })
  await click(page, '戻る')
  await click(page, '世界を選ぶ')
  expect((await write(page, 1)).text === saved.text).toBe(true)
  expect((await write(page, 3)).text === third).toBe(true)

  await click(first, '削除')
  const release = await blockSlot(page)
  await page.getByRole('button', { name: '削除する' }).dblclick()
  await page.keyboard.press('Escape')
  await page.screenshot({ path: info.outputPath('waiting.png') })
  const menu = page.locator('#menu')
  await expect(menu.getByRole('button')).toHaveCount(0)
  await expect(menu.getByRole('heading')).toHaveText('保存枠 1 を削除しています')
  await release.evaluate((unlock) => unlock())

  await click(page, '世界を選ぶ')
  await expect(first).toContainText('空き枠　1')
  await expect(slot(page, 2)).toContainText('空き枠　2')
  expect((await write(page, 3)).text === third).toBe(true)
  await click(page, '戻る')
  await click(page, '続きから')
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await page.keyboard.press('1')
  await page.keyboard.press('Escape')
  await click(page, '保存してタイトルへ')
  await click(page, '世界を選ぶ')
  const { g } = await write(page, 3)
  expect(g.generatorVersion).toBe(10)
  expect(g.player.items.find((s) => s.id === 'start-flask')?.water).toBe(3)
  expect(errors).toEqual([])
})
