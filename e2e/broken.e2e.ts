import { expect, test, type Page } from '@playwright/test'
import {
  halted,
  hero,
  pass,
  playing,
  pressIn,
  screen,
  start,
  startUI,
  walk,
  watch,
} from './play.ts'

test.describe.configure({ mode: 'parallel' })

declare global {
  interface Window {
    mend: () => void
  }
}
// 端末の側の都合で止まっても、遊んでいた所から戻れるか。
const same = async (page: Page, old: Awaited<ReturnType<typeof hero>>) => {
  const now = await hero(page)
  expect(Math.hypot(now.x - old.x, now.y - old.y)).toBeLessThan(0.3)
  expect(now.bag).toEqual(old.bag)
}
// 復旧の前後で実際に移動できたかを、記録位置の許容差より長い距離で確かめる。
const move = async (page: Page, key: string) => {
  const from = await hero(page)
  await page.keyboard.down(key)
  try {
    await page.waitForFunction(
      ({ x, y }) => {
        const h = window.app.play!.game.state.hero
        return Math.hypot(h.x - x, h.y - y) > 0.8
      },
      from,
      { timeout: 60000 },
    )
  } finally {
    await page.keyboard.up(key)
  }
}
// 画面の中央の辺りの、色の数。描けていなければ1色になる。
const colours = (page: Page) =>
  page.evaluate(async () => {
    const { app } = window
    await new Promise((ok) => requestAnimationFrame(ok))
    app.play!.draw(1e-4, performance.now() / 1000)
    const c = document.createElement('canvas')
    c.width = 160
    c.height = 90
    const q = c.getContext('2d')!
    q.drawImage(app.canvas, 0, 0, 160, 90)
    const { data } = q.getImageData(0, 0, 160, 90)
    const set = new Set<number>()
    for (let i = 0; i < data.length; i += 4)
      set.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!)
    return set.size
  })

test('描画が失われると止まって知らせ、戻れば同じ所から遊べて、記録も残る', async ({ page }) => {
  const bad = watch(page)
  await start(page)
  await move(page, 'KeyD')
  const old = await hero(page)
  await page.evaluate(() => {
    const gl = window.app.canvas.getContext('webgl2')!
    const cut = gl.getExtension('WEBGL_lose_context')!
    Object.assign(window, { mend: () => cut.restoreContext() })
    cut.loseContext()
  })
  await expect(screen(page, 'pause')).toContainText('描画が止まった')
  await halted(page)
  const kept = await page.evaluate(async () => {
    const { state } = await window.app.shelf.read(1, 'now')
    return { x: state.hero.x, y: state.hero.y }
  })
  expect(Math.hypot(kept.x - old.x, kept.y - old.y)).toBeLessThan(0.3)
  await page.evaluate(() => window.mend())
  await expect(screen(page, 'pause')).not.toContainText('描画が止まった')
  await pressIn(page, '続ける')
  await playing(page)
  await same(page, old)
  await expect.poll(() => colours(page), { timeout: 60000 }).toBeGreaterThan(200)
  await move(page, 'KeyA')
  expect(bad.filter((b) => !b.includes('CONTEXT_LOST'))).toEqual([])
})
for (const [name, how] of [
  ['別の窓へ移る', 'blur'],
  ['タブを隠す', 'hide'],
] as const)
  test(`${name}と止まり、押したままのキーで勝手に歩かない`, async ({ page }) => {
    await startUI(page)
    await page.keyboard.down('KeyD')
    await pass(page, 9)
    await page.evaluate((away) => {
      if (away === 'blur') dispatchEvent(new Event('blur'))
      else {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
        document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
        Reflect.deleteProperty(document, 'hidden')
      }
    }, how)
    await expect(screen(page, 'pause')).toBeVisible()
    await halted(page)
    await pressIn(page, '続ける')
    await playing(page)
    const old = await hero(page)
    await pass(page, 21)
    const now = await hero(page)
    expect(Math.hypot(now.x - old.x, now.y - old.y)).toBeLessThan(0.2)
  })
test('保存する場所が足りないと知らせ、前の記録を残したまま遊び続けられる', async ({ page }) => {
  await startUI(page)
  await page.evaluate(() => window.app.save())
  const old = await page.evaluate(async () => (await window.app.shelf.read(1, 'now')).state.tick)
  await walk(page, 'KeyD')
  await page.evaluate(() => {
    Object.assign(IDBObjectStore.prototype, {
      put: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    })
    return window.app.save()
  })
  await expect(page.locator('body')).toContainText('セーブデータを置く場所が足りない')
  expect(await page.evaluate(async () => (await window.app.shelf.read(1, 'now')).state.tick)).toBe(
    old,
  )
  expect(await walk(page, 'KeyA')).toBeGreaterThan(0.5)
})
