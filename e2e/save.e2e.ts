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
test('同じ世界を別のタブで開くと断られ、先に開いた方は続けられる', async ({ page, context }) => {
  await startUI(page)
  await page.evaluate(() => window.app.save())
  const other = await context.newPage()
  await titleUI(other)
  await other
    .getByRole('button', { name: /^続きから/ })
    .first()
    .click()
  await expect(screen(other, 'tell')).toContainText('別のタブで開いている')
  await other.close()
  await page.bringToFront()
  if (await screen(page, 'pause').count()) await pressIn(page, '続ける')
  await playing(page)
  expect(await walk(page, 'KeyD')).toBeGreaterThan(0.5)
})
test('最後の記録が壊れていても一つ前から始まり、その事が画面に出る', async ({ page }) => {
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
test('世界をファイルへ書き出し、消した後で読み込んで続けられる', async ({ page }) => {
  const bad = watch(page)
  await startUI(page, 'robber')
  await leave(page)
  await pressIn(page, '世界を選ぶ')
  const file = page.waitForEvent('download')
  await pressIn(page, 'ファイルへ書き出す')
  const path = await (await file).path()
  expect((await readFile(path)).length).toBeGreaterThan(1000)
  await pressIn(page, '消す')
  await screen(page, 'ask').getByRole('button', { name: '消す' }).click()
  await expect(page.getByRole('button', { name: 'ここで始める' })).toHaveCount(3)
  const chooser = page.waitForEvent('filechooser')
  await pressIn(page, 'ファイルから読み込む')
  await (await chooser).setFiles(path)
  await screen(page, 'worlds').getByRole('button', { name: '続きから' }).click()
  await playing(page)
  expect((await hero(page)).cls).toBe('robber')
  expect(bad).toEqual([])
})
test('以前の版の記録は、開くことも書き出すこともできないと示し、消せる', async ({ page }) => {
  await startUI(page)
  await page.evaluate(() => {
    window.app.play!.game.state.edition--
  })
  await leave(page)
  await titleUI(page)
  await pressIn(page, '世界を選ぶ')
  const world = screen(page, 'worlds').locator('.world').first()
  await expect(world).toContainText('以前の版の記録なので開けません')
  await expect(world.getByRole('button', { name: /^続きから/ })).toBeDisabled()
  await expect(world.getByRole('button', { name: /^ファイルへ書き出す/ })).toBeDisabled()
  await expect(world.getByRole('button', { name: '消す' })).toBeEnabled()
})
