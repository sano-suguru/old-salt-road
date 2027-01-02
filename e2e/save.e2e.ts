import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import {
  hero,
  leave,
  playing,
  pressIn,
  resume,
  screen,
  startUI,
  titleUI,
  walk,
  watch,
} from './play.ts'

test.describe.configure({ mode: 'parallel' })

test('題名へ戻り、開き直しても、同じ所から同じ持ち物で続けられる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page, 'hunter')
  await walk(page, 'KeyD')
  await leave(page)
  await titleUI(page)
  await resume(page)
  const now = await hero(page)
  expect(now.cls).toBe('hunter')
  expect(now.right).toBe('bow')
  const old = await page.evaluate(async () => {
    const { state } = await window.app.shelf.read(1, 'now')
    return { x: state.hero.x, y: state.hero.y, bag: state.hero.bag.map((s) => `${s.id}*${s.n}`) }
  })
  expect(Math.hypot(now.x - old.x, now.y - old.y)).toBeLessThan(0.3)
  expect(now.bag).toEqual(old.bag)
  expect(bad).toEqual([])
})
test('同じデータを別のタブで開くと断られ、先に開いた方は続けられる', async ({ page, context }) => {
  await startUI(page)
  await page.evaluate(() => window.app.save())
  const other = await context.newPage()
  await titleUI(other)
  await other
    .getByRole('button', { name: /^続きから/ })
    .first()
    .click()
  await expect(screen(other, 'tell')).toContainText('別のタブで開いている')
  await other.keyboard.press('Escape')
  await pressIn(other, 'セーブデータ')
  await pressIn(other, '削除')
  await pressIn(other, '削除する')
  await expect(other.getByRole('alertdialog', { name: '削除できない' })).toContainText(
    '別のタブで開いている',
  )
  await other.keyboard.press('Escape')
  await expect(
    screen(other, 'saves').getByRole('button', { name: '続きから', exact: true }),
  ).toBeVisible()
  await other.close()
  await page.bringToFront()
  if (await screen(page, 'pause').count()) await pressIn(page, '続ける')
  await playing(page)
  expect(await walk(page, 'KeyD')).toBeGreaterThan(0.5)
})
test('一時停止した時に初めてセーブが失敗しても、警告を読み、記録を書き出せる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(async () => {
    await window.app.save()
    window.app.shelf.write = async () => {
      throw new DOMException('空きがありません', 'QuotaExceededError')
    }
  })
  await page.keyboard.press('Escape')
  const pause = screen(page, 'pause')
  await expect(pause.getByRole('alert')).toContainText('セーブできていない')
  await pressIn(page, 'セーブしてタイトルへ戻る')
  const ask = page.getByRole('alertdialog')
  await expect(ask).toContainText('セーブできなかった分は消える')
  await expect(ask.getByRole('button', { name: 'やめる' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(pause.getByRole('button', { name: 'セーブしてタイトルへ戻る' })).toBeFocused()
  const file = page.waitForEvent('download')
  await pressIn(page, 'ファイルへ書き出す')
  expect((await readFile(await (await file).path())).length).toBeGreaterThan(1000)
  expect(bad).toEqual([])
})
test('再開を確かめている間に別の旅が保存されたら、巻き戻さずに一覧を更新する', async ({ page }) => {
  await startUI(page)
  await page.evaluate(() => window.app.save('mark'))
  await leave(page)
  await pressIn(page, 'セーブデータ')
  await pressIn(page, 'セーブした所から再開')
  await expect(screen(page, 'ask')).toBeVisible()
  await page.evaluate(async () => {
    const { shelf } = window.app
    const { state } = await shelf.read(1, 'now')
    state.hero.cls = 'hunter'
    await shelf.write(1, 'now', state)
  })
  await pressIn(page, '再開する')
  await expect(screen(page, 'saves')).toContainText('別のタブでデータが変わった')
  await expect(screen(page, 'saves').locator('.save').first()).toContainText('狩人')
  expect(await page.evaluate(() => window.app.shelf.held)).toBe(0)
  await pressIn(page, 'セーブした所から再開')
  await pressIn(page, '再開する')
  await playing(page)
  expect((await hero(page)).cls).toBe('knight')
})
test('最後のオートセーブが壊れていても一つ前から始まり、その事が画面に出る', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await page.evaluate(() => window.app.save())
  await leave(page)
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open('herzgrab', 1)
      r.addEventListener('success', () => ok(r.result))
    })
    const t = db.transaction('saves', 'readwrite'),
      s = t.objectStore('saves'),
      r = s.get('1/now')
    r.addEventListener('success', () => s.put({ ...r.result, text: '{"' }))
    await new Promise((ok) => t.addEventListener('complete', ok))
    db.close()
  })
  await titleUI(page)
  await resume(page)
  await expect(page.locator('body')).toContainText('一つ前から始めた')
  expect(bad).toEqual([])
})
test('ファイルへ書き出し、削除した後で読み込んで続けられる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page, 'robber')
  await leave(page)
  await pressIn(page, 'セーブデータ')
  const file = page.waitForEvent('download')
  await pressIn(page, 'ファイルへ書き出す')
  const path = await (await file).path()
  expect((await readFile(path)).length).toBeGreaterThan(1000)
  await pressIn(page, '削除')
  const confirm = page.getByRole('alertdialog', { name: 'セーブデータを削除' })
  await expect(confirm).toHaveAccessibleDescription(/元には戻せない/)
  await expect(confirm.getByRole('button', { name: 'やめる' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(confirm.getByRole('button', { name: '削除する' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(screen(page, 'saves').getByRole('button', { name: '削除' })).toBeFocused()
  await page.keyboard.press('Enter')
  await screen(page, 'ask').getByRole('button', { name: '削除する' }).click()
  await expect(screen(page, 'saves').getByRole('button', { name: 'はじめから' })).toHaveCount(3)
  await pressIn(page, '戻る')
  await expect(screen(page, 'title').getByRole('button', { name: /^続きから/ })).toHaveCount(0)
  await pressIn(page, 'セーブデータ')
  const invalid = page.waitForEvent('filechooser')
  await pressIn(page, 'ファイルから読み込む')
  await (
    await invalid
  ).setFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('[]') })
  await expect(page.getByRole('alertdialog', { name: '読み込めない' })).toContainText('壊れている')
  await page.keyboard.press('Escape')
  await expect(
    screen(page, 'saves').getByRole('button', { name: 'ファイルから読み込む' }).first(),
  ).toBeFocused()
  const chooser = page.waitForEvent('filechooser')
  await pressIn(page, 'ファイルから読み込む')
  await (await chooser).setFiles(path)
  const saves = screen(page, 'saves')
  await expect(saves.locator('.save img')).toHaveClass('ferry')
  await page.keyboard.press('Escape')
  await expect(screen(page, 'title').getByRole('button', { name: /^続きから/ })).toContainText(
    '墓荒らし',
  )
  await pressIn(page, 'セーブデータ')
  await saves.getByRole('button', { name: '続きから' }).click()
  await playing(page)
  expect((await hero(page)).cls).toBe('robber')
  expect(bad).toEqual([])
})
test('以前の版のデータは、開くことも書き出すこともできないと示し、削除できる', async ({ page }) => {
  await startUI(page)
  await page.evaluate(() => {
    window.app.play!.game.state.edition--
  })
  await leave(page)
  await titleUI(page)
  await pressIn(page, 'セーブデータ')
  const save = screen(page, 'saves').locator('.save').first()
  await expect(save).toContainText('以前の版のセーブデータなので開けない')
  await expect(save.getByRole('button', { name: /^続きから/ })).toBeDisabled()
  await expect(save.getByRole('button', { name: /^ファイルへ書き出す/ })).toBeDisabled()
  await expect(save.getByRole('button', { name: '削除' })).toBeEnabled()
})
test('「はじめから」は空いているデータで始まり、空きがなければ削除を促す', async ({ page }) => {
  const bad = watch(page)
  await startUI(page)
  await leave(page)
  await startUI(page, 'hunter')
  const held = () =>
    page.evaluate(async () => {
      const list = await window.app.shelf.list()
      return list.map((s) => s.now?.cls)
    })
  expect(await held()).toEqual(['knight', 'hunter', undefined])
  await leave(page)
  await page.evaluate(async () => {
    const { shelf } = window.app
    await shelf.write(3, 'now', (await shelf.read(1, 'now')).state)
  })
  await pressIn(page, 'はじめから')
  await expect(screen(page, 'saves')).toContainText('空きがない')
  expect(bad).toEqual([])
})
test('手動セーブだけ残るデータも書き出して読み直せる', async ({ page }) => {
  await startUI(page, 'hunter')
  await page.evaluate(async () => {
    const { shelf, play } = window.app
    await shelf.write(2, 'mark', play!.game.state)
  })
  await leave(page)
  await pressIn(page, 'セーブデータ')
  const slot = screen(page, 'saves').locator('.save').nth(1)
  await expect(slot.getByRole('button', { name: 'セーブした所から再開' })).toBeEnabled()
  await expect(slot.getByRole('button', { name: '続きから' })).toHaveCount(0)
  const file = page.waitForEvent('download')
  await slot.getByRole('button', { name: 'ファイルへ書き出す' }).click()
  const saved = await file
  expect(saved.suggestedFilename()).toBe('herzgrab-2.json')
  const picker = page.waitForEvent('filechooser')
  await pressIn(page, 'ファイルから読み込む')
  await (await picker).setFiles(await saved.path())
  await expect(screen(page, 'saves').locator('.save').last()).toContainText('狩人')
})
