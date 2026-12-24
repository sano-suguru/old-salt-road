import { expect } from '@playwright/test'
import { test } from './turn'
import { generatorVersion } from '../src/world/version'

test('保存を直列化し、破損・書込中断を経ても正常な世代に戻れる', async ({ page }) => {
  await page.route('**/save-test.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>保存</title>' }),
  )
  await page.goto('/save-test.html')
  const result = await page.evaluate(async () => {
    const fixture = '/tests/saveFixture.ts'
    const { savedVillage }: typeof import('../tests/saveFixture') = await import(fixture)
    const g = savedVillage()

    const path = '/src/save/store.ts'
    const store: typeof import('../src/save/store') = await import(path)
    await store.probe()
    // 同じ参照を先の保存が完了する前に更新
    const first = store.save(1, g, true)
    g.tick = 10
    g.player.items.push(g.props[0]!.items.pop()!)
    const second = store.save(1, g)
    g.tick = 20
    await Promise.all([first, second])
    const occupied = await store.save(1, g, true).then(
      () => false,
      () => true,
    )
    const current = await store.load(1)
    const old = await store.load(1, true)
    await Promise.all([store.save(2, g), store.save(3, g)])
    const slots = (await store.list()).length
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('old-salt-road')
      open.onsuccess = () => resolve(open.result)
      open.addEventListener('error', () => reject(open.error))
    })
    async function corrupt(text: string) {
      const head = (await store.list()).find((h) => h.slot === 1)!
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('worlds', 'readwrite')
        tx.objectStore('worlds').put(text, [1, head.current])
        tx.oncomplete = () => resolve()
        tx.addEventListener('abort', () => reject(tx.error))
      })
    }
    await corrupt('{')
    const damaged = await store.load(1).then(
      () => false,
      () => true,
    )
    const recovered = await store.load(1, true)
    recovered.tick = 30
    await store.save(1, recovered)
    const retained = (await store.load(1, true)).tick
    // メタデータの更新だけを容量不足で失敗させ、先に書いた本体も戻ることを確認。
    const put: typeof IDBObjectStore.prototype.put = Reflect.get(IDBObjectStore.prototype, 'put')
    IDBObjectStore.prototype.put = function (value: unknown, key?: IDBValidKey) {
      if (this.name === 'heads') throw new DOMException('保存領域が不足', 'QuotaExceededError')
      return put.call(this, value, key)
    }
    recovered.tick = 40
    const quota = await store.save(1, recovered).then(
      () => false,
      (e: unknown) => e instanceof Error && e.message.includes('空き容量'),
    )
    IDBObjectStore.prototype.put = put
    const rollback = (await store.load(1)).tick
    const previous = (await store.load(1, true)).tick
    await corrupt(JSON.stringify({ ...g, schemaVersion: 2 }))
    const newer = await store.save(1, recovered).then(
      () => false,
      () => true,
    )
    // 参照先だけを失った第2枠は、最新tickと直前世代の両方を取り出せる。
    g.tick = 25
    await store.save(2, g)
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('heads', 'readwrite')
      tx.objectStore('heads').delete(2)
      tx.oncomplete = () => resolve()
      tx.addEventListener('abort', () => reject(tx.error))
    })
    const orphan = await store.save(2, current, true).then(
      () => false,
      () => true,
    )
    const entries = await store.list()
    const indexed = [(await store.load(2)).tick, (await store.load(2, true)).tick]
    db.close()
    await store.remove(entries.find((h) => h.slot === 1)!)
    return {
      indexed,
      orphan,
      occupied,
      slots,
      now: current.tick,
      old: old.tick,
      shelf: current.props[0]!.items.length,
      damaged,
      retained,
      quota,
      rollback,
      previous,
      newer,
      remaining: (await store.list()).length,
    }
  })
  expect(result).toEqual({
    indexed: [25, 20],
    orphan: true,
    occupied: true,
    slots: 3,
    now: 10,
    old: 0,
    shelf: 0,
    damaged: true,
    retained: 0,
    quota: true,
    rollback: 30,
    previous: 0,
    newer: true,
    remaining: 2,
  })
})

test('保存した世界を復元し、他タブで更新・削除・再作成した世界を保護する', async ({
  page,
  context,
}) => {
  await context.route('**/save-test.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>世代の照合</title>' }),
  )
  const other = await context.newPage()
  await Promise.all([page.goto('/save-test.html'), other.goto('/save-test.html')])
  const stale = await page.evaluateHandle(async () => {
    const path = '/src/save/store.ts'
    const fixture = '/tests/saveFixture.ts'
    const store: typeof import('../src/save/store') = await import(path)
    const { savedVillage }: typeof import('../tests/saveFixture') = await import(fixture)
    // 初版で作った枠に世代識別子はない。
    const g = savedVillage()
    g.props[0]!.x = 521.125
    await store.save(1, g, true)
    const header = (await store.list())[0]!
    delete header.revision
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('old-salt-road')
      request.onsuccess = () => resolve(request.result)
      request.addEventListener('error', () => reject(request.error))
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('heads', 'readwrite')
      tx.objectStore('heads').put(header, 1)
      tx.oncomplete = () => resolve()
      tx.addEventListener('abort', () => reject(tx.error))
    })
    db.close()
    const selected = (await store.list())[0]!
    const old = await store.load(1, false, selected)
    old.tick = 75
    return {
      save: () => store.save(1, old),
      remove: async () => {
        // 以前の確認画面にある記録は、その後一覧を取得し直しても古いまま。
        await store.list()
        await store.remove(selected)
      },
      read: (previous = false) => store.load(1, previous, selected),
    }
  })
  const continued = await other.evaluate(async () => {
    const path = '/src/save/store.ts'
    const store: typeof import('../src/save/store') = await import(path)
    const game = await store.load(1)
    game.tick = 60
    await store.save(1, game)
    const saved = await store.load(1)
    return [saved.generatorVersion, saved.tick, saved.props[0]!.x]
  })
  expect(continued).toEqual([generatorVersion, 60, 521.125])
  await expect(stale.evaluate((t) => t.read())).rejects.toThrow('別の画面')
  await expect(stale.evaluate((t) => t.read(true))).rejects.toThrow('別の画面')
  await expect(stale.evaluate((t) => t.save())).rejects.toThrow('別の画面')
  await expect(stale.evaluate((t) => t.remove())).rejects.toThrow('別の画面')
  await other.evaluate(async () => {
    const path = '/src/save/store.ts'
    const store: typeof import('../src/save/store') = await import(path)
    await store.remove((await store.list()).find((h) => h.slot === 1)!)
  })
  await expect(stale.evaluate((t) => t.save())).rejects.toThrow('別の画面')
  await expect(stale.evaluate((t) => t.read())).rejects.toThrow('別の画面')
  await other.evaluate(async () => {
    const path = '/src/save/store.ts'
    const fixture = '/tests/saveFixture.ts'
    const store: typeof import('../src/save/store') = await import(path)
    const { savedVillage }: typeof import('../tests/saveFixture') = await import(fixture)
    const g = savedVillage()
    await store.save(1, g, true)
    await store.save(2, g, true)
  })
  await expect(stale.evaluate((t) => t.save())).rejects.toThrow('別の画面')
  await expect(stale.evaluate((t) => t.read())).rejects.toThrow('別の画面')
  await expect(stale.evaluate((t) => t.remove())).rejects.toThrow('別の画面')
  const read = await other.evaluate(async () => {
    const path = '/src/save/store.ts'
    const store: typeof import('../src/save/store') = await import(path)
    return [(await store.load(1)).tick, (await store.load(2)).generatorVersion]
  })
  expect(read).toEqual([0, generatorVersion])
})

test('起動時の容量不足でも前の記録を書き出せる', async ({ page }, info) => {
  await page.goto('/')
  const stamp = await page.evaluate(async () => {
    const fixture = '/tests/saveFixture.ts'
    const { savedVillage }: typeof import('../tests/saveFixture') = await import(fixture)
    const path = '/src/save/store.ts'
    const { save, list }: typeof import('../src/save/store') = await import(path)
    await save(1, savedVillage(), true)
    return new Date((await list())[0]!.saved).toLocaleString('ja-JP')
  })
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException('容量不足', 'QuotaExceededError')
    }
  })
  await page.reload()
  await expect(page.getByText(/空き容量が足りません/)).toBeVisible()
  await page.getByRole('button', { name: '世界を選ぶ' }).click()
  await expect(page.getByRole('button', { name: '削除' })).toHaveCount(0)
  const available = page.getByRole('article')
  await expect(available).toHaveCount(1)
  await expect(available).toContainText(stamp)
  await expect(available).toContainText('シード 518')
  await page.screenshot({ path: info.outputPath('readonly.png') })
  const output = page.waitForEvent('download')
  await page.getByRole('button', { name: '書き出す' }).click()
  expect((await output).suggestedFilename()).toMatch(/^弔いの灯-\d+-\d+\.json$/)
})
