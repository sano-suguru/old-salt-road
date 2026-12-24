import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import type { Game } from '../src/game/model'
import { test } from './turn'

test('休息中の死亡で前世代を保ち、別画面の書き込み後にも書き出して戻れる', async ({
  page,
}, info) => {
  test.slow()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  const photo = (name: string) => page.screenshot({ path: info.outputPath(name + '.png') })
  const key = (k: string) => page.keyboard.press(k)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.addInitScript(() =>
    localStorage.setItem('road-settings', JSON.stringify({ scale: 125 })),
  )
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await page.clock.fastForward(135)
  const initial = await page.evaluate(() => window.road.tick)
  await key('Escape')
  await click('保存')
  await expect(page.locator('#notice')).toHaveText('保存しました', { timeout: 15000 })
  await click('再開')
  // 次の固定更新で空腹死する状態のみ用意し、休息終了と死亡を同じtickにする。
  await page.evaluate(() => Object.assign(window.road.player, { hp: 0.0005, food: 0, rest: 4500 }))
  await page.clock.fastForward(135)
  // 倒れた後は保存の文字を出さず、遺体を映してから次の人を選ぶ画面に移る。
  await expect(page.locator('#menu')).toHaveClass('death')
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const store = await import('../src/save/store.ts')
          return (await store.load(1)).player.hp
        }),
      { timeout: 15000 },
    )
    .toBe(0)
  await expect(page.locator('#notice')).toHaveText('')
  await expect(page.locator('#menu h2')).toHaveCount(0)
  await page.clock.fastForward(2500)
  await photo('fallen')
  await page.clock.fastForward(2500)
  const copies = await page.evaluate(async () => {
    const store = await import('../src/save/store.ts')
    const current = await store.load(1)
    const prior = await store.load(1, true)
    return [current, prior].map((g) => [
      g.tick,
      g.player.hp,
      g.props.filter((b) => b.name === '遺された荷').length,
    ])
  })
  expect(copies).toEqual([
    [initial + 1, 0, 1],
    [initial, 100, 0],
  ])
  const heading = page.locator('#menu h2')
  await expect(heading).toHaveText('次の弔い人')
  await expect(page.locator('.issue span')).toHaveText(['粗衣', '肩袋'])
  await expect(page.locator('.rations')).toContainText('前の荷は、倒れた場所')
  await photo('death')
  await key('Escape')
  await expect(heading).toHaveText('一時停止')
  await click('再開')
  await click('工兵')
  await expect(page.locator('.issue span')).toHaveText(['粗衣', '肩袋'])
  await expect(page.locator('.tactics')).toContainText('木壁を早く破る')
  await click('村へ向かう')
  await page.clock.fastForward(135)
  const tick = await page.evaluate(() => window.road.tick)
  // 別途読み込んだ記録から枠を更新。プレイ中の古い参照を使った保存は拒まれる。
  const other = await page.evaluate(async () => {
    const store = await import('../src/save/store.ts')
    const saved = await store.load(1)
    saved.tick += 20
    await store.save(1, saved)
    return saved.tick
  })
  await key('Escape')
  await click('保存してタイトルへ')
  await expect(page.locator('#menu')).toContainText('別の画面', { timeout: 15000 })
  await photo('conflict')
  await click('保存せずタイトルへ')
  await key('Escape')
  await expect(heading).toHaveText('一時停止')
  await click('再開')
  expect(await page.evaluate(() => window.road.tick)).toBe(tick)
  await key('Escape')
  await click('保存せずタイトルへ')
  await photo('choice')
  const wait = page.waitForEvent('download')
  await click('書き出す')
  const g: Game = JSON.parse(await readFile(await (await wait).path(), 'utf8'))
  expect(g.tick).toBe(tick)
  expect(g.player.hp).toBe(100)
  expect(g.player.job).toBe('工兵')
  expect(g.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  await click('保存せずに戻る')
  await expect(page.getByRole('button', { name: '続きから' })).toBeEnabled({ timeout: 15000 })
  await click('続きから')
  await expect(heading).toHaveText('次の弔い人')
  expect(await page.evaluate(() => window.road.tick)).toBe(other)
  await key('Escape')
  await expect(page.locator('#menu')).not.toContainText('別の画面')
})

test('自動保存の容量不足から再開し、120秒後にもう一度保存できる', async ({ page }, info) => {
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await page.clock.install()
  await page.goto('/')
  await click('世界を選ぶ')
  await click('新しい世界を作る')
  await page.getByLabel('シード').fill('518')
  await click('アルブルック村へ')
  await expect(page.locator('#place')).toHaveText('アルブルック村', { timeout: 45000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))

  const writes = await page.evaluateHandle(() => {
    const put: typeof IDBObjectStore.prototype.put = Reflect.get(IDBObjectStore.prototype, 'put')
    const attempts = {
      count: 0,
      release: () => {
        IDBObjectStore.prototype.put = put
      },
    }
    IDBObjectStore.prototype.put = function () {
      attempts.count++
      throw new DOMException('容量不足', 'QuotaExceededError')
    }
    return attempts
  })
  await page.clock.fastForward(120000)
  await expect(page.locator('#menu')).toContainText('空き容量', { timeout: 15000 })
  await expect(page.getByRole('button', { name: '書き出す' })).toBeEnabled()
  await page.screenshot({ path: info.outputPath('quota.png') })
  await click('再開')
  const start = await page.evaluate(() => window.road.tick)
  await page.clock.fastForward(1000)
  // 同じ2ストアの読込で、このフレームに始まった書込があれば完了まで待つ。
  const saved = () =>
    page.evaluate(async () => {
      const store = await import('../src/save/store.ts')
      return (await store.load(1)).tick
    })
  const original = await saved()
  expect(original).toBeLessThan(start)
  expect(await writes.evaluate((w) => w.count)).toBe(1)
  await page.clock.fastForward(118000)
  expect(await saved()).toBe(original)
  expect(await writes.evaluate((w) => w.count)).toBe(1)
  expect(await page.evaluate(() => window.road.tick)).toBeGreaterThan(start)
  await writes.evaluate((w) => w.release())
  await page.clock.fastForward(1000)
  await expect(page.locator('#autosave')).toHaveText('保存しました', { timeout: 15000 })
  expect(await saved()).toBe(await page.evaluate(() => window.road.tick))
  await page.keyboard.press('Escape')
  await expect(page.locator('#menu')).not.toContainText('空き容量')
})
