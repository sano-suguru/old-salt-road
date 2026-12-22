import { expect, type Page } from '@playwright/test'
import { test } from './turn'

const choice = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first()

async function begin(page: Page) {
  page.setDefaultTimeout(55000)
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  await choice(page, '世界を選ぶ').click()
  await choice(page, '新しい世界を作る').click()
  await page.getByLabel('シード').fill('518')
  await choice(page, '石橋村へ').click()
  await expect(page.locator('#place')).toHaveText('石橋村', { timeout: 65000 })
  await page.keyboard.press('Escape')
}

test('23　前の世代を開く直前に他のタブで復旧して荷を置いた', async ({ page, context }, info) => {
  await begin(page)
  await choice(page, '保存してタイトルへ').click()
  await expect(choice(page, '続きから')).toBeEnabled({ timeout: 15000 })
  // 他方のタブでは同一オリジンから実際の保存処理を呼び、現在の世代だけ破損させる。
  const other = await context.newPage()
  await other.route('**/restore.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>記録を復旧する側</title>',
    }),
  )
  await other.goto('/restore.html')
  await other.evaluate(async () => {
    const store = await import('../src/save/store.ts')
    const head = (await store.list())[0]!
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('old-salt-road')
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('worlds', 'readwrite')
        tx.objectStore('worlds').put('{', [1, head.current])
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.addEventListener('abort', () => reject(tx.error))
      }
      open.addEventListener('error', () => reject(open.error))
    })
  })
  await page.clock.install()
  await page.reload()
  await expect(choice(page, '続きから')).toBeEnabled({ timeout: 30000 })
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 60000))
  await choice(page, '続きから').click()
  await expect(choice(page, '前の世代を開く')).toBeVisible({ timeout: 15000 })
  const updated = await other.evaluate(async () => {
    const store = await import('../src/save/store.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = await store.load(1, true)
    transfer(g, 'start-bread', null)
    await store.save(1, g)
    return JSON.stringify(g)
  })
  await page.bringToFront()
  await choice(page, '前の世代を開く').click()
  await expect(page.locator('#menu')).toContainText('別の画面で保存枠が変更', { timeout: 15000 })
  await expect(choice(page, '前の世代を開く')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('previous.png') })
  expect(await page.evaluate(() => 'road' in window)).toBe(false)
  await choice(page, '戻る').click()
  await choice(page, '続きから').click()
  await expect(page.locator('#hud')).toBeVisible({ timeout: 30000 })
  await page.keyboard.press('Tab')
  await expect(page.locator('.bags')).toBeVisible()
  await expect(page.locator('[data-id="start-bread"]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await choice(page, '保存してタイトルへ').click()
  await expect(choice(page, '続きから')).toBeEnabled({ timeout: 18000 })
  const kept = await other.evaluate(async () => {
    const store = await import('../src/save/store.ts')
    const g = await store.load(1)
    return {
      previous: JSON.stringify(await store.load(1, true)),
      carrying: g.player.items.some((i) => i.id === 'start-bread'),
      dropped: g.props
        .filter((b) => b.name === '置いた荷')
        .flatMap((b) => b.items.map((i) => i.id)),
    }
  })
  expect(kept.previous === updated).toBe(true)
  expect(kept.carrying).toBe(false)
  expect(kept.dropped).toEqual(['start-bread'])
})

function blockSlot(page: Page) {
  // 確定前だけを再現するため、保存枠の書込順を先行トランザクションで確保する。
  return page.evaluateHandle(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('old-salt-road')
      open.onsuccess = () => resolve(open.result)
      open.addEventListener('error', () => reject(open.error))
    })
    const tx = db.transaction('heads', 'readwrite')
    const store = tx.objectStore('heads')
    let hold = true
    const until = performance.now() + 40000
    function read() {
      store.get(1).onsuccess = () => {
        if (hold && performance.now() < until) read()
        else db.close()
      }
    }
    read()
    return () => {
      hold = false
    }
  })
}

test('06A　終了の保存待ちに最小サイズをまたいで縮小・復元', async ({ page }, info) => {
  await begin(page)
  const release = await blockSlot(page)
  await choice(page, '保存してタイトルへ').click()
  await expect(page.locator('#menu')).toContainText('保存中')
  await page.setViewportSize({ width: 620, height: 350 })
  await expect(page.locator('#warning')).toContainText('640')
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect(page.locator('#warning')).toHaveText('')
  await expect(page.locator('#notice')).toHaveText('')
  await page.screenshot({ path: info.outputPath('closing.png') })
  await page.keyboard.press('Escape')
  await expect(choice(page, '再開')).toHaveCount(0)
  await expect(page.locator('#menu')).toContainText('保存中')
  await release.evaluate((unlock) => unlock())
  await expect(choice(page, '続きから')).toBeEnabled({ timeout: 20000 })
  expect(
    await page.evaluate(async () => {
      const { load } = await import('../src/save/store.ts')
      const saved = await load(1)
      return (
        window.road.tick === saved.tick &&
        JSON.stringify(window.road.player) === JSON.stringify(saved.player)
      )
    }),
  ).toBe(true)
})

test('23　書込待ちでタブを閉じても直前の二世代とパンの置き場所が残る', async ({
  page,
  context,
}) => {
  await context.route('**/withdraw.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>中断</title>' }),
  )
  const other = await context.newPage()
  await Promise.all([page.goto('/withdraw.html'), other.goto('/withdraw.html')])
  const start = await page.evaluateHandle(async () => {
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const { save } = await import('../src/save/store.ts')
    const { transfer } = await import('../src/game/inventory.ts')
    const g = savedVillage()
    await save(1, g, true)
    g.tick = 1
    transfer(g, 'start-bread', null)
    await save(1, g)
    return () => {
      g.tick = 2
      transfer(
        g,
        'start-bread',
        g.props.find((b) => b.name === '置いた荷')!,
      )
      void save(1, g)
    }
  })
  const release = await blockSlot(other)
  await start.evaluate((write) => write())
  await page.close()
  await release.evaluate((unlock) => unlock())
  const copies = await other.evaluate(async () => {
    const { load } = await import('../src/save/store.ts')
    return [await load(1), await load(1, true)].map((g) => [
      g.tick,
      g.player.items.filter((i) => i.id === 'start-bread').length,
      g.props.flatMap((b) => b.items.filter((i) => i.id === 'start-bread')).length,
    ])
  })
  expect(copies).toEqual([
    [1, 0, 1],
    [0, 1, 0],
  ])
})
