import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './turn'

test('23　世代の番号が壊れた枠だけを復旧し、別世界と未知の版は両世代を残す', async ({ page }) => {
  await page.route('**/generations.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>世代番号</title>' }),
  )
  await page.goto('/generations.html')
  const slot = await page.evaluateHandle(async () => {
    const store = await import('../src/save/store.ts')
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const g = savedVillage()
    await store.save(1, g, true)
    g.tick = 25
    await store.save(1, g)
    const head = (await store.list())[0]!
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open('old-salt-road')
      opening.onsuccess = () => resolve(opening.result)
      opening.addEventListener('error', () => reject(opening.error))
    })
    function edit(header: unknown, first: string) {
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['heads', 'worlds'], 'readwrite')
        tx.objectStore('heads').put(header, 1)
        tx.objectStore('worlds').put(first, [1, 0])
        tx.oncomplete = () => resolve()
        tx.addEventListener('abort', () => reject(tx.error))
      })
    }
    function contents() {
      return new Promise<unknown[]>((resolve, reject) => {
        const tx = db.transaction(['heads', 'worlds'], 'readonly')
        const metadata = tx.objectStore('heads').get(1)
        const copies = tx.objectStore('worlds').getAll()
        tx.oncomplete = () => resolve([metadata.result, copies.result])
        tx.addEventListener('abort', () => reject(tx.error))
      })
    }
    const invalid = { ...head, current: 2 }
    return {
      async change(type: 'future' | 'foreign' | 'futureHead' | 'broken' | 'null' | 'mixed') {
        const old = savedVillage()
        if (type === 'future' || type === 'mixed') old.generatorVersion = 999
        if (type === 'foreign') old.seed++
        const header =
          type === 'null'
            ? null
            : type === 'broken' || type === 'mixed'
              ? invalid
              : type === 'futureHead'
                ? { ...invalid, schemaVersion: 999 }
                : head
        await edit(header, JSON.stringify(old))
      },
      contents,
      async restore() {
        const entry = (await store.list()).find((s) => s.slot === 1)!
        const latest = await store.load(1, false, entry)
        const previous = await store.load(1, true, entry)
        return [latest.tick, previous.tick]
      },
      async retry() {
        g.tick = 50
        await store.save(1, g)
      },
      scan: () => store.list(),
      close: () => db.close(),
    }
  })
  const contents = () => slot.evaluate((s) => s.contents())
  await slot.evaluate((s) => s.change('future'))
  const future = await contents()
  await expect(slot.evaluate((s) => s.retry())).rejects.toThrow('新しい版')
  expect(await contents()).toEqual(future)
  await slot.evaluate((s) => s.change('foreign'))
  const foreign = await contents()
  await expect(slot.evaluate((s) => s.retry())).rejects.toThrow()
  expect(await contents()).toEqual(foreign)
  await slot.evaluate((s) => s.change('futureHead'))
  const newer = await contents()
  await slot.evaluate((s) => s.scan())
  expect(await contents()).toEqual(newer)
  await slot.evaluate((s) => s.change('mixed'))
  const mixed = await contents()
  await slot.evaluate((s) => s.scan())
  expect(await contents()).toEqual(mixed)
  await slot.evaluate((s) => s.change('broken'))
  const [, originals] = await contents()
  expect(await slot.evaluate((s) => s.restore())).toEqual([25, 0])
  expect((await contents())[1]).toEqual(originals)
  await expect(slot.evaluate((s) => s.retry())).rejects.toThrow('別の画面')
  await slot.evaluate((s) => s.change('null'))
  expect(await slot.evaluate((s) => s.restore())).toEqual([25, 0])
  expect((await contents())[1]).toEqual(originals)
  await slot.evaluate((s) => s.close())
})

test('23　別世界を空き枠にせず、容量不足でも壊れた見出しを直さずに書き出せる', async ({
  page,
}, info) => {
  await page.goto('/')
  const original = await page.evaluate(async () => {
    const { savedVillage } = await import('../tests/saveFixture.ts')
    const store = await import('../src/save/store.ts')
    const g = savedVillage()
    await store.save(1, g, true)
    const head = (await store.list())[0]!
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('old-salt-road')
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction(['heads', 'worlds'], 'readwrite')
        tx.objectStore('heads').put({ ...head, slot: 2, current: 3 }, 1)
        tx.objectStore('worlds').put(JSON.stringify(g), [2, 0])
        tx.objectStore('worlds').put(JSON.stringify({ ...g, seed: 519 }), [2, 1])
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.addEventListener('abort', () => reject(tx.error))
      }
      request.addEventListener('error', () => reject(request.error))
    })
    return g
  })
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException('容量不足', 'QuotaExceededError')
    }
  })
  await page.reload()
  await page.getByRole('button', { name: '世界を選ぶ' }).click()
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText('種 518')
  await expect(cards.last()).toContainText('別の世界')
  await expect(cards.last().getByRole('button')).toHaveCount(0)
  const wait = page.waitForEvent('download')
  await page.getByRole('button', { name: '書き出す' }).click()
  const file = await wait
  expect(file.suggestedFilename()).toMatch(/^旧塩街道-\d+-\d+\.json$/)
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(original)
  await page.screenshot({ path: info.outputPath('slots.png') })
})
